/**
 * Tree controller
 * Handles family tree data operations and person management
 */

const neo4jService = require('../services/neo4jService');
const driver = require('../config/database');

class TreeController {
    /**
     * Get complete family tree
     */
    async getFullTree(req, res) {
        try {
            const treeData = await neo4jService.getFullTree();
            res.json(treeData);
        } catch (error) {
            console.error('Get tree error:', error);
            res.status(500).json({ error: 'Failed to fetch family tree' });
        }
    }

    /**
     * Get person by ID with full details
     */
    async getPerson(req, res) {
        try {
            const { id } = req.params;
            
            if (!id) {
                return res.status(400).json({ error: 'Person ID is required' });
            }

            const personData = await neo4jService.getPersonWithRelationships(id);
            
            if (!personData) {
                return res.status(404).json({ error: 'Person not found' });
            }

            res.json(personData);
        } catch (error) {
            console.error('Get person error:', error);
            res.status(500).json({ error: 'Failed to fetch person' });
        }
    }

    /**
     * Get relationships for a specific person
     */
    async getRelationships(req, res) {
        try {
            const { personId } = req.params;
            
            if (!personId) {
                return res.status(400).json({ error: 'Person ID is required' });
            }

            const session = driver.session();
            try {
                const result = await session.run(
                    `MATCH (p:Person {id: $personId})-[r]-(related:Person)
                     RETURN {
                        type: type(r),
                        direction: CASE 
                            WHEN startNode(r) = p THEN 'OUTGOING' 
                            ELSE 'INCOMING' 
                        END,
                        person: related
                     } as relationship
                     ORDER BY type(r), related.lastName, related.firstName`,
                    { personId }
                );

                const relationships = result.records.map(record => {
                    const rel = record.get('relationship');
                    return {
                        type: rel.type,
                        direction: rel.direction,
                        person: rel.person.properties
                    };
                });

                res.json(relationships);
            } finally {
                await session.close();
            }
        } catch (error) {
            console.error('Get relationships error:', error);
            res.status(500).json({ error: 'Failed to fetch relationships' });
        }
    }

    /**
     * Search tree by name or other criteria
     */
    async searchTree(req, res) {
        try {
            const { q } = req.query;
            
            if (!q || q.trim().length < 2) {
                return res.status(400).json({ error: 'Search query must be at least 2 characters' });
            }

            const searchTerm = q.trim().toLowerCase();
            
            const session = driver.session();
            try {
                const result = await session.run(
                    `MATCH (p:Person)
                     WHERE toLower(p.firstName) CONTAINS $searchTerm 
                        OR toLower(p.lastName) CONTAINS $searchTerm
                        OR toLower(p.firstName + ' ' + p.lastName) CONTAINS $searchTerm
                     OPTIONAL MATCH (p)-[r]-(related:Person)
                     RETURN p, collect({
                        type: type(r),
                        direction: CASE 
                            WHEN startNode(r) = p THEN 'OUTGOING' 
                            ELSE 'INCOMING' 
                        END,
                        person: related
                     }) as relationships
                     ORDER BY p.lastName, p.firstName
                     LIMIT 50`,
                    { searchTerm }
                );

                const searchResults = result.records.map(record => {
                    const person = record.get('p').properties;
                    const relationships = record.get('relationships')
                        .filter(rel => rel.person !== null)
                        .map(rel => ({
                            type: rel.type,
                            direction: rel.direction,
                            person: rel.person.properties
                        }));

                    return {
                        person,
                        relationships
                    };
                });

                res.json({
                    query: q,
                    results: searchResults,
                    count: searchResults.length
                });
            } finally {
                await session.close();
            }
        } catch (error) {
            console.error('Search tree error:', error);
            res.status(500).json({ error: 'Search failed' });
        }
    }

    /**
     * Add a new person to the tree
     */
    async addPerson(req, res) {
        try {
            const { firstName, lastName, birthDate, deathDate, gender } = req.body;

            if (!firstName || !lastName || !gender) {
                return res.status(400).json({ error: 'First name, last name, and gender are required' });
            }

            const personData = {
                firstName: firstName.trim(),
                lastName: lastName.trim(),
                birthDate: birthDate || null,
                deathDate: deathDate || null,
                gender: gender.toLowerCase()
            };

            const newPerson = await neo4jService.createPerson(personData);

            res.status(201).json({
                message: 'Person added successfully',
                person: newPerson
            });
        } catch (error) {
            console.error('Add person error:', error);
            res.status(500).json({ error: 'Failed to add person' });
        }
    }

