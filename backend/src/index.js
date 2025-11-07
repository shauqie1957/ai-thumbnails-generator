const express = require('express');
const dotenv = require('dotenv');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const { Pool } = require('pg');

dotenv.config();

const app = express();
app.use(express.json());
const PORT = process.env.PORT || 3001;

// Configure PG pool to use the provided Neon connection string.
// When running in production (e.g., deployed to MCP), enable SSL with rejectUnauthorized:false
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

// Run DB init script if present
async function runMigrations() {
  try {
    const initPath = path.join(__dirname, '..', 'db', 'init.sql');
    if (fs.existsSync(initPath)) {
      const sql = fs.readFileSync(initPath, 'utf8');
      if (sql && sql.trim()) {
        console.log('Running DB init script:', initPath);
        await pool.query(sql);
        console.log('DB init script executed successfully');
      }
    } else {
      console.warn('No init.sql found at', initPath);
    }
  } catch (err) {
    console.error('Error running DB init script', err);
    throw err;
  }
}

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.get('/db-test', async (req, res) => {
  try {
    const result = await pool.query('SELECT 1 as result');
    res.json({ ok: true, rows: result.rows });
  } catch (err) {
    console.error('DB test error', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Signup endpoint: expects { email, password, full_name }
app.post('/signup', async (req, res) => {
  const { email, password, full_name } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ ok: false, error: 'email and password are required' });
  }

  try {
    // Check if user already exists
    const exists = await pool.query('SELECT 1 FROM users WHERE email = $1 LIMIT 1', [email]);
    if (exists.rowCount > 0) {
      return res.status(409).json({ ok: false, error: 'User with this email already exists' });
    }

    const saltRounds = 10;
    const password_hash = await bcrypt.hash(password, saltRounds);

    const insert = await pool.query(
      `INSERT INTO users (email, password_hash, full_name)
       VALUES ($1, $2, $3)
       RETURNING id, email, full_name, created_at`,
      [email, password_hash, full_name || null]
    );

    const user = insert.rows[0];
    // Do not return password_hash
    res.status(201).json({ ok: true, user });
  } catch (err) {
    console.error('Signup error', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Basic pool error logging
pool.on('error', (err) => {
  console.error('Unexpected PG connection error', err);
});

let server;

// Start: run migrations then start server
async function startServer() {
  try {
    await runMigrations();
  } catch (err) {
    console.error('Migration failed, exiting', err);
    process.exit(1);
  }

  server = app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

// Graceful shutdown
const shutdown = async () => {
  console.log('Shutting down server...');
  if (server) server.close();
  try {
    await pool.end();
  } catch (e) {
    console.error('Error closing PG pool', e);
  }
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// Kick off
startServer().catch((err) => {
  console.error('Failed to start server', err);
  process.exit(1);
});