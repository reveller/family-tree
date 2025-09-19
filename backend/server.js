/**
 * Server entry point for the Family Tree Management System
 * Initializes Express server and connects to Neo4j database
 */

require('dotenv').config();
const app = require('./src/app');
const neo4jService = require('./src/services/neo4jService');

const PORT = process.env.PORT || 5000;

// Initialize database connection
async function startServer() {
    try {
        // Test Neo4j connection
        await neo4jService.testConnection();
        console.log('✅ Neo4j database connected successfully');

        // Start server
        app.listen(PORT, () => {
            console.log(`🚀 Server running on port ${PORT}`);
            console.log(`📍 Environment: ${process.env.NODE_ENV}`);
        });
    } catch (error) {
        console.error('❌ Failed to start server:', error);
        process.exit(1);
    }
}

// Handle graceful shutdown
process.on('SIGINT', async () => {
    console.log('\n👋 Shutting down gracefully...');
    await neo4jService.close();
    process.exit(0);
});

startServer();
