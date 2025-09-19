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
                    birthDate: $birthDate,
                    deathDate: $deathDate,
                    gender: $gender,
                    createdAt: datetime(),
                    updatedAt: datetime()
                })
                RETURN p`,
                personData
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
     * Get complete family tree
     * @returns {Object} Tree structure with all persons and relationships
     */
    async getFullTree() {
        const session = driver.session();
        try {
            const result = await session.run(
                `MATCH (p:Person)
                 OPTIONAL MATCH (p)-[r]->(related:Person)
                 RETURN p, collect({
                    relationship: type(r),
                    person: related
                 }) as relationships`
            );
            
            const tree = result.records.map(record => ({
                person: record.get('p').properties,
                relationships: record.get('relationships').map(rel => ({
                    type: rel.relationship,
                    person: rel.person?.properties
                })).filter(rel => rel.person)
            }));
            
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
            
            return {
                person: result.records[0].get('p').properties,
                relationships: result.records[0].get('relationships')
            };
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
