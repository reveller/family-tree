/**
 * Authentication middleware
 * Verifies JWT tokens and protects routes
 */

const jwt = require('jsonwebtoken');

/**
 * Verify JWT token
 */
const authenticate = (req, res, next) => {
    const token = req.header('Authorization')?.replace('Bearer ', '');

    if (!token) {
        return res.status(401).json({ error: 'Authentication required' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        next();
    } catch (error) {
        res.status(401).json({ error: 'Invalid token' });
    }
};

/**
 * Check if user is admin
 */
const isAdmin = async (req, res, next) => {
    try {
        const driver = require('../config/database');
        const session = driver.session();
        
        try {
            const result = await session.run(
                'MATCH (u:User {id: $userId}) RETURN u.role as role',
                { userId: req.user.userId }
            );

            if (result.records.length === 0) {
                return res.status(404).json({ error: 'User not found' });
            }

            const role = result.records[0].get('role');
            if (role !== 'admin') {
                return res.status(403).json({ error: 'Admin access required' });
            }
            
            next();
        } finally {
            await session.close();
        }
    } catch (error) {
        console.error('Admin check error:', error);
        res.status(500).json({ error: 'Failed to verify admin status' });
    }
};

module.exports = { authenticate, isAdmin };
