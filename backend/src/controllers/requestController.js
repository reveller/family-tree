/**
 * Request controller
 * Handles family data requests and document uploads
 */

const { validationResult } = require('express-validator');
const neo4jService = require('../services/neo4jService');
const driver = require('../config/database');

class RequestController {
    /**
     * Create a new family data request
     */
    async createRequest(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ errors: errors.array() });
            }

            const {
                type,
                firstName,
                lastName,
                birthDate,
                deathDate,
                gender,
                relationshipType,
                relatedPersonId,
                description
            } = req.body;

            const userId = req.user.userId;

            // Create request in database
            const session = driver.session();
            try {
                const result = await session.run(
                    `CREATE (r:Request {
                        id: randomUUID(),
                        type: $type,
                        firstName: $firstName,
                        lastName: $lastName,
                        birthDate: $birthDate,
                        deathDate: $deathDate,
                        gender: $gender,
                        relationshipType: $relationshipType,
                        relatedPersonId: $relatedPersonId,
                        description: $description,
                        status: 'pending',
                        submittedBy: $userId,
                        createdAt: datetime(),
                        updatedAt: datetime()
                    })
                    RETURN r`,
                    {
                        type,
                        firstName,
                        lastName,
                        birthDate: birthDate || null,
                        deathDate: deathDate || null,
                        gender,
                        relationshipType: relationshipType || null,
                        relatedPersonId: relatedPersonId || null,
                        description,
                        userId
                    }
                );

                const request = result.records[0].get('r').properties;

                // Handle document uploads if any
                const documents = [];
                if (req.files && req.files.length > 0) {
                    // TODO: Implement S3 upload for documents
                    // For now, just store file info
                    for (const file of req.files) {
                        documents.push({
                            name: file.originalname,
                            size: file.size,
                            type: file.mimetype,
                            url: `/uploads/${file.filename}` // placeholder
                        });
                    }
                }

                res.status(201).json({
                    message: 'Request created successfully',
                    request: {
                        ...request,
                        documents
                    }
                });
            } finally {
                await session.close();
            }
        } catch (error) {
            console.error('Create request error:', error);
            res.status(500).json({ error: 'Failed to create request' });
        }
    }

    /**
     * Get user's requests
     */
    async getUserRequests(req, res) {
        try {
            const userId = req.user.userId;

            const session = driver.session();
            try {
                const result = await session.run(
                    `MATCH (r:Request {submittedBy: $userId})
                     OPTIONAL MATCH (r)-[:HAS_COMMENT]->(c:Comment)
                     RETURN r, collect(c) as comments
                     ORDER BY r.createdAt DESC`,
                    { userId }
                );

                const requests = result.records.map(record => {
                    const request = record.get('r').properties;
                    const comments = record.get('comments')
                        .filter(c => c !== null)
                        .map(c => c.properties);
                    
                    return {
                        ...request,
                        comments
                    };
                });

                res.json(requests);
            } finally {
                await session.close();
            }
        } catch (error) {
            console.error('Get requests error:', error);
            res.status(500).json({ error: 'Failed to fetch requests' });
        }
    }

    /**
     * Get single request by ID
     */
    async getRequest(req, res) {
        try {
            const { id } = req.params;
            const userId = req.user.userId;

            const session = driver.session();
            try {
                const result = await session.run(
                    `MATCH (r:Request {id: $id, submittedBy: $userId})
                     OPTIONAL MATCH (r)-[:HAS_COMMENT]->(c:Comment)
                     RETURN r, collect(c) as comments`,
                    { id, userId }
                );

                if (result.records.length === 0) {
                    return res.status(404).json({ error: 'Request not found' });
                }

                const request = result.records[0].get('r').properties;
                const comments = result.records[0].get('comments')
                    .filter(c => c !== null)
                    .map(c => c.properties);

                res.json({
                    ...request,
                    comments
                });
            } finally {
                await session.close();
            }
        } catch (error) {
            console.error('Get request error:', error);
            res.status(500).json({ error: 'Failed to fetch request' });
        }
    }

    /**
     * Add comment to request
     */
    async addComment(req, res) {
        try {
            const { id } = req.params;
            const { comment } = req.body;
            const userId = req.user.userId;

            if (!comment || comment.trim().length === 0) {
                return res.status(400).json({ error: 'Comment cannot be empty' });
            }

            const session = driver.session();
            try {
                // First verify the request exists and belongs to user
                const requestResult = await session.run(
                    'MATCH (r:Request {id: $id, submittedBy: $userId}) RETURN r',
                    { id, userId }
                );

                if (requestResult.records.length === 0) {
                    return res.status(404).json({ error: 'Request not found' });
                }

                // Get user info for comment
                const userResult = await session.run(
                    'MATCH (u:User {id: $userId}) RETURN u',
                    { userId }
                );

                const user = userResult.records[0].get('u').properties;

                // Create comment
                const commentResult = await session.run(
                    `MATCH (r:Request {id: $id})
                     CREATE (c:Comment {
                        id: randomUUID(),
                        text: $comment,
                        author: $author,
                        authorId: $userId,
                        createdAt: datetime()
                     })
                     CREATE (r)-[:HAS_COMMENT]->(c)
                     RETURN c`,
                    {
                        id,
                        comment: comment.trim(),
                        author: `${user.firstName} ${user.lastName}`,
                        userId
                    }
                );

                const newComment = commentResult.records[0].get('c').properties;

                res.status(201).json({
                    message: 'Comment added successfully',
                    comment: newComment
                });
            } finally {
                await session.close();
            }
        } catch (error) {
            console.error('Add comment error:', error);
            res.status(500).json({ error: 'Failed to add comment' });
        }
    }
}

module.exports = new RequestController();