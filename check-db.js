const db = require('./database/db');
const UserModel = require('./database/userModel');

console.log('🔍 Checking database content...');

try {
    const users = UserModel.getAll();
    console.log(`Found ${users.length} users:`);
    users.forEach(u => {
        console.log(` - ID: ${u.id}, Email: ${u.email}, Name: ${u.name}, Active: ${u.active}`);
    });

    const testUser = UserModel.findByEmail('test@example.com');
    if (testUser) {
        console.log('\n✅ Test user found!');
        console.log('   Password hash:', testUser.password.substring(0, 20) + '...');
    } else {
        console.log('\n❌ Test user NOT found!');
    }

} catch (error) {
    console.error('Error checking database:', error);
}
