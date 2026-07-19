const { Client } = require('pg');
require('dotenv').config();

async function createDb() {
  // Connect to the default 'postgres' database to create the new one
  const client = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: 'postgres',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'haris123',
  });

  try {
    await client.connect();
    console.log('[Create DB] Connected to postgres database.');
    
    // Check if listing_website database exists
    const checkRes = await client.query("SELECT 1 FROM pg_database WHERE datname = 'listing_website'");
    
    if (checkRes.rows.length === 0) {
      console.log("[Create DB] Database 'listing_website' does not exist. Creating it...");
      // CREATE DATABASE cannot run inside a transaction block, so we run it directly
      await client.query('CREATE DATABASE listing_website');
      console.log("[Create DB] Database 'listing_website' created successfully!");
    } else {
      console.log("[Create DB] Database 'listing_website' already exists.");
    }
  } catch (error) {
    console.error('[Create DB Error] Failed to create database:', error);
  } finally {
    await client.end();
  }
}

createDb();
