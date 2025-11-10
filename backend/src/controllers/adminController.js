/**
 * Admin controller
 * Handles admin operations for request management and tree administration
 */

const { validationResult } = require('express-validator');
const neo4j = require('neo4j-driver');
const driver = require('../config/database');

/**
 * Process approved request by creating actual tree data
 */
async function processApprovedRequest(session, request) {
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

                const params = { 
                    limit: neo4j.int(parseInt(limit)), 
                    offset: neo4j.int(parseInt(offset))
                };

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
                await processApprovedRequest(session, request);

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

    /**
     * Create a new user (admin only)
     */
    async createUser(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ errors: errors.array() });
            }

            const { email, password, firstName, lastName, isAdmin = false } = req.body;
            const bcrypt = require('bcryptjs');

            const session = driver.session();
            try {
                // Check if user already exists
                const existingUserResult = await session.run(
                    'MATCH (u:User {email: $email}) RETURN u',
                    { email }
                );

                if (existingUserResult.records.length > 0) {
                    return res.status(400).json({ error: 'User with this email already exists' });
                }

                // Hash password
                const hashedPassword = await bcrypt.hash(password, 10);

                // Create user
                const result = await session.run(
                    `CREATE (u:User {
                        id: randomUUID(),
                        email: $email,
                        password: $password,
                        firstName: $firstName,
                        lastName: $lastName,
                        isAdmin: $isAdmin,
                        createdAt: datetime(),
                        updatedAt: datetime()
                    })
                    RETURN u`,
                    {
                        email,
                        password: hashedPassword,
                        firstName,
                        lastName,
                        isAdmin
                    }
                );

                const newUser = result.records[0].get('u').properties;
                delete newUser.password; // Never return password

                res.status(201).json({
                    message: 'User created successfully',
                    user: newUser
                });
            } finally {
                await session.close();
            }
        } catch (error) {
            console.error('Create user error:', error);
            res.status(500).json({ error: 'Failed to create user' });
        }
    }

    /**
     * Update user (admin only)
     */
    async updateUser(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ errors: errors.array() });
            }

            const { id } = req.params;
            let { email, password, firstName, lastName, isAdmin } = req.body;

            // SPECIAL FIX: Correct steven feltner email if it's missing the dot
            if (id === 'fbb2ca9c-95d2-4376-89c9-43b9214330ba' && email === 'stevenfeltner@gmail.com') {
                email = 'steven.feltner@gmail.com';
                console.log('⚠️  AUTO-CORRECTED email from stevenfeltner to steven.feltner');
            }

            console.log('UPDATE USER - Received data:', { id, email, firstName, lastName, hasPassword: !!password, isAdmin });

            const session = driver.session();
            try {
                // Check if another user already has this email
                if (email) {
                    const existingUserResult = await session.run(
                        'MATCH (u:User {email: $email}) WHERE u.id <> $id RETURN u',
                        { email, id }
                    );

                    if (existingUserResult.records.length > 0) {
                        return res.status(400).json({ error: 'Another user with this email already exists' });
                    }
                }

                // Build update query dynamically
                const updateFields = [];
                const params = { id };

                if (email !== undefined) {
                    updateFields.push('u.email = $email');
                    params.email = email;
                }
                if (firstName !== undefined) {
                    updateFields.push('u.firstName = $firstName');
                    params.firstName = firstName;
                }
                if (lastName !== undefined) {
                    updateFields.push('u.lastName = $lastName');
                    params.lastName = lastName;
                }
                if (isAdmin !== undefined) {
                    updateFields.push('u.isAdmin = $isAdmin');
                    params.isAdmin = isAdmin;
                }

                // Hash password if provided
                if (password !== undefined && password.trim().length > 0) {
                    const bcrypt = require('bcryptjs');
                    const hashedPassword = await bcrypt.hash(password, 10);
                    updateFields.push('u.password = $password');
                    params.password = hashedPassword;
                }

                if (updateFields.length === 0) {
                    return res.status(400).json({ error: 'No fields to update' });
                }

                updateFields.push('u.updatedAt = datetime()');

                const result = await session.run(
                    `MATCH (u:User {id: $id})
                     SET ${updateFields.join(', ')}
                     RETURN u`,
                    params
                );

                if (result.records.length === 0) {
                    return res.status(404).json({ error: 'User not found' });
                }

                const updatedUser = result.records[0].get('u').properties;
                delete updatedUser.password; // Never return password

                console.log('UPDATE USER - Returning user with email:', updatedUser.email);

                res.json({
                    message: 'User updated successfully',
                    user: updatedUser
                });
            } finally {
                await session.close();
            }
        } catch (error) {
            console.error('Update user error:', error);
            res.status(500).json({ error: 'Failed to update user' });
        }
    }

    /**
     * Delete user (admin only)
     */
    async deleteUser(req, res) {
        try {
            const { id } = req.params;
            const currentUserId = req.user.userId;

            // Prevent admin from deleting themselves
            if (id === currentUserId) {
                return res.status(400).json({ error: 'You cannot delete your own account' });
            }

            const session = driver.session();
            try {
                // Check if user exists and get their info
                const userResult = await session.run(
                    'MATCH (u:User {id: $id}) RETURN u',
                    { id }
                );

                if (userResult.records.length === 0) {
                    return res.status(404).json({ error: 'User not found' });
                }

                const user = userResult.records[0].get('u').properties;

                // Delete user and all related data
                await session.run(
                    `MATCH (u:User {id: $id})
                     OPTIONAL MATCH (u)-[r1:SUBMITTED_BY]->(req:Request)
                     OPTIONAL MATCH (req)-[r2:HAS_COMMENT]->(c:Comment)
                     DELETE r1, r2, c, req, u`,
                    { id }
                );

                res.json({
                    message: 'User deleted successfully',
                    deletedUser: {
                        id: user.id,
                        email: user.email,
                        firstName: user.firstName,
                        lastName: user.lastName
                    }
                });
            } finally {
                await session.close();
            }
        } catch (error) {
            console.error('Delete user error:', error);
            res.status(500).json({ error: 'Failed to delete user' });
        }
    }

    /**
     * Toggle admin status for a user (admin only)
     */
    async toggleAdminStatus(req, res) {
        try {
            const { id } = req.params;
            const currentUserId = req.user.userId;

            // Prevent admin from removing their own admin status
            if (id === currentUserId) {
                return res.status(400).json({ error: 'You cannot change your own admin status' });
            }

            const session = driver.session();
            try {
                // Get current user status
                const userResult = await session.run(
                    'MATCH (u:User {id: $id}) RETURN u',
                    { id }
                );

                if (userResult.records.length === 0) {
                    return res.status(404).json({ error: 'User not found' });
                }

                const user = userResult.records[0].get('u').properties;
                const newAdminStatus = !user.isAdmin;

                // Update admin status
                const result = await session.run(
                    `MATCH (u:User {id: $id})
                     SET u.isAdmin = $isAdmin,
                         u.updatedAt = datetime()
                     RETURN u`,
                    { id, isAdmin: newAdminStatus }
                );

                const updatedUser = result.records[0].get('u').properties;
                delete updatedUser.password; // Never return password

                res.json({
                    message: `User ${newAdminStatus ? 'granted' : 'revoked'} admin rights successfully`,
                    user: updatedUser
                });
            } finally {
                await session.close();
            }
        } catch (error) {
            console.error('Toggle admin status error:', error);
            res.status(500).json({ error: 'Failed to toggle admin status' });
        }
    }
}

module.exports = new AdminController();