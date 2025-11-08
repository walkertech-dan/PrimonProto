const { Pool } = require('pg');

// PostgreSQL connection configuration
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  }
});

// Test database connection
pool.on('connect', () => {
  console.log('Connected to PostgreSQL database');
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle client', err);
  process.exit(-1);
});

// Function to save session data
async function saveSession(sessionId, sessionData) {
  try {
    const query = `
      INSERT INTO sessions (session_id, session_data, updated_at)
      VALUES ($1, $2, NOW())
      ON CONFLICT (session_id)
      DO UPDATE SET session_data = $2, updated_at = NOW()
    `;
    await pool.query(query, [sessionId, sessionData]);
    console.log('Session saved to database');
  } catch (error) {
    console.error('Error saving session:', error);
  }
}

// Function to load session data
async function loadSession(sessionId) {
  try {
    const query = 'SELECT session_data FROM sessions WHERE session_id = $1';
    const result = await pool.query(query, [sessionId]);
    if (result.rows.length > 0) {
      console.log('Session loaded from database');
      return result.rows[0].session_data;
    }
    return null;
  } catch (error) {
    console.error('Error loading session:', error);
    return null;
  }
}

// Function to save auth keys
async function saveAuthKeys(keys) {
  try {
    const query = `
      INSERT INTO sessions (session_id, session_data, updated_at)
      VALUES ($1, $2, NOW())
      ON CONFLICT (session_id)
      DO UPDATE SET session_data = $2, updated_at = NOW()
    `;
    await pool.query(query, ['whatsapp_keys', JSON.stringify(keys)]);
    console.log('Auth keys saved to database');
  } catch (error) {
    console.error('Error saving auth keys:', error);
  }
}

// Function to load auth keys
async function loadAuthKeys() {
  try {
    const query = 'SELECT session_data FROM sessions WHERE session_id = $1';
    const result = await pool.query(query, ['whatsapp_keys']);
    if (result.rows.length > 0) {
      console.log('Auth keys loaded from database');
      return JSON.parse(result.rows[0].session_data);
    }
    return {};
  } catch (error) {
    console.error('Error loading auth keys:', error);
    return {};
  }
}

// Function to save bot configuration
async function saveConfig(config) {
  try {
    const query = `
      INSERT INTO config (key, value, updated_at)
      VALUES ($1, $2, NOW())
      ON CONFLICT (key)
      DO UPDATE SET value = $2, updated_at = NOW()
    `;
    await pool.query(query, ['bot_config', JSON.stringify(config)]);
    console.log('Configuration saved to database');
  } catch (error) {
    console.error('Error saving config:', error);
  }
}

// Function to load bot configuration
async function loadConfig() {
  try {
    const query = 'SELECT value FROM config WHERE key = $1';
    const result = await pool.query(query, ['bot_config']);
    if (result.rows.length > 0) {
      return JSON.parse(result.rows[0].value);
    }
    return {};
  } catch (error) {
    console.error('Error loading config:', error);
    return {};
  }
}

// Initialize database tables
async function initDatabase() {
  try {
    // Create sessions table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS sessions (
        session_id VARCHAR(255) PRIMARY KEY,
        session_data TEXT,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);

    // Create config table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS config (
        key VARCHAR(255) PRIMARY KEY,
        value TEXT,
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);

    console.log('Database tables initialized');
  } catch (error) {
    console.error('Error initializing database:', error);
  }
}

module.exports = {
  pool,
  saveSession,
  loadSession,
  saveAuthKeys,
  loadAuthKeys,
  saveConfig,
  loadConfig,
  initDatabase
};
