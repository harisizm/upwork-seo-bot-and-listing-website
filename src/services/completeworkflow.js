/**
 * COMPLETE WORKFLOW - Refactored to remove GitHub dependency
 */

import { processApifyDataWithChatGPT, injectBrandingSections } from './apifyToGPTProcessor.js';
import { 
  extractDirectoryStructure,
  buildCodeGenerationPrompt,
  generateCodeWithGPT,
  parseCodeResponse,
  cleanFilePath,
  isValidFilePath
} from './Codegenerator.js';
import { writeFilesToDisk } from './gptFileWriter.js';
import { storage } from './storage.js';
import path from 'path';



/**
 * Log file structure
 */
function logFileStructure(files, logFn = console.log) {
  logFn('\n📂 ===== FILE STRUCTURE =====');
  const tree = {};
  files.forEach(file => {
    const parts = file.filepath.split('/');
    let current = tree;
    parts.forEach((part, index) => {
      if (index === parts.length - 1) {
        if (!current._files) current._files = [];
        current._files.push(part);
      } else {
        if (!current[part]) current[part] = {};
        current = current[part];
      }
    });
  });
  
  function printTree(node, prefix = '', name = '') {
    if (name) logFn(`${prefix}${name}/`);
    const dirs = Object.keys(node).filter(k => k !== '_files');
    const files = node._files || [];
    dirs.forEach((dir, index) => {
      const isLast = index === dirs.length - 1 && files.length === 0;
      const connector = isLast ? '└── ' : '├── ';
      const newPrefix = prefix + (isLast ? '    ' : '│   ');
      printTree(node[dir], newPrefix, connector + dir);
    });
    files.forEach((file, index) => {
      const isLast = index === files.length - 1;
      const connector = isLast ? '└── ' : '├── ';
      logFn(`${prefix}${connector}${file}`);
    });
  }
  printTree(tree);
  logFn('============================\n');
}

/**
 * Validate parsed files
 */
function validateParsedFiles(files) {
  console.log('🔍 Validating parsed files...');
  const validFiles = files.filter(file => {
    if (!file.filepath || typeof file.filepath !== 'string') return false;
    const content = file.code || file.content;
    if (!content || typeof content !== 'string' || content.length < 10) return false;
    if (!/\.[a-zA-Z0-9]{1,10}$/.test(file.filepath)) return false;
    return true;
  });
  console.log(`✅ Validated: ${validFiles.length}/${files.length} files are valid\n`);
  return validFiles;
}

/**
 * Parse directory structure to allowed paths
 */
function parseDirectoryStructureToPaths(directoryStructure) {
  console.log('📂 Parsing directory structure to paths...');
  const paths = new Set();
  const lines = directoryStructure.split('\n');
  for (const line of lines) {
    const cleaned = line.replace(/[│├└─\s]/g, '').trim();
    if (!cleaned) continue;
    const hasExtension = /\.[a-zA-Z0-9]{1,10}$/.test(cleaned);
    const lastSegment = cleaned.split('/').pop() || '';
    const isKnownBareFile = /^(LICENSE|NOTICE|CONTRIBUTING|CHANGELOG|README|Makefile|Dockerfile|COPYING|AUTHORS|requirements|setup\.py|Gemfile|Rakefile|Procfile|\.gitignore|\.dockerignore|\.env\.example)$/i.test(lastSegment);
    if (hasExtension || isKnownBareFile) {
      paths.add(cleaned.toLowerCase());
      paths.add(cleaned.toLowerCase().replace(/^\/+/, ''));
    }
  }
  console.log(`✅ Extracted ${paths.size} file paths from directory structure\n`);
  return paths;
}

/**
 * Complete workflow - Local Generation (GitHub features removed)
 */
async function completeWorkflow({ 
  scrapedData, 
  gptReadmeResponse,
  cookies = null,
  logFn = console.log,
  vaPlatform = null,
  campaignId = null
}) {
  logFn('\n🚀 ===== STARTING COMPLETE WORKFLOW (LOCAL) =====\n');
  let repoData = null;
  
  try {
    // ===== STEP 1: Process with ChatGPT or Use Provided Data =====
    logFn('🤖 Step 1: Processing listing data...');

    if (gptReadmeResponse && typeof gptReadmeResponse === 'object' && gptReadmeResponse.repo_name) {
      logFn('✅ Using pre-parsed listing content (VA Campaign)');
      repoData = gptReadmeResponse;
      if (vaPlatform) {
        logFn(`🎨 Injecting ${vaPlatform} branding into Product Page...`);
        repoData.readme = injectBrandingSections(repoData.readme, repoData.repo_name, vaPlatform);
      }
    } else {
      logFn('📤 Sending data to ChatGPT for processing...');
      const skipBranding = scrapedData?.source === 'upwork';
      repoData = await processApifyDataWithChatGPT(scrapedData, logFn, cookies, vaPlatform || 'bitbash', skipBranding);
    }
    
    logFn('✅ Listing content ready');
    logFn(`  📦 Listing: ${repoData.repo_name}`);
    logFn(`  📝 Description: ${repoData.description?.substring(0, 100) || 'N/A'}...`);
    logFn(`  🏷️ Tags: ${repoData.topics?.length || 0}`);
    logFn(`  📄 Product Page: ${repoData.readme?.length || 0} chars\n`);
    if (repoData.blogContent) logFn(`  📰 Blog Content: ${repoData.blogContent.length} chars\n`);
    if (repoData.servicesContent) logFn(`  💼 Services Content: ${repoData.servicesContent.length} chars\n`);
    
    // ===== STEP 2: Store Export Data for Upwork Campaigns =====
    if (campaignId && scrapedData?.source === 'upwork') {
      logFn('💾 Step 2: Storing export data for Upwork campaign...');
      try {
        const category = scrapedData.niche?.toLowerCase().includes('scraper') || 
                        scrapedData.niche?.toLowerCase().includes('scraping')
          ? 'scraper'
          : 'automation';
        
        await storage.storeDataToExport({
          campaignId: campaignId,
          title: repoData.repo_name,
          description: repoData.description || repoData.about || '',
          topics: repoData.topics || [],
          readme: repoData.readme || '',
          category: category,
          platformDomain: scrapedData.platformDomain || 'None'
        });
        
        logFn(`✅ Export data stored successfully`);
      } catch (exportError) {
        logFn(`⚠️ Warning: Failed to store export data: ${exportError.message}\n`);
      }
    }
    
    // Inject HTML Branding if needed
    if (scrapedData?.source === 'upwork' && vaPlatform) {
      logFn('🎨 Step 2.1: Injecting HTML branding into Product Page...');
      repoData.readme = injectBrandingSections(repoData.readme, repoData.repo_name, vaPlatform);
    }
    
    const readmeContent = repoData.readme;

    // ===== STEP 3: Local Code File Writing (Bypassed for Listing Website Database integration) =====
    logFn('📂 Step 3: Bypassing local code generation and disk writing (saving directly to database instead)...');

    logFn('✅ ===== WORKFLOW COMPLETED =====');
    logFn('======================================\n');
    
    return {
      success: true,
      repoData,
      readme: readmeContent,
      blogContent: repoData.blogContent,
      servicesContent: repoData.servicesContent,
      message: 'Product description generated successfully in database'
    };
    
  } catch (error) {
    logFn('\n❌ ===== WORKFLOW FAILED =====');
    logFn(`Error: ${error.message}`);
    logFn(`Stack: ${error.stack}`);
    logFn('==============================\n');
    throw error;
  }
}

export {
  completeWorkflow,
  logFileStructure,
  validateParsedFiles,
  parseDirectoryStructureToPaths
};
