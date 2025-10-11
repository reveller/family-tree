/**
 * Neo4j service layer
 * Provides database operations for family tree data
 */

const driver = require('../config/database');

class Neo4jService {
    /**
     * Test database connection
     */
    async testConnection() {
        const session = driver.session();
        try {
            await session.run('RETURN 1');
            return true;
        } catch (error) {
            throw new Error(`Database connection failed: ${error.message}`);
        } finally {
            await session.close();
        }
    }

    /**
     * Create a new person node
     * @param {Object} personData - Person information
     * @returns {Object} Created person with generated ID
     */
    async createPerson(personData) {
        const session = driver.session();
        try {
            const result = await session.run(
                `CREATE (p:Person {
                    id: randomUUID(),
                    firstName: $firstName,
                    lastName: $lastName,
                    maidenName: $maidenName,
                    hyphenateName: $hyphenateName,
                    birthDate: $birthDate,
                    deathDate: $deathDate,
                    gender: $gender,
                    createdAt: datetime(),
                    updatedAt: datetime()
                })
                RETURN p`,
                {
                    ...personData,
                    maidenName: personData.maidenName || null,
                    hyphenateName: personData.hyphenateName || false
                }
            );
            return result.records[0].get('p').properties;
        } finally {
            await session.close();
        }
    }

    /**
     * Create a relationship between two people
     * @param {string} person1Id - First person's ID
     * @param {string} person2Id - Second person's ID
     * @param {string} relationshipType - Type of relationship (PARENT, CHILD, SPOUSE)
     */
    async createRelationship(person1Id, person2Id, relationshipType) {
        const session = driver.session();
        try {
            // Check if relationship already exists to prevent duplicates
            const existingCheck = await session.run(
                `MATCH (p1:Person {id: $person1Id})-[r:${relationshipType}]->(p2:Person {id: $person2Id})
                 RETURN r`,
                { person1Id, person2Id }
            );

            if (existingCheck.records.length > 0) {
                throw new Error(`${relationshipType} relationship already exists between these people`);
            }

            const result = await session.run(
                `MATCH (p1:Person {id: $person1Id})
                 MATCH (p2:Person {id: $person2Id})
                 CREATE (p1)-[r:${relationshipType} {
                    createdAt: datetime()
                 }]->(p2)
                 RETURN r`,
                { person1Id, person2Id }
            );
            return result.records[0].get('r').properties;
        } finally {
            await session.close();
        }
    }

    /**
     * Create a bidirectional spousal relationship between two people
     * @param {string} person1Id - First person's ID
     * @param {string} person2Id - Second person's ID
     * @returns {Object} Created relationships
     */
    async createSpouseRelationship(person1Id, person2Id) {
        const session = driver.session();
        try {
            // Check if either person is already married to someone else
            const existingSpouseCheck = await session.run(
                `OPTIONAL MATCH (p1:Person {id: $person1Id})-[:SPOUSE]-(spouse1:Person)
                 WHERE spouse1.id <> $person2Id
                 OPTIONAL MATCH (p2:Person {id: $person2Id})-[:SPOUSE]-(spouse2:Person)
                 WHERE spouse2.id <> $person1Id
                 RETURN spouse1, spouse2`,
                { person1Id, person2Id }
            );

            const record = existingSpouseCheck.records[0];
            if (record) {
                const spouse1 = record.get('spouse1');
                const spouse2 = record.get('spouse2');

                if (spouse1) {
                    throw new Error(`Person ${person1Id} is already married to someone else`);
                }
                if (spouse2) {
                    throw new Error(`Person ${person2Id} is already married to someone else`);
                }
            }

            // Check if relationship already exists
            const existingRelCheck = await session.run(
                `MATCH (p1:Person {id: $person1Id})-[:SPOUSE]-(p2:Person {id: $person2Id})
                 RETURN count(*) as count`,
                { person1Id, person2Id }
            );

            if (existingRelCheck.records[0].get('count').toNumber() > 0) {
                throw new Error(`Spousal relationship already exists between these people`);
            }

            // Create bidirectional spouse relationship in single transaction
            const result = await session.run(
                `MATCH (p1:Person {id: $person1Id})
                 MATCH (p2:Person {id: $person2Id})
                 CREATE (p1)-[r1:SPOUSE {createdAt: datetime()}]->(p2)
                 CREATE (p2)-[r2:SPOUSE {createdAt: datetime()}]->(p1)
                 RETURN r1, r2`,
                { person1Id, person2Id }
            );

            const resultRecord = result.records[0];
            return {
                relationship: resultRecord.get('r1').properties,
                reverseRelationship: resultRecord.get('r2').properties
            };
        } finally {
            await session.close();
        }
    }

