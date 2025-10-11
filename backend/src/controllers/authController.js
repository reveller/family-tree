/**
 * Authentication controller
 * Handles user registration, login, and profile management
 */

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator');
const neo4jService = require('../services/neo4jService');

class AuthController {
    /**
     * Register new user
     */
    async register(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ errors: errors.array() });
            }

            const { email, password, firstName, lastName } = req.body;

            // Check if user exists
            const session = require('../config/database').session();
            const existingUser = await session.run(
                'MATCH (u:User {email: $email}) RETURN u',
                { email }
            );
            await session.close();

            if (existingUser.records.length > 0) {
                return res.status(400).json({ error: 'User already exists' });
            }

            // Hash password
            const hashedPassword = await bcrypt.hash(password, 10);

            // Create user
            const session2 = require('../config/database').session();
            const result = await session2.run(
                `CREATE (u:User {
                    id: randomUUID(),
                    email: $email,
                    password: $password,
                    firstName: $firstName,
                    lastName: $lastName,
                    role: 'user',
                    createdAt: datetime()
                }) RETURN u`,
                { email, password: hashedPassword, firstName, lastName }
            );
            await session2.close();

            const user = result.records[0].get('u').properties;
            delete user.password;

            // Generate JWT
            const token = jwt.sign(
                { userId: user.id, email: user.email, role: user.role },
                process.env.JWT_SECRET,
                { expiresIn: process.env.JWT_EXPIRE }
            );

            res.status(201).json({
                message: 'User registered successfully',
                token,
                user
            });
        } catch (error) {
            console.error('Registration error:', error);
            res.status(500).json({ error: 'Registration failed' });
        }
    }

    /**
     * User login
     */
    async login(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ errors: errors.array() });
            }

            const { email, password } = req.body;

            // Find user
            const session = require('../config/database').session();
            const result = await session.run(
                'MATCH (u:User {email: $email}) RETURN u',
                { email }
            );
            await session.close();

            if (result.records.length === 0) {
                return res.status(401).json({ error: 'Invalid credentials' });
            }

            const user = result.records[0].get('u').properties;

            // Verify password
            const isPasswordValid = await bcrypt.compare(password, user.password);
            if (!isPasswordValid) {
                return res.status(401).json({ error: 'Invalid credentials' });
            }

            delete user.password;

            // Generate JWT
            const token = jwt.sign(
                { userId: user.id, email: user.email, role: user.role },
                process.env.JWT_SECRET,
                { expiresIn: process.env.JWT_EXPIRE }
            );

            res.json({
                message: 'Login successful',
                token,
                user
            });
        } catch (error) {
            console.error('Login error:', error);
            res.status(500).json({ error: 'Login failed' });
        }
    }

    /**
     * Get user profile
     */
    async getProfile(req, res) {
        try {
            const userId = req.user.userId;

            const session = require('../config/database').session();
            const result = await session.run(
                'MATCH (u:User {id: $userId}) RETURN u',
                { userId }
            );
            await session.close();

            if (result.records.length === 0) {
                return res.status(404).json({ error: 'User not found' });
            }

            const user = result.records[0].get('u').properties;
            delete user.password;

            res.json(user);
        } catch (error) {
            console.error('Profile error:', error);
            res.status(500).json({ error: 'Failed to fetch profile' });
        }
    }
}

module.exports = new AuthController();