    /**
     * Update an existing person's information
     */
    async updatePerson(req, res) {
        try {
            const { id } = req.params;
            const { firstName, lastName, maidenName, hyphenateName, birthDate, deathDate, gender } = req.body;

            if (!id) {
                return res.status(400).json({ error: 'Person ID is required' });
            }

            const updateData = {};
            if (firstName !== undefined) updateData.firstName = firstName.trim();
            if (lastName !== undefined) updateData.lastName = lastName.trim();
            if (maidenName !== undefined) updateData.maidenName = maidenName ? maidenName.trim() : null;
            if (hyphenateName !== undefined) updateData.hyphenateName = hyphenateName;
            if (birthDate !== undefined) updateData.birthDate = birthDate;
            if (deathDate !== undefined) updateData.deathDate = deathDate;
            if (gender !== undefined) updateData.gender = gender.toLowerCase();

            const updatedPerson = await neo4jService.updatePerson(id, updateData);

            res.json({
                message: 'Person updated successfully',
                person: updatedPerson
            });
        } catch (error) {
            console.error('Update person error:', error);
            if (error.message === 'Person not found') {
                res.status(404).json({ error: 'Person not found' });
            } else if (error.message === 'No valid fields to update') {
                res.status(400).json({ error: 'No valid fields to update' });
            } else {
                res.status(500).json({ error: 'Failed to update person' });
            }
        }
    }

    /**
     * Create relationship between two people
     */
    async createRelationship(req, res) {
        try {
            const { person1Id, person2Id, relationshipType } = req.body;

            if (!person1Id || !person2Id || !relationshipType) {
                return res.status(400).json({
                    error: 'Person1 ID, Person2 ID, and relationship type are required'
                });
            }

            if (person1Id === person2Id) {
                return res.status(400).json({
                    error: 'Cannot create relationship between person and themselves'
                });
            }

            const validTypes = ['PARENT', 'CHILD', 'SPOUSE', 'SIBLING'];
            const normalizedType = relationshipType.toUpperCase();

            if (!validTypes.includes(normalizedType)) {
                return res.status(400).json({
                    error: 'Invalid relationship type. Must be: PARENT, CHILD, SPOUSE, or SIBLING'
                });
            }

            // Handle spousal relationships with optimized bidirectional creation
            let relationship, reverseRelationship;

            if (normalizedType === 'SPOUSE') {
                const spouseResult = await neo4jService.createSpouseRelationship(person1Id, person2Id);
                relationship = spouseResult.relationship;
                reverseRelationship = spouseResult.reverseRelationship;
            } else {
                // Handle other relationship types
                relationship = await neo4jService.createRelationship(
                    person1Id,
                    person2Id,
                    normalizedType
                );

                // Create bidirectional relationship for certain types
                const reverseMap = {
                    'PARENT': 'CHILD',
                    'CHILD': 'PARENT',
                    'SPOUSE': 'SPOUSE',
                    'SIBLING': 'SIBLING'
                };
                const reverseType = reverseMap[normalizedType];

                try {
                    if (reverseType && reverseType !== normalizedType) {
                        // Asymmetric relationships (PARENT/CHILD)
                        reverseRelationship = await neo4jService.createRelationship(
                            person2Id,
                            person1Id,
                            reverseType
                        );
                    } else if (normalizedType === 'SIBLING') {
                        // Symmetric sibling relationship - create reverse relationship
                        try {
                            reverseRelationship = await neo4jService.createRelationship(
                                person2Id,
                                person1Id,
                                normalizedType
                            );
                        } catch (reverseError) {
                            // If reverse relationship already exists, that's fine for symmetric relationships
                            if (reverseError.message.includes('already exists')) {
                                console.log('Reverse sibling relationship already exists, which is expected');
                            } else {
                                throw reverseError;
                            }
                        }
                    }
                } catch (reverseError) {
                    console.error('Error creating reverse relationship:', reverseError);
                    // Don't fail the entire operation if reverse relationship fails
                }
            }

            res.status(201).json({
                message: 'Relationship created successfully',
                relationship,
                reverseRelationship
            });
        } catch (error) {
            console.error('Create relationship error:', error);
            if (error.message.includes('already exists')) {
                res.status(400).json({ error: error.message });
            } else {
                res.status(500).json({ error: 'Failed to create relationship' });
            }
        }
    }