    /**
     * Get complete family tree
     * @returns {Object} Tree structure with all persons and relationships
     */
    async getFullTree() {
        const session = driver.session();
        try {
            const result = await session.run(
                `MATCH (p:Person)
                 OPTIONAL MATCH (p)-[r]->(related:Person)
                 WITH p, collect(DISTINCT {relationship: type(r), person: related}) as allRels
                 RETURN p, allRels as relationships`
            );

            const tree = result.records.map(record => {
                const person = record.get('p').properties;
                // Convert Neo4j datetime objects to ISO strings
                if (person.createdAt && typeof person.createdAt === 'object') {
                    person.createdAt = new Date(person.createdAt).toISOString();
                }
                if (person.updatedAt && typeof person.updatedAt === 'object') {
                    person.updatedAt = new Date(person.updatedAt).toISOString();
                }

                return {
                    person,
                    relationships: record.get('relationships').map(rel => {
                        if (rel.person && rel.relationship) {
                            const relPerson = rel.person.properties;
                            // Convert Neo4j datetime objects to ISO strings for related person
                            if (relPerson.createdAt && typeof relPerson.createdAt === 'object') {
                                relPerson.createdAt = new Date(relPerson.createdAt).toISOString();
                            }
                            if (relPerson.updatedAt && typeof relPerson.updatedAt === 'object') {
                                relPerson.updatedAt = new Date(relPerson.updatedAt).toISOString();
                            }
                            return {
                                type: rel.relationship,
                                person: relPerson
                            };
                        }
                        return null;
                    }).filter(rel => rel !== null)
                };
            });

            return tree;
        } finally {
            await session.close();
        }
    }

    /**
     * Get person by ID with relationships
     * @param {string} personId - Person's ID
     */
    async getPersonWithRelationships(personId) {
        const session = driver.session();
        try {
            const result = await session.run(
                `MATCH (p:Person {id: $personId})
                 OPTIONAL MATCH (p)-[r]-(related:Person)
                 RETURN p, collect({
                    relationship: type(r),
                    direction: CASE 
                        WHEN startNode(r) = p THEN 'OUTGOING' 
                        ELSE 'INCOMING' 
                    END,
                    person: related
                 }) as relationships`,
                { personId }
            );
            
            if (result.records.length === 0) {
                return null;
            }

            const person = result.records[0].get('p').properties;

            // Convert Neo4j datetime objects to ISO strings
            if (person.createdAt && typeof person.createdAt === 'object') {
                person.createdAt = new Date(person.createdAt).toISOString();
            }
            if (person.updatedAt && typeof person.updatedAt === 'object') {
                person.updatedAt = new Date(person.updatedAt).toISOString();
            }

            const relationships = result.records[0].get('relationships').map(rel => {
                if (rel.person && rel.relationship) {
                    const relPerson = rel.person.properties;
                    // Convert Neo4j datetime objects to ISO strings for related person
                    if (relPerson.createdAt && typeof relPerson.createdAt === 'object') {
                        relPerson.createdAt = new Date(relPerson.createdAt).toISOString();
                    }
                    if (relPerson.updatedAt && typeof relPerson.updatedAt === 'object') {
                        relPerson.updatedAt = new Date(relPerson.updatedAt).toISOString();
                    }
                    return {
                        type: rel.relationship,
                        person: relPerson,
                        direction: rel.direction
                    };
                }
                return null;
            }).filter(rel => rel !== null);

            return {
                person,
                relationships
            };
        } finally {
            await session.close();
        }
    }

    /**
     * Update a person's information
     * @param {string} personId - Person's ID
     * @param {Object} updateData - Fields to update
     * @returns {Object} Updated person
     */
    async updatePerson(personId, updateData) {
        const session = driver.session();
        try {
            // Build SET clause dynamically based on provided fields
            const allowedFields = ['firstName', 'lastName', 'maidenName', 'hyphenateName', 'birthDate', 'deathDate', 'gender'];
            const setFields = [];
            const params = { personId };

            Object.keys(updateData).forEach(key => {
                if (allowedFields.includes(key) && updateData[key] !== undefined) {
                    setFields.push(`p.${key} = $${key}`);
                    params[key] = updateData[key];
                }
            });

            if (setFields.length === 0) {
                throw new Error('No valid fields to update');
            }

            // Always update the updatedAt timestamp
            setFields.push('p.updatedAt = datetime()');

            const result = await session.run(
                `MATCH (p:Person {id: $personId})
                 SET ${setFields.join(', ')}
                 RETURN p`,
                params
            );

            if (result.records.length === 0) {
                throw new Error('Person not found');
            }

            return result.records[0].get('p').properties;
        } finally {
            await session.close();
        }
    }

    /**
     * Validate tree connections
     * Ensures all relationships are bidirectional and valid
     */
    async validateConnections() {
        const session = driver.session();
        try {
            // Check for orphaned nodes
            const orphans = await session.run(
                `MATCH (p:Person)
                 WHERE NOT (p)-[]-()
                 RETURN p`
            );

            // Check for invalid relationships
            const invalidRels = await session.run(
                `MATCH (p1:Person)-[r]->(p2:Person)
                 WHERE NOT (
                    (type(r) = 'PARENT' AND (p2)-[:CHILD]->(p1)) OR
                    (type(r) = 'CHILD' AND (p2)-[:PARENT]->(p1)) OR
                    (type(r) = 'SPOUSE' AND (p2)-[:SPOUSE]->(p1))
                 )
                 RETURN p1, r, p2`
            );

            return {
                orphans: orphans.records.map(r => r.get('p').properties),
                invalidRelationships: invalidRels.records.map(r => ({
                    person1: r.get('p1').properties,
                    relationship: r.get('r').type,
                    person2: r.get('p2').properties
                }))
            };
        } finally {
            await session.close();
        }
    }

    /**
     * Close database connection
     */
    async close() {
        await driver.close();
    }
}

module.exports = new Neo4jService();
