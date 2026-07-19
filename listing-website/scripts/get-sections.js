const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'listing_website',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'haris123',
});

// Copy restoreNewlines and stripBranding from utils.js
function restoreNewlines(content) {
  if (!content) return '';
  let cleaned = content;
  cleaned = cleaned.replace(/([a-z])([A-Z])/g, (match, p1, p2, offset, string) => {
    const wordBefore = string.substring(0, offset + 1).match(/[a-zA-Z]+$/)?.[0] || '';
    const wordAfter = string.substring(offset + 1).match(/^[a-zA-Z]+/)?.[0] || '';
    const fullWord = wordBefore + wordAfter;
    const exceptions = [
      'wordpress', 'javascript', 'openai', 'fastapi', 
      'chatgpt', 'gitlab', 'github', 'bitbash', 
      'cloudflare', 'techstack', 'typescript', 'front-end',
      'back-end', 'post-sale', 'multi-site', 'ad-tech'
    ];
    if (exceptions.some(ext => fullWord.toLowerCase().includes(ext))) {
      return match;
    }
    return p1 + '\n\n' + p2;
  });
  cleaned = cleaned.replace(/([a-zA-Z0-9.?!:])-\s+([A-Z])/g, '$1\n- $2');
  cleaned = cleaned.replace(/([a-zA-Z0-9.?!:])\s*>\s+/g, '$1\n\n> ');
  cleaned = cleaned.replace(/([a-zA-Z0-9.?!:])\s*\|/g, '$1\n\n|');
  cleaned = cleaned.replace(/\|\s*\|/g, '|\n|');
  cleaned = cleaned.replace(/([a-zA-Z0-9.?!:])\s*(#+\s+)/g, '$1\n\n$2');
  cleaned = cleaned.replace(/([a-zA-Z0-9.?!:])\s*(---+)/g, '$1\n\n$2');
  cleaned = cleaned.replace(/(---+)\s*(#+\s+)/g, '$1\n\n$2');
  cleaned = cleaned.replace(/([.?!])\s*(Q[0-9]+:)/g, '$1\n\n$2');
  return cleaned;
}

function stripBranding(content) {
  if (!content) return '';
  let cleaned = content;
  cleaned = cleaned.replace(/&nbsp;/gi, ' ');
  cleaned = cleaned.replace(/<p align="center"[^>]*>[\s\S]*?<\/p>/gi, (match) => {
    if (
      match.includes('Bitbash Banner') ||
      match.includes('t.me/Bitbash') ||
      match.includes('wa.me/923249868488') ||
      match.includes('sale@bitbash.dev') ||
      match.includes('Book a Call') ||
      match.includes('Watch on YouTube') ||
      match.includes('calendar.app.google') ||
      match.includes('youtube.com/@bitbash-demos') ||
      match.includes('Created by Bitbash') ||
      match.includes('Let\'s Chat') ||
      match.includes('👆👆')
    ) {
      return '';
    }
    return match;
  });
  cleaned = cleaned.replace(/<table>[\s\S]*?<\/table>/gi, (match) => {
    if (
      match.includes('Nathan Pennington') ||
      match.includes('Eliza') ||
      match.includes('review1.gif') ||
      match.includes('review2.gif') ||
      match.includes('Bitbash is a top-tier')
    ) {
      return '';
    }
    return match;
  });
  cleaned = cleaned.replace(/Created by Bitbash, built to showcase our approach to Scraping and Automation! If you are looking for/gi, '');
  cleaned = cleaned.replace(/Created by Bitbash, built to showcase our approach to Scraping/gi, '');
  return cleaned.trim();
}

async function main() {
  try {
    const { rows } = await pool.query('SELECT content FROM product LIMIT 1');
    if (rows.length > 0) {
      const cleaned = restoreNewlines(stripBranding(rows[0].content));
      console.log('--- CLEANED PORTIONS (Search for Directory, Use Cases, FAQs) ---');
      
      // Let's print parts of the string that match Directory Structure Tree, Use Cases, FAQs
      const dirIndex = cleaned.indexOf('Directory Structure');
      const useIndex = cleaned.indexOf('Use Cases');
      const faqIndex = cleaned.indexOf('FAQs');
      
      if (dirIndex !== -1) {
        console.log('=== DIRECTORY ===');
        console.log(cleaned.substring(dirIndex, dirIndex + 400));
      }
      if (useIndex !== -1) {
        console.log('=== USE CASES ===');
        console.log(cleaned.substring(useIndex, useIndex + 400));
      }
      if (faqIndex !== -1) {
        console.log('=== FAQS ===');
        console.log(cleaned.substring(faqIndex, faqIndex + 400));
      }
    } else {
      console.log('No content in product table');
    }
  } catch (e) {
    console.error(e);
  } finally {
    await pool.end();
  }
}

main();
