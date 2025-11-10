const neo4j = require('neo4j-driver');

const driver = neo4j.driver(
    'bolt://localhost:7687',
    neo4j.auth.basic('neo4j', 'password123')
);

async function listUsers() {
    const session = driver.session();

    try {
        const result = await session.run('MATCH (u:User) RETURN u');

        if (result.records.length === 0) {
            console.log('❌ No users found in database');
        } else {
            console.log(`✅ Found ${result.records.length} user(s):`);
            result.records.forEach((record, i) => {
                const user = record.get('u').properties;
                console.log(`\n${i + 1}. ${user.email || 'no email'}`);
                console.log('   ID:', user.id);
                console.log('   Role:', user.role);
            });
        }

    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        await session.close();
        await driver.close();
    }
}

listUsers();
