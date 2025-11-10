const neo4j = require('neo4j-driver');

const driver = neo4j.driver(
    'bolt://localhost:7687',
    neo4j.auth.basic('neo4j', 'password123')
);

async function checkPassword() {
    const session = driver.session();

    try {
        const email = 'steven.feltner@gmail.com';

        const result = await session.run(
            `MATCH (u:User {email: $email})
             RETURN u.email as email, u.password as password, u.updatedAt as updatedAt`,
            { email }
        );

        if (result.records.length === 0) {
            console.log('❌ User not found');
        } else {
            const record = result.records[0];
            console.log('✅ User found:');
            console.log('Email:', record.get('email'));
            console.log('Password hash:', record.get('password'));
            console.log('Updated at:', record.get('updatedAt'));
            console.log('\nPassword hash length:', record.get('password')?.length);
            console.log('Starts with $2a$ or $2b$?', record.get('password')?.startsWith('$2'));
        }

    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        await session.close();
        await driver.close();
    }
}

checkPassword();
