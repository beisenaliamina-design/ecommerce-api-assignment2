const { Pool } = require('pg');

const pool = new Pool({
  user: 'postgres',
  password: '1206',
  host: 'localhost',
  port: 5432,
  database: 'ecommerce_db',
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

module.exports = pool; 