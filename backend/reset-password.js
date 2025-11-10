const bcrypt = require('bcryptjs');
const neo4j = require('neo4j-driver');

const driver = neo4j.driver(
    'bolt://localhost:7687',
    neo4j.auth.basic('neo4j', 'password123')
);

async function resetPassword() {
    const session = driver.session();

    try {
        const email = 'steven.feltner@gmail.com';
        const newPassword = 'admin123';

        // Hash the new password
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        // Update the password in Neo4j
        await session.run(
            `MATCH (u:User {email: $email})
             SET u.password = $hashedPassword, u.updatedAt = datetime()
             RETURN u`,
            { email, hashedPassword }
        );

        console.log(`✅ Password reset successfully for ${email}`);
        console.log(`New password: ${newPassword}`);

    } catch (error) {
        console.error('❌ Error resetting password:', error);
    } finally {
        await session.close();
        await driver.close();
    }
}

resetPassword();
