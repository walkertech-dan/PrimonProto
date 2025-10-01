const fs = require('fs');
const path = require('path');

// Ensure session directory exists
const sessionDir = path.join(__dirname, 'session');
if (!fs.existsSync(sessionDir)) {
    fs.mkdirSync(sessionDir, { recursive: true });
}

// Create or update database.json if it doesn't exist or needs modification
const dbPath = path.join(__dirname, 'database.json');
let dbContent = {};

if (fs.existsSync(dbPath)) {
    try {
        dbContent = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
    } catch (err) {
        console.error('Error parsing database.json:', err);
    }
}

// Set worktype to public or use environment variable
dbContent.worktype = process.env.WORKTYPE || dbContent.worktype || 'public';

// Add sudo users from environment variable if provided
if (process.env.SUDO_USERS) {
    const sudoUsers = process.env.SUDO_USERS.split(',').map(num => num.trim());
    dbContent.sudo = [...new Set([...(dbContent.sudo || []), ...sudoUsers])];
}

// Save the updated database.json
fs.writeFileSync(dbPath, JSON.stringify(dbContent, null, 2));

console.log('Heroku setup completed!');