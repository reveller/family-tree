/**
 * Neo4j database configuration
 */
const neo4j = require('neo4j-driver');

const driver = neo4j.driver(
    process.env.NEO4J_URI,
    neo4j.auth.basic(process.env.NEO4J_USER, process.env.NEO4J_PASSWORD),
    {
        maxConnectionLifetime: 3 * 60 * 60 * 1000,
        maxConnectionPoolSize: 50,
        connectionAcquisitionTimeout: 2 * 60 * 1000,
        encrypted: false, // Disable encryption for local development
        trust: 'TRUST_ALL_CERTIFICATES'
    }
);

module.exports = driver;