    /**
     * Get reverse relationship type for bidirectional relationships
     */
    getReverseRelationshipType(type) {
        const reverseMap = {
            'PARENT': 'CHILD',
            'CHILD': 'PARENT',
            'SPOUSE': 'SPOUSE',
            'SIBLING': 'SIBLING'
        };
        return reverseMap[type];
    }

    /**
     * Delete a person from the tree
     */
    async deletePerson(req, res) {
        try {
            const { id } = req.params;

            if (!id) {
                return res.status(400).json({ error: 'Person ID is required' });
            }

            const session = driver.session();
            try {
                // Check if person exists
                const checkResult = await session.run(
                    'MATCH (p:Person {id: $id}) RETURN p',
                    { id }
                );

                if (checkResult.records.length === 0) {
                    return res.status(404).json({ error: 'Person not found' });
                }

                // Delete the person and all their relationships
                await session.run(
                    'MATCH (p:Person {id: $id}) DETACH DELETE p',
                    { id }
                );

                res.json({
                    message: 'Person deleted successfully',
                    personId: id
                });
            } finally {
                await session.close();
            }
        } catch (error) {
            console.error('Delete person error:', error);
            res.status(500).json({ error: 'Failed to delete person' });
        }
    }

    /**
     * Get tree statistics
     */
    async getTreeStats(req, res) {
        try {
            const session = driver.session();
            try {
                const result = await session.run(
                    `MATCH (p:Person)
                     OPTIONAL MATCH (p)-[r]-()
                     RETURN 
                        count(DISTINCT p) as totalPeople,
                        count(DISTINCT r) as totalRelationships,
                        count(DISTINCT CASE WHEN p.gender = 'male' THEN p END) as males,
                        count(DISTINCT CASE WHEN p.gender = 'female' THEN p END) as females,
                        count(DISTINCT CASE WHEN p.deathDate IS NOT NULL THEN p END) as deceased`
                );

                const stats = result.records[0];
                
                res.json({
                    totalPeople: stats.get('totalPeople').toNumber(),
                    totalRelationships: stats.get('totalRelationships').toNumber(),
                    males: stats.get('males').toNumber(),
                    females: stats.get('females').toNumber(),
                    deceased: stats.get('deceased').toNumber()
                });
            } finally {
                await session.close();
            }
        } catch (error) {
            console.error('Get stats error:', error);
            res.status(500).json({ error: 'Failed to fetch tree statistics' });
        }
    }

    /**
     * Add a new person with relationship to existing person
     */
    async addPersonWithRelationship(req, res) {
        try {
            const {
                firstName,
                lastName,
                maidenName,
                hyphenateName,
                birthDate,
                deathDate,
                gender,
                relationshipType,
                relatedPersonId
            } = req.body;

            // Validate required fields
            if (!firstName || !lastName || !gender || !relationshipType || !relatedPersonId) {
                return res.status(400).json({
                    error: 'Missing required fields: firstName, lastName, gender, relationshipType, relatedPersonId'
                });
            }

            // Validate relationship type
            const validRelationshipTypes = ['sibling', 'spouse', 'parent', 'child'];
            if (!validRelationshipTypes.includes(relationshipType)) {
                return res.status(400).json({
                    error: 'Invalid relationship type. Must be one of: sibling, spouse, parent, child'
                });
            }

            const session = driver.session();
            let sessionToUse = session;
            try {
                // Create the new person
                const newPersonId = `${firstName.toLowerCase()}-${lastName.toLowerCase()}-${Date.now()}`;

                await session.run(
                    `CREATE (p:Person {
                        id: $id,
                        firstName: $firstName,
                        lastName: $lastName,
                        maidenName: $maidenName,
                        hyphenateName: $hyphenateName,
                        birthDate: $birthDate,
                        deathDate: $deathDate,
                        gender: $gender,
                        createdAt: datetime(),
                        updatedAt: datetime()
                    })`,
                    {
                        id: newPersonId,
                        firstName,
                        lastName,
                        maidenName: maidenName || null,
                        hyphenateName: hyphenateName || false,
                        birthDate: birthDate || null,
                        deathDate: deathDate || null,
                        gender
                    }
                );

                // Create relationships based on type
                if (relationshipType === 'spouse') {
                    // Close current session and use neo4jService for spouse relationships
                    await session.close();
                    await require('../services/neo4jService').createSpouseRelationship(newPersonId, relatedPersonId);
                    // Reopen session for fetching the created person
                    sessionToUse = driver.session();
                } else {
                    await createRelationshipsForNewPerson(session, newPersonId, relatedPersonId, relationshipType);
                }

                // Fetch the created person
                const result = await sessionToUse.run(
                    'MATCH (p:Person {id: $id}) RETURN p',
                    { id: newPersonId }
                );

                const newPerson = result.records[0].get('p').properties;

                res.status(201).json({
                    message: `${relationshipType} added successfully`,
                    person: newPerson
                });

            } finally {
                await sessionToUse.close();
            }
        } catch (error) {
            console.error('Add person with relationship error:', error);
            res.status(500).json({ error: 'Failed to add person' });
        }
    }

}

