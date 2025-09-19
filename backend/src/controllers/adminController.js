/**
 * Admin controller
 * Handles admin operations for request management and tree administration
 */

const { validationResult } = require('express-validator');
const driver = require('../config/database');

class AdminController {
    /**
     * Get all requests for admin review
     */
    async getAllRequests(req, res) {
        try {
            const { status, limit = 50, offset = 0 } = req.query;

            const session = driver.session();
            try {
                let query = `
                    MATCH (r:Request)
                    MATCH (u:User {id: r.submittedBy})
                    OPTIONAL MATCH (r)-[:HAS_COMMENT]->(c:Comment)
                `;

                const params = { limit: parseInt(limit), offset: parseInt(offset) };

                if (status && ['pending', 'approved', 'rejected'].includes(status)) {
                    query += ` WHERE r.status = $status`;
                    params.status = status;
                }

                query += `
                    RETURN r, u.firstName + ' ' + u.lastName as submittedBy, 
                           collect(c) as comments
                    ORDER BY r.createdAt DESC
                    SKIP $offset LIMIT $limit
                `;

                const result = await session.run(query, params);

                const requests = result.records.map(record => {
                    const request = record.get('r').properties;
                    const submittedBy = record.get('submittedBy');
                    const comments = record.get('comments')
                        .filter(c => c !== null)
                        .map(c => c.properties);

                    return {
                        ...request,
                        submittedBy,
                        comments
                    };
                });

                res.json(requests);
            } finally {
                await session.close();
            }
        } catch (error) {
            console.error('Get all requests error:', error);
            res.status(500).json({ error: 'Failed to fetch requests' });
        }
    }

    /**
     * Approve a request
     */
    async approveRequest(req, res) {
        try {
            const { id } = req.params;
            const adminId = req.user.userId;

            const session = driver.session();
            try {
                // First, get the request details
                const requestResult = await session.run(
                    'MATCH (r:Request {id: $id}) RETURN r',
                    { id }
                );

                if (requestResult.records.length === 0) {
                    return res.status(404).json({ error: 'Request not found' });
                }

                const request = requestResult.records[0].get('r').properties;

                if (request.status !== 'pending') {
                    return res.status(400).json({ error: 'Only pending requests can be approved' });
                }

                // Update request status
                await session.run(
                    `MATCH (r:Request {id: $id})
                     SET r.status = 'approved',
                         r.approvedBy = $adminId,
                         r.approvedAt = datetime(),
                         r.updatedAt = datetime()
                     RETURN r`,
                    { id, adminId }
                );

                // Process the request based on type
                await this.processApprovedRequest(session, request);

                res.json({
                    message: 'Request approved successfully',
                    requestId: id
                });
            } finally {
                await session.close();
            }
        } catch (error) {
            console.error('Approve request error:', error);
            res.status(500).json({ error: 'Failed to approve request' });
        }
    }

    /**
     * Process approved request by creating actual tree data
     */
    async processApprovedRequest(session, request) {
        try {
            switch (request.type) {
                case 'add_person':
                    await session.run(
                        `CREATE (p:Person {
                            id: randomUUID(),
                            firstName: $firstName,
                            lastName: $lastName,
                            birthDate: $birthDate,
                            deathDate: $deathDate,
                            gender: $gender,
                            createdAt: datetime(),
                            updatedAt: datetime(),
                            addedFromRequest: $requestId
                        })
                        RETURN p`,
                        {
                            firstName: request.firstName,
                            lastName: request.lastName,
                            birthDate: request.birthDate,
                            deathDate: request.deathDate,
                            gender: request.gender,
                            requestId: request.id
                        }
                    );
                    break;

                case 'update_person':
                    if (request.relatedPersonId) {
                        await session.run(
                            `MATCH (p:Person {id: $personId})
                             SET p.firstName = $firstName,
                                 p.lastName = $lastName,
                                 p.birthDate = $birthDate,
                                 p.deathDate = $deathDate,
                                 p.gender = $gender,
                                 p.updatedAt = datetime()
                             RETURN p`,
                            {
                                personId: request.relatedPersonId,
                                firstName: request.firstName,
                                lastName: request.lastName,
                                birthDate: request.birthDate,
                                deathDate: request.deathDate,
                                gender: request.gender
                            }
                        );
                    }
                    break;

                case 'add_relationship':
                    if (request.relatedPersonId && request.relationshipType) {
                        // This would require additional logic to handle relationship creation
                        console.log('Relationship creation not yet implemented');
                    }
                    break;
            }
        } catch (error) {
            console.error('Process approved request error:', error);
            throw error;
        }
    }

