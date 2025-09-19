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

            const validTypes = ['PARENT', 'CHILD', 'SPOUSE', 'SIBLING'];
            if (!validTypes.includes(relationshipType.toUpperCase())) {
                return res.status(400).json({ 
                    error: 'Invalid relationship type. Must be: PARENT, CHILD, SPOUSE, or SIBLING' 
                });
            }

            const relationship = await neo4jService.createRelationship(
                person1Id, 
                person2Id, 
                relationshipType.toUpperCase()
            );

            // Create bidirectional relationship for certain types
            let reverseRelationship = null;
            const reverseType = this.getReverseRelationshipType(relationshipType.toUpperCase());
            
            if (reverseType && reverseType !== relationshipType.toUpperCase()) {
                reverseRelationship = await neo4jService.createRelationship(
                    person2Id, 
                    person1Id, 
                    reverseType
                );
            } else if (relationshipType.toUpperCase() === 'SPOUSE' || relationshipType.toUpperCase() === 'SIBLING') {
                // Symmetric relationships
                reverseRelationship = await neo4jService.createRelationship(
                    person2Id, 
                    person1Id, 
                    relationshipType.toUpperCase()
                );
            }

            res.status(201).json({
                message: 'Relationship created successfully',
                relationship,
                reverseRelationship
            });
        } catch (error) {
            console.error('Create relationship error:', error);
            res.status(500).json({ error: 'Failed to create relationship' });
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
}

module.exports = new TreeController();