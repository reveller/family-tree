const neo4j = require('neo4j-driver');

const driver = neo4j.driver(
    'bolt://localhost:7687',
    neo4j.auth.basic('neo4j', 'password123')
);

async function checkUser() {
    const session = driver.session();
    try {
        const result = await session.run(
            'MATCH (u:User {email: $email}) RETURN u.email as email, u.password as password',
            { email: 'steven.feltner@gmail.com' }
        );

        if (result.records.length === 0) {
            console.log('❌ User not found');
        } else {
            const email = result.records[0].get('email');
            const password = result.records[0].get('password');
            console.log('✅ User found:', email);
            console.log('Password hash:', password.substring(0, 30) + '...');
            console.log('Hash length:', password.length);
            console.log('Starts with $2:', password.startsWith('$2'));
            console.log('Hash type:', password.substring(0, 4));
        }
    } catch (error) {
        console.error('❌ Error:', error.message);
    } finally {
        await session.close();
        await driver.close();
    }
}

checkUser();
