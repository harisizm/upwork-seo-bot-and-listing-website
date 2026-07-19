/**
 * MongoDB Data Export Script
 * Exports all collections from the MongoDB Atlas database to JSON files.
 * Run with: node scripts/export-mongodb.mjs
 */

import { MongoClient } from 'mongodb';
import { writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const MONGODB_URI = "mongodb+srv://jaishasohail419_db_user:FnLrrjb3iYhiqfIN@cluster0.kjhwa8e.mongodb.net/?appName=Cluster0";
const DB_NAME = 'github_automation_UTP2';

// Output directory for exported data
const OUTPUT_DIR = join(__dirname, '..', 'mongodb-export');

const COLLECTIONS = [
  'campaigns',
  'starsCampaigns',
  'indexerCampaigns',
  'viewCampaigns',
  'upworkCampaigns',
  'logs',
  'gptAccounts',
  'processedJobs',
  'dataToExport',
  // Legacy collections (export for reference, won't be imported)
  'accountGroups',
  'githubAccounts',
  'proxyBulks',
];

async function exportData() {
  console.log('🔌 Connecting to MongoDB Atlas...');
  
  const client = new MongoClient(MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
  });

  try {
    await client.connect();
    await client.db('admin').command({ ping: 1 });
    console.log('✅ Connected to MongoDB Atlas');

    const db = client.db(DB_NAME);

    // Create output directory
    mkdirSync(OUTPUT_DIR, { recursive: true });
    console.log(`📁 Output directory: ${OUTPUT_DIR}`);

    let totalDocuments = 0;

    for (const collectionName of COLLECTIONS) {
      try {
        const collection = db.collection(collectionName);
        const documents = await collection.find({}).toArray();
        
        const outputFile = join(OUTPUT_DIR, `${collectionName}.json`);
        writeFileSync(outputFile, JSON.stringify(documents, null, 2), 'utf-8');
        
        console.log(`  📄 ${collectionName}: ${documents.length} documents → ${collectionName}.json`);
        totalDocuments += documents.length;
      } catch (error) {
        console.error(`  ❌ Error exporting ${collectionName}:`, error.message);
      }
    }

    console.log(`\n✅ Export complete! ${totalDocuments} total documents exported to ${OUTPUT_DIR}`);

  } catch (error) {
    console.error('❌ Export failed:', error.message);
    process.exit(1);
  } finally {
    await client.close();
    console.log('👋 MongoDB connection closed');
  }
}

exportData();