/**
 * Create relationships between the new person and existing family members
 */
async function createRelationshipsForNewPerson(session, newPersonId, relatedPersonId, relationshipType) {
    switch (relationshipType) {
        case 'sibling':
            // Create bidirectional sibling relationship
            await session.run(
                `MATCH (p1:Person {id: $newPersonId})
                 MATCH (p2:Person {id: $relatedPersonId})
                 CREATE (p1)-[:SIBLING]->(p2)
                 CREATE (p2)-[:SIBLING]->(p1)`,
                { newPersonId, relatedPersonId }
            );

            // Also create parent-child relationships with the sibling's parents
            await session.run(
                `MATCH (sibling:Person {id: $relatedPersonId})-[:CHILD]->(parent:Person)
                 MATCH (newSibling:Person {id: $newPersonId})
                 CREATE (newSibling)-[:CHILD]->(parent)
                 CREATE (parent)-[:PARENT]->(newSibling)`,
                { newPersonId, relatedPersonId }
            );
            break;

        case 'spouse':
            // This case should not be reached anymore as spouse relationships are handled in the main method
            throw new Error('Spouse relationships should be handled by neo4jService.createSpouseRelationship');
            break;

        case 'parent':
            // Create parent-child relationship
            await session.run(
                `MATCH (parent:Person {id: $newPersonId})
                 MATCH (child:Person {id: $relatedPersonId})
                 CREATE (parent)-[:PARENT]->(child)
                 CREATE (child)-[:CHILD]->(parent)`,
                { newPersonId, relatedPersonId }
            );
            break;

        case 'child':
            // Create parent-child relationship
            await session.run(
                `MATCH (parent:Person {id: $relatedPersonId})
                 MATCH (child:Person {id: $newPersonId})
                 CREATE (parent)-[:PARENT]->(child)
                 CREATE (child)-[:CHILD]->(parent)`,
                { newPersonId, relatedPersonId }
            );

            // If the parent has a spouse, also create parent-child relationship with spouse
            await session.run(
                `MATCH (parent:Person {id: $relatedPersonId})-[:SPOUSE]->(spouse:Person)
                 MATCH (child:Person {id: $newPersonId})
                 CREATE (spouse)-[:PARENT]->(child)
                 CREATE (child)-[:CHILD]->(spouse)`,
                { newPersonId, relatedPersonId }
            );

            // Automatically create sibling relationships with other children of the same parent(s)
            // This creates bidirectional sibling relationships with all existing children
            await session.run(
                `MATCH (newChild:Person {id: $newPersonId})-[:CHILD]->(parent:Person)
                 MATCH (existingSibling:Person)-[:CHILD]->(parent)
                 WHERE existingSibling.id <> $newPersonId
                 AND NOT EXISTS((newChild)-[:SIBLING]-(existingSibling))
                 CREATE (newChild)-[:SIBLING]->(existingSibling)
                 CREATE (existingSibling)-[:SIBLING]->(newChild)`,
                { newPersonId, relatedPersonId }
            );
            break;
    }
}

module.exports = new TreeController();