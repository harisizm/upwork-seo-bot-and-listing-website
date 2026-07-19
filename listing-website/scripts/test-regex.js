const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'listing_website',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'haris123',
});

function testFormat(content) {
  let cleaned = content;

  console.log('=== BEFORE ===');
  console.log(cleaned.substring(cleaned.indexOf('Directory Structure'), cleaned.indexOf('Directory Structure') + 300));
  console.log('--------------');

  // Let's implement experimental formatting rules:
  
  // 1. Reconstruct Directory Tree
  // Find "Directory Structure Tree" or "Directory Structure"
  // If we see lines with directory tree characters ├──, └──, │
  // Let's replace the inline version with proper newlines and code fences
  cleaned = cleaned.replace(/(Directory Structure(?: Tree)?)\s*([a-zA-Z0-9._-]+\/)?\s*(├──|└──|│)/i, (match, title, rootDir, firstChar) => {
    return `${title}\n\n\`\`\`text\n${rootDir || ''}${firstChar}`;
  });
  
  // Replace subsequent tree items with newlines
  // Match any spaces followed by ├──, └──, or │ and replace with newline + character
  cleaned = cleaned.replace(/([^\n])\s*(├──|└──|│)/g, '$1\n$2');
  
  // Close the directory code block when the tree ends
  // The tree ends when we hit a double hyphen (---) or a heading (##) or empty line followed by non-tree text
  // Let's find the end of the tree and append ```
  // We can do this by looking for the last tree line and inserting ``` after it
  // A tree line is any line starting with ├──, └──, │, or a folder name inside the block
  // Let's implement a simpler line-by-line parser for this in utils.js!

  return cleaned;
}

async function main() {
  try {
    const { rows } = await pool.query('SELECT content FROM product LIMIT 1');
    if (rows.length > 0) {
      const formatted = testFormat(rows[0].content);
      console.log('=== AFTER ===');
      console.log(formatted.substring(formatted.indexOf('Directory Structure'), formatted.indexOf('Directory Structure') + 400));
      console.log('--------------');
    }
  } catch (e) {
    console.error(e);
  } finally {
    await pool.end();
  }
}

main();
