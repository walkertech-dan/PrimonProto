const fs = require('fs');
const path = require('path');

console.log('🔄 Resetting WhatsApp session...');

const sessionDir = path.join(__dirname, 'session');

// Delete session directory
if (fs.existsSync(sessionDir)) {
    try {
        fs.rmSync(sessionDir, { recursive: true, force: true });
        console.log('✅ Session directory deleted successfully');
    } catch (err) {
        console.error('❌ Error deleting session directory:', err);
        process.exit(1);
    }
} else {
    console.log('ℹ️ Session directory does not exist');
}

// Recreate session directory
try {
    fs.mkdirSync(sessionDir, { recursive: true });
    console.log('✅ Session directory recreated');
} catch (err) {
    console.error('❌ Error creating session directory:', err);
    process.exit(1);
}

console.log('\n✅ Session reset complete!');
console.log('Now run: node main.js');
console.log('Then scan the QR code URL that appears\n');
