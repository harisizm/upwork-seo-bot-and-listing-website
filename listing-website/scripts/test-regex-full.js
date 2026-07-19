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

  // 1. Directory Tree reconstruction
  // Insert newlines between tree items where they are currently run-on
  cleaned = cleaned.replace(/([^├──└──│\n\s])\s+(├──|└──|│)/g, '$1\n$2');

  // Wrap Directory Tree in ```text ... ``` markdown block
  cleaned = cleaned.replace(/(Directory Structure(?: Tree)?\s*)\n?([^\n]*\/)\n((?:(?:├──|└──|│|  │|   │|\s+│|\s+├──|\s+└──)[^\n]*\n?)+)/g, (match, title, rootDir, treeBody) => {
    if (treeBody.includes('```')) {
      return match;
    }
    return `${title}\n\n\`\`\`text\n${rootDir}\n${treeBody.trim()}\n\`\`\`\n\n`;
  });

  // 2. Use Cases reconstruction
  // Prepend list bullet to Use Cases items
  cleaned = cleaned.replace(/(Use Cases)\s*(\*\*\[[^\]]+\]\*\*)/gi, '$1\n\n- $2');
  cleaned = cleaned.replace(/(Use Cases)\s*([A-Z][a-zA-Z\s]{2,20}\s+use it to)/gi, '$1\n\n- $2');
  
  // Convert subsequent items
  cleaned = cleaned.replace(/([.?!])\s+(\*\*\[[^\]]+\]\*\*)/g, '$1\n- $2');
  cleaned = cleaned.replace(/([.?!])\s+([A-Z][a-zA-Z\s]{2,20}\s+use it to)/g, '$1\n- $2');

  // 3. FAQs reconstruction
  // Split FAQs header from first question
  cleaned = cleaned.replace(/(FAQs)\s*(\*\*|\d+\.)/gi, '$1\n\n$2');
  
  // Format bold questions ending with ? as proper markdown H3
  cleaned = cleaned.replace(/(?:^|\n|([.?!]|\*\*))\s*(\*\*?(?:\d+\.\s+)?([^\?\n]+\?)\*\*?)/g, (match, prev, fullQuest, questionText) => {
    const prefix = prev ? prev + '\n\n' : '';
    return `${prefix}### Q: ${questionText}`;
  });
  
  // Insert newline before answer text
  cleaned = cleaned.replace(/(### Q:[^\n]+\?)\s*([A-Z])/g, '$1\n\n$2');
  cleaned = cleaned.replace(/(\?)\s*([A-Z][a-z]+)/g, '$1\n\n$2');

  return cleaned;
}

async function main() {
  try {
    const { rows } = await pool.query('SELECT content FROM product LIMIT 1');
    if (rows.length > 0) {
      const formatted = testFormat(rows[0].content);
      console.log('=== TEST FORMATTED OUTPUT ===');
      console.log(formatted);
      console.log('=============================');
    }
  } catch (e) {
    console.error(e);
  } finally {
    await pool.end();
  }
}

main();