    /**
     * Reject a request
     */
    async rejectRequest(req, res) {
        try {
            const { id } = req.params;
            const { reason } = req.body;
            const adminId = req.user.userId;

            if (!reason || reason.trim().length === 0) {
                return res.status(400).json({ error: 'Rejection reason is required' });
            }

            const session = driver.session();
            try {
                const result = await session.run(
                    `MATCH (r:Request {id: $id})
                     WHERE r.status = 'pending'
                     SET r.status = 'rejected',
                         r.rejectionReason = $reason,
                         r.rejectedBy = $adminId,
                         r.rejectedAt = datetime(),
                         r.updatedAt = datetime()
                     RETURN r`,
                    { id, reason: reason.trim(), adminId }
                );

                if (result.records.length === 0) {
                    return res.status(404).json({ error: 'Request not found or not pending' });
                }

                res.json({
                    message: 'Request rejected successfully',
                    requestId: id,
                    reason: reason.trim()
                });
            } finally {
                await session.close();
            }
        } catch (error) {
            console.error('Reject request error:', error);
            res.status(500).json({ error: 'Failed to reject request' });
        }
    }

    /**
     * Add admin comment to request
     */
    async commentOnRequest(req, res) {
        try {
            const { id } = req.params;
            const { comment } = req.body;
            const adminId = req.user.userId;

            if (!comment || comment.trim().length === 0) {
                return res.status(400).json({ error: 'Comment cannot be empty' });
            }

            const session = driver.session();
            try {
                // Verify request exists
                const requestResult = await session.run(
                    'MATCH (r:Request {id: $id}) RETURN r',
                    { id }
                );

                if (requestResult.records.length === 0) {
                    return res.status(404).json({ error: 'Request not found' });
                }

                // Get admin info
                const adminResult = await session.run(
                    'MATCH (u:User {id: $adminId}) RETURN u',
                    { adminId }
                );

                const admin = adminResult.records[0].get('u').properties;

                // Create admin comment
                const commentResult = await session.run(
                    `MATCH (r:Request {id: $id})
                     CREATE (c:Comment {
                        id: randomUUID(),
                        text: $comment,
                        author: $author,
                        authorId: $adminId,
                        isAdminComment: true,
                        createdAt: datetime()
                     })
                     CREATE (r)-[:HAS_COMMENT]->(c)
                     RETURN c`,
                    {
                        id,
                        comment: comment.trim(),
                        author: `${admin.firstName} ${admin.lastName} (Admin)`,
                        adminId
                    }
                );

                const newComment = commentResult.records[0].get('c').properties;

                res.status(201).json({
                    message: 'Admin comment added successfully',
                    comment: newComment
                });
            } finally {
                await session.close();
            }
        } catch (error) {
            console.error('Add admin comment error:', error);
            res.status(500).json({ error: 'Failed to add comment' });
        }
    }

    /**
     * Get admin dashboard statistics
     */
    async getDashboardStats(req, res) {
        try {
            const session = driver.session();
            try {
                const result = await session.run(`
                    MATCH (r:Request)
                    OPTIONAL MATCH (p:Person)
                    OPTIONAL MATCH (u:User)
                    RETURN 
                        count(DISTINCT CASE WHEN r.status = 'pending' THEN r END) as pendingRequests,
                        count(DISTINCT CASE WHEN r.status = 'approved' THEN r END) as approvedRequests,
                        count(DISTINCT CASE WHEN r.status = 'rejected' THEN r END) as rejectedRequests,
                        count(DISTINCT r) as totalRequests,
                        count(DISTINCT p) as totalPeople,
                        count(DISTINCT u) as totalUsers
                `);

                const stats = result.records[0];

                res.json({
                    pendingRequests: stats.get('pendingRequests').toNumber(),
                    approvedRequests: stats.get('approvedRequests').toNumber(),
                    rejectedRequests: stats.get('rejectedRequests').toNumber(),
                    totalRequests: stats.get('totalRequests').toNumber(),
                    totalPeople: stats.get('totalPeople').toNumber(),
                    totalUsers: stats.get('totalUsers').toNumber()
                });
            } finally {
                await session.close();
            }
        } catch (error) {
            console.error('Get dashboard stats error:', error);
            res.status(500).json({ error: 'Failed to fetch dashboard statistics' });
        }
    }

    /**
     * Get all users (admin only)
     */
    async getAllUsers(req, res) {
        try {
            const session = driver.session();
            try {
                const result = await session.run(`
                    MATCH (u:User)
                    OPTIONAL MATCH (u)<-[:SUBMITTED_BY]-(r:Request)
                    RETURN u, count(r) as requestCount
                    ORDER BY u.createdAt DESC
                `);

                const users = result.records.map(record => {
                    const user = record.get('u').properties;
                    const requestCount = record.get('requestCount').toNumber();
                    
                    delete user.password; // Never return password
                    
                    return {
                        ...user,
                        requestCount
                    };
                });

                res.json(users);
            } finally {
                await session.close();
            }
        } catch (error) {
            console.error('Get all users error:', error);
            res.status(500).json({ error: 'Failed to fetch users' });
        }
    }
}

module.exports = new AdminController();