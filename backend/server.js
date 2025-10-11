/**
 * Server entry point for the Family Tree Management System
 * Initializes Express server and connects to Neo4j database
 */

require('dotenv').config();
const app = require('./src/app');
const neo4jService = require('./src/services/neo4jService');

const PORT = process.env.PORT || 5000;

// Initialize database connection with retry
async function testDatabaseWithRetry(maxRetries = 3, delay = 2000) {
    for (let i = 0; i < maxRetries; i++) {
        try {
            await neo4jService.testConnection();
            console.log('✅ Neo4j database connected successfully');
            return true;
        } catch (error) {
            console.warn(`⚠️ Database connection attempt ${i + 1}/${maxRetries} failed:`, error.message);
            if (i < maxRetries - 1) {
                console.log(`⏳ Retrying in ${delay}ms...`);
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        }
    }
    return false;
}

async function startServer() {
    try {
        // Test Neo4j connection with retries
        const dbConnected = await testDatabaseWithRetry();

        if (!dbConnected) {
            console.error('❌ Could not connect to database after retries. Starting server anyway...');
        }

        // Start server regardless of database status
        app.listen(PORT, () => {
            console.log(`🚀 Server running on port ${PORT}`);
            console.log(`📍 Environment: ${process.env.NODE_ENV}`);
            if (!dbConnected) {
                console.log('⚠️ Note: Database connection failed, some features may not work');
            }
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
