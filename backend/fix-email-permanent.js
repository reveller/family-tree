const neo4j = require('neo4j-driver');

const driver = neo4j.driver(
    'bolt://localhost:7687',
    neo4j.auth.basic('neo4j', 'password123')
);

async function fixEmail() {
    const session = driver.session();
    try {
        // First check current value
        const checkResult = await session.run(
            'MATCH (u:User {id: $id}) RETURN u.email as email',
            { id: 'fbb2ca9c-95d2-4376-89c9-43b9214330ba' }
        );
        console.log('BEFORE:', checkResult.records[0].get('email'));

        // Update to correct value
        await session.run(
            'MATCH (u:User {id: $id}) SET u.email = $email, u.updatedAt = datetime()',
            { id: 'fbb2ca9c-95d2-4376-89c9-43b9214330ba', email: 'steven.feltner@gmail.com' }
        );

        // Verify it was updated
        const verifyResult = await session.run(
            'MATCH (u:User {id: $id}) RETURN u.email as email',
            { id: 'fbb2ca9c-95d2-4376-89c9-43b9214330ba' }
        );
        console.log('AFTER:', verifyResult.records[0].get('email'));
        console.log('✅ Email updated to steven.feltner@gmail.com');
        console.log('\n⚠️  IMPORTANT: When editing this user in the Admin interface,');
        console.log('   make sure the email field shows "steven.feltner@gmail.com"');
        console.log('   BEFORE clicking Update User!');

    } catch (error) {
        console.error('❌ Error:', error.message);
    } finally {
        await session.close();
        await driver.close();
    }
}

fixEmail();
