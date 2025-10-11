/**
 * Express application configuration
 * Sets up middleware, routes, and error handling
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

// Import routes
const authRoutes = require('./routes/auth');
const treeRoutes = require('./routes/tree');
const requestRoutes = require('./routes/requests');
const adminRoutes = require('./routes/admin');

const app = express();

// Security middleware
app.use(helmet());

// CORS configuration
app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true
}));

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100 // limit each IP to 100 requests per windowMs
});
app.use('/api/', limiter);

// Request logging middleware
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
    console.log('Headers:', req.headers);

    // Capture the response to log it
    const originalSend = res.send;
    res.send = function(data) {
        if (req.path.includes('/auth/')) {
            console.log('Response Status:', res.statusCode);
            console.log('Response Body:', typeof data === 'string' ? data : JSON.stringify(data));
        }
        return originalSend.call(this, data);
    };

    next();
});

// Body parsing middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Log request body after parsing
app.use((req, res, next) => {
    if (req.body && Object.keys(req.body).length > 0) {
        console.log('Parsed Body:', req.body);
    }
    next();
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/tree', treeRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/admin', adminRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Simple test endpoint for frontend debugging
app.get('/api/test', (req, res) => {
    res.status(200).json({
        message: 'Backend is reachable!',
        timestamp: new Date().toISOString(),
        origin: req.headers.origin
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Route not found' });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(err.status || 500).json({
        error: process.env.NODE_ENV === 'production' 
            ? 'Internal server error' 
            : err.message
    });
});

module.exports = app;
