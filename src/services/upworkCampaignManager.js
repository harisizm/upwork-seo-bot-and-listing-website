import EventEmitter from 'events';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { storage } from './storage.js';
import { upworkJobService } from './upworkJobService.js';
import { processApifyDataWithChatGPT } from './apifyToGPTProcessor.js';
import { parseCodeResponse, generateCodeWithGPT } from './Codegenerator.js';
import { completeWorkflow } from './completeworkflow.js';
import { extractAndRepairJSON, normalizeJobFilterResponse } from '../utils/jsonRepairUtil.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Upwork Campaign Manager
 * Continuously fetches Upwork jobs, filters them with GPT, and creates repos
 */
class UpworkCampaignManager extends EventEmitter {
  constructor() {
    super();
    this.running = new Map();
    this.seenJobIds = new Map(); // Track seen jobs per campaign: campaignId -> Set of job IDs
    this.prompts = {
      filter: '',
      scraperReadme: '',
      automationReadme: ''
    };
    this.loadPrompts();
    console.log('UpworkCampaignManager initialized');
  }

  /**
   * Check if job was posted within the specified number of minutes
   * @param {string|number|Date} createdDateTime - Job posting time
   * @param {number} minutes - Time window in minutes (default: 5)
   * @returns {boolean}
   */
  isJobPostedWithinMinutes(createdDateTime, minutes = 15) {
    if (!createdDateTime || createdDateTime === 'Unknown') {
      return false;
    }

    const now = new Date();
    let jobDate = null;

    try {
      // Handle Date object
      if (createdDateTime instanceof Date) {
        jobDate = createdDateTime;
      }
      // Handle timestamp (milliseconds)
      else if (typeof createdDateTime === 'number') {
        jobDate = new Date(createdDateTime);
      }
      // Handle string
      else if (typeof createdDateTime === 'string') {
        // Try ISO format first
        jobDate = new Date(createdDateTime);
        
        // If invalid, try parsing as timestamp
        if (isNaN(jobDate.getTime())) {
          const timestamp = parseFloat(createdDateTime);
          if (!isNaN(timestamp)) {
            jobDate = new Date(timestamp);
          }
        }
      }

      if (!jobDate || isNaN(jobDate.getTime())) {
        return false;
      }

      // Calculate time difference in minutes
      const diffMs = now - jobDate;
      const diffMinutes = diffMs / (1000 * 60);
      
      return diffMinutes <= minutes;

    } catch (error) {
      console.error('Error parsing job date:', error);
      return false;
    }
  }

  /**
   * Extract topics from metadata block with comprehensive pattern support
   */
  extractTopicsFromMetadata(metadataBlock) {
    console.log('\n🔍 Extracting topics with comprehensive pattern matching...');
    
    const topics = [];
    
    // Pattern 1: Single line with label (comma, semicolon, pipe separated)
    const singleLinePatterns = [
      /(?:Related Topics|Topics|Tags|Keywords):\s*([^\n]+)/i,
      /(?:Related Topics|Topics|Tags|Keywords)\s*[=:]\s*([^\n]+)/i,
    ];
    
    for (const pattern of singleLinePatterns) {
      const match = metadataBlock.match(pattern);
      if (match) {
        console.log(`  ✅ Found single-line topics: ${pattern}`);
        const rawTopics = match[1];
        
        // Try various delimiters: comma, semicolon, pipe, newline
        const delimiters = [',', ';', '|', '\n'];
        let extracted = [];
        
        for (const delimiter of delimiters) {
          if (rawTopics.includes(delimiter)) {
            extracted = rawTopics.split(delimiter).map(t => t.trim()).filter(t => t.length > 0);
            if (extracted.length > 1) break;
          }
        }
        
        // If no delimiter worked, try space-separated (if multiple words)
        if (extracted.length === 0) {
          extracted = [rawTopics.trim()];
        }
        
        topics.push(...extracted);
        if (topics.length > 0) return this.cleanTopicsArray(topics);
      }
    }
    
    // Pattern 2: Multi-line topics (bullet points or numbered)
    const multiLineMatch = metadataBlock.match(
      /(?:Related Topics|Topics|Tags|Keywords):\s*\n([\s\S]*?)(?=\n\n|\n[A-Z]|$)/i
    );
    
    if (multiLineMatch) {
      console.log('  ✅ Found multi-line topics');
      const lines = multiLineMatch[1].split('\n').map(l => l.trim()).filter(l => l.length > 0);
      
      for (const line of lines) {
        // Remove bullet points, numbers, dashes
        const cleaned = line.replace(/^[-*•\d\.\)]+\s*/, '').trim();
        if (cleaned.length > 0 && !cleaned.match(/^[A-Z][a-z]+\s*:/)) {
          topics.push(cleaned);
        }
      }
      
      if (topics.length > 0) return this.cleanTopicsArray(topics);
    }
    
    // Pattern 3: Array format ["topic1", "topic2"] or ['topic1', 'topic2']
    const arrayMatch = metadataBlock.match(
      /(?:Related Topics|Topics|Tags|Keywords):\s*\[([\s\S]*?)\]/i
    );
    
    if (arrayMatch) {
      console.log('  ✅ Found array-formatted topics');
      const arrayContent = arrayMatch[1];
      const items = arrayContent.match(/["']([^"']+)["']/g);
      
      if (items) {
        topics.push(...items.map(item => item.replace(/["']/g, '').trim()));
        if (topics.length > 0) return this.cleanTopicsArray(topics);
      }
    }
    
    // Pattern 4: Inline within metadata (no explicit label, after description)
    const inlineMatch = metadataBlock.match(
      /Description:[^\n]*\n\s*([a-z0-9-]+(?:\s*,\s*[a-z0-9-]+){2,})/i
    );
    
    if (inlineMatch) {
      console.log('  ✅ Found inline topics after description');
      topics.push(...inlineMatch[1].split(',').map(t => t.trim()));
      if (topics.length > 0) return this.cleanTopicsArray(topics);
    }
    
    // Pattern 5: Anywhere in metadata with common topic keywords
    const anywhereMatch = metadataBlock.match(
      /(?:scraper|automation|api|data|web|tool|bot|monitor|tracker|parser|extractor|crawler|fetcher)(?:\s*,\s*(?:[a-z0-9-]+)){2,}/i
    );
    
    if (anywhereMatch) {
      console.log('  ✅ Found topics by keyword detection');
      topics.push(...anywhereMatch[0].split(',').map(t => t.trim()));
      if (topics.length > 0) return this.cleanTopicsArray(topics);
    }
    
    console.log('  ⚠️  No topics found with any pattern');
    return [];
  }

  cleanTopicsArray(topics) {
    const cleaned = topics
      .map(t => {
        // Remove quotes, brackets, extra spaces
        let clean = t.replace(/["'\[\]()]/g, '').trim();
        
        // Remove leading bullets, numbers, dashes
        clean = clean.replace(/^[-*•\d\.\)]+\s*/, '');
        
        // GitHub topic rules: lowercase, alphanumeric + hyphens only
        // 1. Convert to lowercase first
        clean = clean.toLowerCase();
        
        // 2. Replace all whitespace with hyphens
        clean = clean.replace(/\s+/g, '-');
        
        // 3. Replace all non-alphanumeric chars (except hyphens) with hyphens
        clean = clean.replace(/[^a-z0-9-]/g, '-');
        
        // 4. Collapse multiple consecutive hyphens
        clean = clean.replace(/-+/g, '-');
        
        // 5. Remove leading/trailing hyphens
        clean = clean.replace(/^-+|-+$/g, '');
        
        return clean;
      })
      .filter(t => {
        // GitHub limits: 1-50 chars, not just numbers
        return t.length > 0 && t.length <= 50 && !/^\d+$/.test(t);
      })
      .slice(0, 20); // Max 20 topics per GitHub
    
    // Remove duplicates
    return [...new Set(cleaned)];
  }

  /**
   * Log function - same as before
   */
  /**
   * Load prompts from text files
   */
  loadPrompts() {
    try {
      const promptsDir = path.join(__dirname, '..', '..', 'prompts');
      
      this.prompts.filter = fs.readFileSync(
        path.join(promptsDir, 'viability-check.txt'),
        'utf-8'
      );
      
      this.prompts.scraperReadme = fs.readFileSync(
        path.join(promptsDir, 'product-blog-services-scraper-generation.txt'),
        'utf-8'
      );
      
      this.prompts.automationReadme = fs.readFileSync(
        path.join(promptsDir, 'product-blog-services-automation-generation.txt'),
        'utf-8'
      );
      
      console.log('✅ Loaded all prompts successfully');
    } catch (error) {
      console.error('❌ Failed to load prompts:', error);
      throw new Error('Failed to load prompts. Make sure prompt files exist in the prompts folder.');
    }
  }

  log(campaignId, level, message) {
    const evt = { campaignId, level, message, timestamp: Date.now() };
    storage.appendLog(campaignId, evt);
    this.emit('log', evt);
    
    const emoji = {
      info: '[info]',
      success: '[success]',
      error: '[error]',
      warning: '[warning]'
    }[level] || '[log]';

    const timestampStr = new Date().toLocaleString();
    console.log(`[${timestampStr}] ${emoji} [${campaignId}] ${message}`);
  }

  setStatus(campaignId, status) {
    console.log(`Setting Upwork campaign ${campaignId} status to: ${status}`);
    storage.updateUpworkCampaign(campaignId, { status });
    this.emit('status', { campaignId, status });
  }

  updateProgress(campaignId, processed, total, viable = 0, nonViable = 0) {
    const progress = { processed, total, viable, nonViable };
    console.log(`Progress update: ${processed}/${total} (Viable: ${viable}, Non-viable: ${nonViable})`);
    storage.updateUpworkCampaign(campaignId, { progress });
    this.emit('progress', { campaignId, ...progress });
  }

  /**
   * Filter job with GPT using the SaaS viability filter prompt
   * @param {Object} jobDetails - Detailed job information
   * @param {string} cookies - GPT account cookies
   * @returns {Promise<{viable: boolean, niche: string, platform: string, tool: string}>}
   */
  /**
   * Send prompt using clipboard paste method (most reliable)
   */
  async sendPromptToGPT(page, prompt, logFn) {
    logFn(`📤 Preparing to send prompt...`);
    
    const textareaSelector = '#prompt-textarea, textarea[placeholder*="Message"], [contenteditable="true"]';

    try {
      logFn(`⌨️ Focusing input and inserting prompt text directly...`);
      await page.waitForSelector(textareaSelector, { timeout: 15000 });
      await page.focus(textareaSelector);
      await new Promise(resolve => setTimeout(resolve, 300));

      // Clear existing content in the input
      await page.evaluate((selector) => {
        const el = document.querySelector(selector);
        if (!el) return;
        if (el.contentEditable === 'true') {
          el.innerHTML = '';
        } else {
          el.value = '';
        }
      }, textareaSelector);

      // Direct insertion via execCommand
      const insertSuccess = await page.evaluate((selector, text) => {
        const el = document.querySelector(selector);
        if (!el) return false;
        el.focus();
        return document.execCommand('insertText', false, text);
      }, textareaSelector, prompt);

      if (insertSuccess) {
        logFn(`✅ Prompt text inserted via execCommand`);
      } else {
        logFn(`⚠️ execCommand failed, using direct property assignment fallback...`);
        await page.evaluate((selector, text) => {
          const el = document.querySelector(selector);
          if (!el) return;
          if (el.contentEditable === 'true') {
            el.textContent = text;
            el.innerText = text;
          } else {
            el.value = text;
          }
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
        }, textareaSelector, prompt);
      }

      // Force React/Lexical editor state updates by typing a space and backspacing it
      await page.focus(textareaSelector);
      await new Promise(resolve => setTimeout(resolve, 200));
      await page.keyboard.type(' ');
      await page.keyboard.press('Backspace');
      await new Promise(resolve => setTimeout(resolve, 500));

      // Verify character count
      const len = await page.evaluate((selector) => {
        const el = document.querySelector(selector);
        return el ? (el.value || el.textContent || el.innerText || '').length : 0;
      }, textareaSelector);

      logFn(`📊 Input verification: successfully wrote ${len} / ${prompt.length} characters`);

      if (len < prompt.length * 0.9) {
        logFn(`⚠️ Verification indicates incomplete input. Running Puppeteer keyboard typing fallback...`);
        await page.focus(textareaSelector);
        await page.keyboard.down('Control');
        await page.keyboard.press('KeyA');
        await page.keyboard.up('Control');
        await page.keyboard.press('Backspace');
        await page.keyboard.type(prompt);
      }
    } catch (error) {
      logFn(`❌ Failed to write prompt text: ${error.message}`);
      throw error;
    }
    
    // Wait a moment for the text to be processed
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Find and click send button with retry verification
    logFn(`📤 Sending message...`);
    
    let sent = false;
    const activeSendButton = 'button[data-testid="send-button"]:not([disabled]), button[aria-label*="Send"]:not([disabled])';

    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await page.waitForSelector(activeSendButton, { timeout: 6000 });
        await page.click(activeSendButton);
        
        // Wait a moment to see if it submitted
        await new Promise(resolve => setTimeout(resolve, 3000));
        
        // Check if stop generating button is now visible (indicating it is typing)
        const isGenerating = await page.evaluate(() => {
          const stopBtn = document.querySelector('button[data-testid="stop-button"]') || 
                          document.querySelector('button[aria-label*="Stop"]') ||
                          document.querySelector('button[aria-label*="stop"]');
          return !!stopBtn;
        });
        
        if (isGenerating) {
          logFn(`✅ Message successfully sent (typing detected on attempt ${attempt})`);
          sent = true;
          break;
        }
        
        logFn(`⚠️ Send button click attempt ${attempt} did not trigger submission, retrying...`);
      } catch (clickErr) {
        logFn(`⚠️ Attempt ${attempt} failed to click send button: ${clickErr.message}. Pressing Enter fallback...`);
        await page.keyboard.press('Enter');
        await new Promise(resolve => setTimeout(resolve, 3000));
      }
    }

    if (!sent) {
      logFn(`⚠️ Verification could not confirm typing started, proceeding to response checks anyway.`);
    }
  }

  /**
   * Send prompt by directly manipulating the DOM (fallback method) with keyboard fallback
   */
  async sendPromptDirectDOM(page, prompt, textareaSelector) {
    await page.evaluate((selector, text) => {
      const el = document.querySelector(selector);
      if (!el) return;

      try {
        el.focus();
        if (el.contentEditable === 'true') {
          const range = document.createRange();
          range.selectNodeContents(el);
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
        } else {
          el.select();
        }
        document.execCommand('insertText', false, text);
      } catch (e) {
        console.error('Direct set via execCommand failed:', e);
        try {
          if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
            el.value = text;
          } else {
            el.textContent = text;
            el.innerText = text;
          }
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
        } catch (fallbackErr) {
          console.error('Direct set fallback failed:', fallbackErr);
        }
      }
    }, textareaSelector, prompt);

    // Verification step: if the input field is still empty, trigger typing natively
    const len = await page.evaluate((selector) => {
      const el = document.querySelector(selector);
      return el ? (el.value || el.textContent || el.innerText || '').length : 0;
    }, textareaSelector);

    if (len < prompt.length * 0.9) {
      console.log('⚠️ Direct DOM method failed to write content. Typing via Puppeteer keyboard...');
      await page.focus(textareaSelector);
      await page.keyboard.down('Control');
      await page.keyboard.press('KeyA');
      await page.keyboard.up('Control');
      await page.keyboard.press('Backspace');
      await page.keyboard.type(prompt);
    }
  }

  /**
   * Wait for GPT response to complete with robust detection and timeout safeguards
   * Backwards compatible signature: (page, logFn, maxStableChecks?, checkInterval?, minLength?)
   */
  async waitForGPTResponse(page, logFn, a = 5, b = 2000, c = 50) {
    // Support old positional args or new options object
    const opts = typeof a === 'object'
      ? { maxStableChecks: 5, checkInterval: 2000, minLength: 50, overallTimeoutMs: 120000, resendOnIdleMs: 15000, ...a }
      : { maxStableChecks: a, checkInterval: b, minLength: c, overallTimeoutMs: 120000, resendOnIdleMs: 15000 };

    let previousLength = 0;
    let stableCount = 0;
    const start = Date.now();
    let lastChangeTs = Date.now();
    let resentOnce = false;
    const stuckTimeoutMs = 40000; // 40 seconds stuck at 0 check

    logFn(`⏳ Waiting for response to complete...`);

    while (true) {
      // 1. Overall timeout guard
      const elapsed = Date.now() - start;
      if (elapsed > opts.overallTimeoutMs) {
        logFn(`⏱️ Timeout waiting for response (~${Math.round(opts.overallTimeoutMs/1000)}s). Proceeding with current content.`);
        break;
      }

      await new Promise(resolve => setTimeout(resolve, opts.checkInterval));

      // 2. Check for ChatGPT DOM errors/alerts
      const errorDetails = await page.evaluate(() => {
        // Check for error elements
        const errorElements = document.querySelectorAll('.text-red-500, [class*="error-message"]');
        for (const el of errorElements) {
          if (el.textContent && el.textContent.trim().length > 0) {
            return { hasError: true, message: el.textContent.trim() };
          }
        }
        
        // Check for alert banners or rate limits
        const banners = document.querySelectorAll('[role="alert"], .alert, [class*="banner"]');
        for (const el of banners) {
          const txt = (el.textContent || '').toLowerCase();
          if (txt.includes('error') || txt.includes('went wrong') || txt.includes('too many requests') || txt.includes('reached your limit')) {
            return { hasError: true, message: el.textContent.trim() };
          }
        }
        return { hasError: false };
      });

      if (errorDetails.hasError) {
        logFn(`🚨 ChatGPT error detected in DOM: "${errorDetails.message}". Aborting loop.`);
        throw new Error(`ChatGPT responded with error: ${errorDetails.message}`);
      }

      const state = await page.evaluate(() => {
        const messages = document.querySelectorAll('[data-message-author-role="assistant"]');
        const last = messages.length > 0 ? messages[messages.length - 1] : null;
        const length = last ? (last.textContent?.length || 0) : 0;
        const isGenerating = !!(document.querySelector('[data-testid="stop-button"], [aria-label*="Stop generating"]'));
        const hasRegenerate = !!document.querySelector('[data-testid="regenerate-button"], button:has(svg[aria-label*="Regenerate"])');
        return { length, isGenerating, hasRegenerate };
      });

      // 3. Consider finished if generation stopped and we have meaningful content
      if (!state.isGenerating && state.length > opts.minLength) {
        // Require a couple stable checks to ensure it's settled
        if (state.length === previousLength) {
          stableCount++;
          logFn(`✓ Content stable (${stableCount}/${opts.maxStableChecks}) at ${state.length} chars`);
        } else {
          stableCount = 0;
          logFn(`⏳ Content growing: ${state.length} characters`);
        }
        previousLength = state.length;

        if (stableCount >= opts.maxStableChecks) {
          logFn(`✅ Response complete (stable at ${state.length} chars)`);
          break;
        }
        continue;
      }

      // 4. Track changes to detect if stuck
      if (state.length !== previousLength) {
        lastChangeTs = Date.now();
        stableCount = 0;
        previousLength = state.length;
      } else if (state.length === 0 && (Date.now() - lastChangeTs) > stuckTimeoutMs) {
        // Stuck at 0 characters for too long
        logFn(`🚨 Response stuck at 0 characters for ${Math.round(stuckTimeoutMs / 1000)} seconds. Aborting loop.`);
        throw new Error(`ChatGPT failed to start generating output within ${Math.round(stuckTimeoutMs / 1000)}s.`);
      }

      // 5. If idle for too long and nothing seems to be generating, try a gentle nudge (press Enter once)
      if (!state.isGenerating && state.length <= opts.minLength && (Date.now() - lastChangeTs) > opts.resendOnIdleMs && !resentOnce) {
        try {
          logFn('⚠️ No output detected after sending. Nudging with Enter once...');
          await page.keyboard.press('Enter');
          resentOnce = true;
          lastChangeTs = Date.now();
          continue;
        } catch {}
      }

      // Keep page scrolled to bottom to avoid lazy rendering issues
      try {
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      } catch {}
    }
  }

  /**
   * Extract response from ChatGPT DOM
   * FIXED: Preserves code fences for metadata extraction
   */
  async extractGPTResponse(page) {
    return await page.evaluate(() => {
      const messages = document.querySelectorAll('[data-message-author-role="assistant"]');
      if (messages.length > 0) {
        const lastMessage = messages[messages.length - 1];
        
        // Remove copy buttons
        const clone = lastMessage.cloneNode(true);
        clone.querySelectorAll('button, [class*="copy"], [aria-label*="Copy"]').forEach(el => el.remove());
        
        // Reconstruct markdown with code fences
        let fullText = '';
        
        // Find all code blocks and reconstruct with fences
        const codeBlocks = clone.querySelectorAll('pre');
        if (codeBlocks.length > 0) {
          // Walk through DOM to preserve order
          const walker = document.createTreeWalker(
            clone,
            NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
            null
          );
          
          let node;
          let lastProcessedPre = null;
          
          while (node = walker.nextNode()) {
            // Skip if already processed as part of a pre block
            if (lastProcessedPre && lastProcessedPre.contains(node)) {
              continue;
            }
            
            if (node.nodeName === 'PRE') {
              lastProcessedPre = node;
              const code = node.querySelector('code');
              if (code) {
                // Get language from class (e.g., "language-pgsql")
                const langClass = code.className.match(/language-(\w+)/);
                const lang = langClass ? langClass[1] : '';
                
                // Reconstruct code fence
                fullText += `\n\`\`\`${lang}\n${code.textContent}\n\`\`\`\n`;
              }
            } else if (node.nodeType === Node.TEXT_NODE) {
              // Add text nodes
              const text = node.textContent.trim();
              if (text) {
                fullText += text + '\n';
              }
            } else if (node.nodeName === 'P' || node.nodeName === 'H1' || node.nodeName === 'H2' || node.nodeName === 'H3') {
              // For paragraphs and headers, get their text if not already processed
              if (!lastProcessedPre || !lastProcessedPre.contains(node)) {
                const text = node.textContent.trim();
                if (text && !fullText.includes(text)) {
                  fullText += text + '\n';
                }
              }
            }
          }
          
          return fullText.replace(/Copy code/gi, '').replace(/\n{3,}/g, '\n\n').trim();
        }
        
        // Fallback to textContent if no code blocks
        return lastMessage.textContent || '';
      }
      return '';
    });
  }

  /**
   * Sanitize cookies for Puppeteer / DevTools Protocol compatibility
   * Same implementation as apifyToGPTProcessor.js
   */
  sanitizeCookies(cookies) {
    if (!Array.isArray(cookies)) return [];
    
    return cookies.map(c => {
      try {
        const domain = c.domain ? c.domain.replace(/^\./, '') : 'chatgpt.com';
        const url = (c.secure !== false ? 'https://' : 'http://') + domain + (c.path || '/');

        const out = {
          name: c.name || c.key || '',
          value: c.value || c.session || c.sessionToken || '',
          domain: c.domain,
          url: url,
          path: c.path || '/',
          secure: c.secure !== false,
          httpOnly: !!c.httpOnly
        };

        // expirationDate -> expires (DevTools expects number of seconds)
        if (c.expirationDate && !isNaN(Number(c.expirationDate))) {
          out.expires = Math.floor(Number(c.expirationDate));
        }

        // Normalize sameSite values to Strict, Lax, None (case-sensitive per protocol)
        if (c.sameSite) {
          const s = String(c.sameSite).toLowerCase();
          if (s === 'lax') out.sameSite = 'Lax';
          else if (s === 'strict') out.sameSite = 'Strict';
          else if (s === 'none' || s === 'no_restriction' || s === 'no-restrictions' || s === 'no-restriction') out.sameSite = 'None';
          // otherwise omit invalid sameSite
        }

        // Drop empty-name/value cookies
        if (!out.name || out.value === undefined || out.value === null) return null;

        return out;
      } catch (e) {
        return null;
      }
    }).filter(Boolean);
  }

  async filterJobWithGPT(jobDetails, cookies, campaignId) {
    this.log(campaignId, 'info', `🤖 Filtering job: ${jobDetails.title}`);
    
    const puppeteer = (await import('puppeteer')).default;
    let browser;
    
    try {
      // Build the full prompt
      const jobDescription = upworkJobService.buildJobDescription(jobDetails);
      const fullPrompt = `${this.prompts.filter}\n\n====================================================\n\nJob to analyze:\n\n${jobDescription}`;
      
      this.log(campaignId, 'info', 'Sending job to GPT for viability check...');

      //de comment after selector issue resolved //haris

      // Launch headless browser (same as apifyToGPTProcessor)
      browser = await puppeteer.launch({
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-blink-features=AutomationControlled',
          '--disable-dev-shm-usage',
          '--disable-web-security',
          '--disable-features=IsolateOrigins,site-per-process'
        ],
        ignoreDefaultArgs: ['--enable-automation'],
        defaultViewport: { width: 1920, height: 1080 }
      });


      const page = await browser.newPage();

      // Set realistic user agent
      await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

      // Load cookies with sanitization
      if (cookies && Array.isArray(cookies)) {
        const sanitizedCookies = this.sanitizeCookies(cookies);
        if (sanitizedCookies.length > 0) {
          await page.setCookie(...sanitizedCookies);
        }
      }

      // Navigate to ChatGPT
      await page.goto('https://chatgpt.com/', { 
        waitUntil: 'networkidle2',
        timeout: 60000 
      });

      // Wait for page load
      await new Promise(resolve => setTimeout(resolve, 3000));

      // Check if logged in
      const isLoggedIn = await page.evaluate(() => {
        return !document.URL.includes('/auth/login');
      });

      if (!isLoggedIn) {
        throw new Error('Not logged in to ChatGPT. Please update GPT account cookies.');
      }

      // Wait for textarea
      await page.waitForSelector('textarea, div[contenteditable="true"]', { timeout: 30000 });

      // Send prompt using helper method (same as apifyToGPTProcessor)
      await this.sendPromptToGPT(page, fullPrompt, (msg) => this.log(campaignId, 'info', msg));

      // Wait for response to complete
      await this.waitForGPTResponse(page, (msg) => this.log(campaignId, 'info', msg), 5, 2000, 50);

      // Extract response
      const responseText = await this.extractGPTResponse(page);

      if (!responseText) {
        throw new Error('No response received from GPT');
      }

      this.log(campaignId, 'info', `GPT Response (first 200 chars): ${responseText.substring(0, 200)}...`);

      // Parse JSON response with auto-repair
      this.log(campaignId, 'info', '🔧 Parsing and repairing JSON response...');
      
      let result;
      try {
        const parsed = extractAndRepairJSON(
          responseText, 
          `[${campaignId}] `
        );
        
        // Normalize the response structure for new prompt format
        result = normalizeJobFilterResponse(parsed);
        
        this.log(campaignId, 'success', `✅ JSON parsed successfully`);
        this.log(campaignId, 'info', `   Open Source Viable: ${result.open_source_viable}`);
        this.log(campaignId, 'info', `   Niche: ${result.niche}`);
        this.log(campaignId, 'info', `   Platform: ${result.platform}`);
        this.log(campaignId, 'info', `   Platform Domain: ${result['platform domain'] || 'None'}`);
        this.log(campaignId, 'info', `   Tool: ${result.tool}`);
        
      } catch (jsonError) {
        this.log(campaignId, 'error', `JSON parsing failed: ${jsonError.message}`);
        this.log(campaignId, 'warning', 'Treating job as non-viable due to parse error');
        
        // Return safe default
        return { 
          viable: false, 
          niche: 'None',
          platform: 'None',
          platformDomain: 'None',
          tool: 'None'
        };
      }

      // Check if job is viable: needs both platform AND tool to be present
      const hasValidPlatform = result.platform && result.platform !== 'None';
      const isViable = hasValidPlatform ;

      return {
        viable: isViable,
        niche: result.niche,
        platform: result.platform,
        platformDomain: result['platform domain'] || 'None',
        tool: result.tool
      };

    } catch (error) {
      this.log(campaignId, 'error', `Failed to filter job: ${error.message}`);
      return { 
        viable: false, 
        niche: 'None',
        platform: 'None',
        platformDomain: 'None',
        tool: 'None'
      };
    } finally {
      if (browser) {
        await browser.close();
      }
    }
  }

  /**
   * Generate product description using appropriate prompt based on niche
   * @param {Object} jobDetails - Detailed job information
   * @param {string} niche - 'Automation' or 'Scraping'
   * @param {string} platform - Platform name from filter
   * @param {string} tool - Tool name from filter
   * @param {string} cookies - GPT account cookies
   * @returns {Promise<Object>} Parsed product description data
   */
  async generateReadmeForJob(jobDetails, niche, platform, tool, cookies, campaignId) {
    this.log(campaignId, 'info', `📝 Generating ${niche} product description for: ${jobDetails.title}`);
    
    const puppeteer = (await import('puppeteer')).default;
    let browser;
    
    try {
      // Choose appropriate prompt
      const promptTemplate = niche === 'Scraping' 
        ? this.prompts.scraperReadme 
        : this.prompts.automationReadme;
      
      // Build job data with metadata for prompt
      const jobDescription = upworkJobService.buildJobDescription(jobDetails);
      
      // Create metadata block
      const metadata = JSON.stringify({
        platform: platform,
        tool: tool
      }, null, 2);
      
      const fullPrompt = `${promptTemplate}\n\n====================================================\n\nUpwork Job Post:\n\nJob Title: ${jobDetails.title}\n\nJob Description: ${jobDescription}\n\nMetaData:\n${metadata}`;
      
      this.log(campaignId, 'info', 'Sending to GPT for product description generation...');
      this.log(campaignId, 'info', `   Platform: ${platform}`);
      this.log(campaignId, 'info', `   Tool: ${tool}`);
      
      // Launch headless browser (same as apifyToGPTProcessor)
      browser = await puppeteer.launch({
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-blink-features=AutomationControlled',
          '--disable-dev-shm-usage',
          '--disable-web-security',
          '--disable-features=IsolateOrigins,site-per-process'
        ],
        ignoreDefaultArgs: ['--enable-automation'],
        defaultViewport: { width: 1920, height: 1080 }
      });

      const page = await browser.newPage();

      // Set realistic user agent
      await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

      // Load cookies with sanitization
      if (cookies && Array.isArray(cookies)) {
        const sanitizedCookies = this.sanitizeCookies(cookies);
        if (sanitizedCookies.length > 0) {
          await page.setCookie(...sanitizedCookies);
        }
      }

      // Navigate to ChatGPT
      await page.goto('https://chatgpt.com/', { 
        waitUntil: 'networkidle2',
        timeout: 60000 
      });

      // Wait for page load
      await new Promise(resolve => setTimeout(resolve, 3000));

      // Check if logged in
      const isLoggedIn = await page.evaluate(() => {
        return !document.URL.includes('/auth/login');
      });

      if (!isLoggedIn) {
        throw new Error('Not logged in to ChatGPT. Please update GPT account cookies.');
      }

      // Wait for textarea
      await page.waitForSelector('textarea, div[contenteditable="true"]', { timeout: 30000 });

      // Send prompt using helper method (same as apifyToGPTProcessor)
      await this.sendPromptToGPT(page, fullPrompt, (msg) => this.log(campaignId, 'info', msg));

      // Wait for response to complete (longer wait for product description generation)
      await this.waitForGPTResponse(page, (msg) => this.log(campaignId, 'info', msg), 8, 3000, 500);

      // Extract response
      const responseText = await this.extractGPTResponse(page);

      if (!responseText) {
        throw new Error('No response received from GPT');
      }

      this.log(campaignId, 'success', 'Product description generated successfully');

      // Parse the response (similar to apifyToGPTProcessor parseGPTResponse)
      return this.parseReadmeResponse(responseText, jobDetails);

    } catch (error) {
      this.log(campaignId, 'error', `Failed to generate product description: ${error.message}`);
      throw error;
    } finally {
      if (browser) {
        await browser.close();
      }
    }
  }

  /**
   * Parse README response from GPT
   */
  parseReadmeResponse(responseText, jobDetails) {
    console.log('🔍 Parsing README response from GPT...');
    
    // Extract fenced code blocks
    const blocks = [];
    const blockRegex = /```(?:pgsql|sql|text|kotlin|yaml|yml|json|markdown|md)?\s*\n([\s\S]*?)\n```/gi;
    let match;
    while ((match = blockRegex.exec(responseText)) !== null) {
      blocks.push(match[1].trim());
    }

    let metadataBlock = null;
    let readme = '';
    let blogContent = null;
    let servicesContent = null;

    if (blocks.length >= 4) {
      console.log(`✅ Found exactly/at least ${blocks.length} fenced blocks. Mapping listing blocks...`);
      metadataBlock = blocks[0];
      readme = blocks[1];
      blogContent = blocks[2];
      servicesContent = blocks[3];
    } else if (blocks.length === 2 || blocks.length === 3) {
      console.log(`✅ Found ${blocks.length} fenced blocks. Mapping product info and description...`);
      metadataBlock = blocks[0];
      readme = blocks[1];
    } else if (blocks.length === 1) {
      console.log('⚠️ Found 1 fenced block. Using as product description...');
      readme = blocks[0];
    } else {
      console.log('⚠️ No fenced blocks found. Extracting metadata with fallback regex patterns...');
    }

    let repoName = '';
    let description = '';
    let topics = [];
    
    if (metadataBlock) {
      console.log('✅ Found metadata block');
      const repoNameMatch = metadataBlock.match(/Repo Name:\s*(.+)/);
      const descMatch = metadataBlock.match(/Description:\s*(.+)/);
      
      // Use comprehensive topic extraction
      topics = this.extractTopicsFromMetadata(metadataBlock);
      
      if (repoNameMatch) {
        repoName = repoNameMatch[1].trim();
        console.log(`  📦 Repo Name: "${repoName}"`);
      }
      
      if (descMatch) {
        description = descMatch[1].trim();
        console.log(`  📝 Description: ${description}`);
      }
      
      if (topics.length > 0) {
        console.log(`  🏷️  Topics extracted (${topics.length}): ${topics.join(', ')}`);
      } else {
        console.log(`  ⚠️  No topics found in metadata block`);
      }
    } else {
      console.log('⚠️  No metadata block found in parsed blocks, checking regex fallback...');
      const fallbackMetadataMatch = responseText.match(/```pgsql\s*\n([\s\S]*?)```/);
      if (fallbackMetadataMatch) {
        const metadata = fallbackMetadataMatch[1];
        const repoNameMatch = metadata.match(/Repo Name:\s*(.+)/);
        const descMatch = metadata.match(/Description:\s*(.+)/);
        topics = this.extractTopicsFromMetadata(metadata);
        if (repoNameMatch) repoName = repoNameMatch[1].trim();
        if (descMatch) description = descMatch[1].trim();
      }
    }
    
    if (!readme) {
      const readmeMatch = responseText.match(/```markdown\s*\n([\s\S]*?)```/);
      readme = readmeMatch ? readmeMatch[1].trim() : '';
    }
    
    console.log(`📄 README extracted (${readme.length} chars)`);
    if (blogContent) console.log(`📰 Blog Post Length: ${blogContent.length} characters`);
    if (servicesContent) console.log(`💼 Services Page Length: ${servicesContent.length} characters`);
    
    // Fallback values
    if (!repoName) {
      repoName = jobDetails.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
      console.log(`⚠️  Using fallback repo name: ${repoName}`);
    }
    
    if (!description) {
      description = jobDetails.title;
      console.log(`⚠️  Using fallback description`);
    }
    
    console.log(`✅ Parse complete - ${topics.length} topics ready`);
    
    return {
      repo_name: repoName,
      description,
      topics,
      readme,
      blogContent,
      blog_content: blogContent,
      servicesContent,
      services_content: servicesContent
    };
  }

  /**
   * Get GPT account cookies
   */
  async getGPTCookies(gptAccountId, campaignId) {
    try {
      const account = await storage.getGPTAccount(gptAccountId);
      if (!account || !account.cookies) {
        throw new Error('GPT account cookies not found');
      }
      
      // Parse cookies if they're a string
      let cookies = account.cookies;
      if (typeof cookies === 'string') {
        try {
          cookies = JSON.parse(cookies);
        } catch (e) {
          throw new Error('Invalid cookies format');
        }
      }
      
      return cookies;
    } catch (error) {
      this.log(campaignId, 'error', `Failed to get GPT cookies: ${error.message}`);
      throw error;
    }
  }

  /**
   * Main campaign loop - REAL-TIME job detection with deduplication
   */
  async startCampaign(id) {
  console.log('\n===== STARTING UPWORK CAMPAIGN (REAL-TIME MODE) =====');
  console.log('Campaign ID:', id);
  
  if (this.running.get(id)) {
    console.log('Campaign already running');
    return;
  }

  this.running.set(id, true);
  this.setStatus(id, 'Running');
  
  // Initialize seen jobs set for this campaign
  if (!this.seenJobIds.has(id)) {
    this.seenJobIds.set(id, new Set());
  }

  const campaign = await storage.getUpworkCampaign(id);

  if (!campaign) {
    console.log('Campaign not found');
    this.running.delete(id);
    return;
  }

  console.log('Campaign found:', campaign.name);
  console.log('Search input:', campaign.upworkSearchInput);

  try {
    this.log(id, 'info', `🚀 Starting REAL-TIME Upwork campaign: ${campaign.name}`);
    this.log(id, 'info', `🔍 Search query: ${campaign.upworkSearchInput}`);
    this.log(id, 'info', `⏱️ Mode: Real-time (fetching jobs posted within 24 hours)`);
    this.log(id, 'info', `🛡️ Duplicate detection: ENABLED`);
    
    // Get GPT cookies
    const cookies = await this.getGPTCookies(campaign.gptAccountId, id);
    
    let processed = 0;
    let viable = 0;
    let nonViable = 0;
    let duplicatesSkipped = 0; // NEW: Track duplicates
    let successfulRepos = [];
    
    const seenJobs = this.seenJobIds.get(id);
    
    // Adaptive scan cooldown - increases when no jobs found, resets on success
    let scanCooldown = 30000; // Start at 30s
    const MIN_COOLDOWN = 30000;  // 30 seconds
    const MAX_COOLDOWN = 120000; // 2 minutes cap
    
    // Infinite loop - continuously polls for NEW jobs
    while (this.running.get(id)) {
      try {
        this.log(id, 'info', '🔍 Scanning for new jobs posted within 24 hours...');
        
        // Fetch recent jobs (limit 10 to catch new posts quickly)
        const jobs = await upworkJobService.fetchJobs(campaign.upworkSearchInput, 10);
        
        if (!jobs || jobs.length === 0) {
          scanCooldown = Math.min(scanCooldown * 2, MAX_COOLDOWN);
          this.log(id, 'info', `No jobs found in this scan. Cooldown: ${scanCooldown / 1000}s (increases if still empty)`);
          await this.delay(scanCooldown, id);
          continue;
        }
        
        console.log(`📦 Fetched ${jobs.length} jobs from Upwork`);
        
        // Filter for NEW jobs (not seen before AND posted within 5 minutes)
        const newJobs = [];
        for (const job of jobs) {
          const jobId = job.id || job.ciphertext;
          
          if (!jobId) {
            continue;
          }
          
          // Skip if already processed
          if (seenJobs.has(jobId)) {
            continue;
          }
          
          // Check if posted within 24 hours (real-time detection)
          if (!this.isJobPostedWithinMinutes(job.createdDateTime, 1440)) {
            continue;
          }
          
          // Mark as seen immediately to prevent duplicates
          seenJobs.add(jobId);
          newJobs.push(job);
          this.log(id, 'success', `🆕 New job: "${job.title.substring(0, 50)}..."`);
        }
        
        if (newJobs.length === 0) {
          scanCooldown = Math.min(scanCooldown * 2, MAX_COOLDOWN);
          this.log(id, 'info', `No new jobs posted within 24 hours. Cooldown: ${scanCooldown / 1000}s`);
          await this.delay(scanCooldown, id);
          continue;
        }
        
        // Jobs found - reset cooldown to minimum
        scanCooldown = MIN_COOLDOWN;
        this.log(id, 'success', `✅ Found ${newJobs.length} NEW jobs to process!`);
        
        // Process each NEW job
        for (const job of newJobs) {
          // Check if campaign was stopped
          if (!this.running.get(id)) {
            this.log(id, 'info', 'Campaign stopped by user');
            break;
          }
          
          try {
            processed++;
            this.updateProgress(id, processed, processed, viable, nonViable);
            
            this.log(id, 'info', `\n📋 Processing job ${processed}: ${job.title}`);
            
            // Use simple job data (no full details fetch needed)
            this.log(id, 'info', '🤖 Filtering job with GPT (using simple data)...');
            const filterResult = await this.filterJobWithGPT(job, cookies, id);
            
            if (!filterResult.viable) {
              nonViable++;
              this.updateProgress(id, processed, processed, viable, nonViable);
              this.log(id, 'warning', `❌ Job rejected: Missing platform or tool`);
              this.log(id, 'warning', `   Platform: ${filterResult.platform}`);
              this.log(id, 'warning', `   Tool: ${filterResult.tool}`);
              continue;
            }
            
            // ====== NEW: DUPLICATE DETECTION CHECK ======
            this.log(id, 'info', '🔍 Checking for duplicate jobs in database...');
            
            const isDuplicate = await storage.checkJobDuplicate(
              job.title,
              job.description,
              0.85 // 85% similarity threshold
            );
            
            if (isDuplicate) {
              duplicatesSkipped++;
              nonViable++; // Count as non-viable for stats
              this.updateProgress(id, processed, processed, viable, nonViable);
              
              this.log(id, 'warning', `⚠️ DUPLICATE DETECTED - Skipping job`);
              this.log(id, 'warning', `   Original job: "${isDuplicate.title}"`);
              this.log(id, 'warning', `   Processed on: ${new Date(isDuplicate.createdAt).toLocaleString()}`);
              this.log(id, 'warning', `   Campaign: ${isDuplicate.campaignId}`);
              if (isDuplicate.repoUrl) {
                this.log(id, 'warning', `   Saved URL: ${isDuplicate.repoUrl}`);
              }
              this.log(id, 'info', `   Total duplicates skipped so far: ${duplicatesSkipped}`);
              
              continue; // Skip to next job
            }
            
            this.log(id, 'success', `✅ No duplicate found - proceeding with job`);
            // ====== END DUPLICATE CHECK ======
            
            viable++;
            this.updateProgress(id, processed, processed, viable, nonViable);
            this.log(id, 'success', `✅ Job accepted!`);
            this.log(id, 'success', `   Niche: ${filterResult.niche}`);
            this.log(id, 'success', `   Platform: ${filterResult.platform}`);
            this.log(id, 'success', `   Platform Domain: ${filterResult.platformDomain}`);
            this.log(id, 'success', `   Tool: ${filterResult.tool}`);
            
            this.log(id, 'info', `🚀 Running complete workflow (local)`);
            this.log(id, 'info', '   This includes: product description generation');
            
            // Prepare scraped data with niche information AND metadata
            const scrapedData = {
              title: job.title,
              description: upworkJobService.buildJobDescription(job),
              niche: filterResult.niche,
              platform: filterResult.platform,
              platformDomain: filterResult.platformDomain,
              tool: filterResult.tool,
              source: 'upwork'
            };
            
            // Save selected viable job to the database
            let jobId = null;
            try {
              const savedJob = await storage.saveSelectedJob({
                campaignId: id,
                jobTitle: job.title,
                jobDescription: job.description || upworkJobService.buildJobDescription(job),
                budget: job.budget || job.amount || 'N/A',
                viability: 'Yes',
                niche: filterResult.niche,
                platform: filterResult.platform,
                tool: filterResult.tool
              });
              jobId = savedJob.id;
              this.log(id, 'success', `💾 Viable job saved to jobs_selected table with ID: ${jobId}`);
              
              // Emit event for notification system
              this.emit('job-viable', savedJob);
            } catch (dbErr) {
              this.log(id, 'error', `⚠️ Failed to save job to jobs_selected: ${dbErr.message}`);
            }

            // Run complete workflow
            const workflowResult = await completeWorkflow({
              scrapedData,
              cookies,
              logFn: (msg) => this.log(id, 'info', msg),
              vaPlatform: 'bitbash',
              campaignId: id  // Pass campaign ID for export data storage
            });
            
            this.log(id, 'success', `✅ Successfully generated product description from ChatGPT`);
            
            // Save generated description of job to product table
            if (workflowResult.readme && jobId) {
              const generatedDescriptionOfJob = workflowResult.readme;
              try {
                await storage.saveProduct(jobId, generatedDescriptionOfJob);
                this.log(id, 'success', '💾 Product description saved successfully in product table');
              } catch (dbErr) {
                this.log(id, 'error', `⚠️ Failed to save product description to product table: ${dbErr.message}`);
              }

              // ====== SAVE BLOG POST (CONSOLIDATED PROMPT) ======
              if (workflowResult.blogContent) {
                try {
                  await storage.saveBlog(jobId, workflowResult.blogContent);
                  this.log(id, 'success', '💾 Blog post saved successfully in blog table');
                } catch (blogErr) {
                  this.log(id, 'error', `⚠️ Failed to save blog post: ${blogErr.message}`);
                }
              } else {
                this.log(id, 'warning', '⚠️ No blog post content returned in listing generation');
              }

              // ====== SAVE SERVICES PAGE (CONSOLIDATED PROMPT) ======
              if (workflowResult.servicesContent) {
                try {
                  await storage.saveServices(jobId, workflowResult.servicesContent);
                  this.log(id, 'success', '💾 Services page saved successfully in services table');
                } catch (serviceErr) {
                  this.log(id, 'error', `⚠️ Failed to save services page: ${serviceErr.message}`);
                }
              } else {
                this.log(id, 'warning', '⚠️ No services page content returned in listing generation');
              }
            }
            
            // Add 6-second delay after GitHub operations
            this.log(id, 'info', '⏳ Waiting 6 seconds before next operation...');
            await this.delay(6000, id);
            
            // ====== NEW: STORE PROCESSED JOB TO PREVENT FUTURE DUPLICATES ======
            try {
              await storage.storeProcessedJob({
                id: job.id || job.ciphertext,
                title: job.title,
                description: job.description,
                campaignId: id,
                niche: filterResult.niche,
                platform: filterResult.platform,
                tool: filterResult.tool,
                upworkJobUrl: job.url || `https://www.upwork.com/jobs/${job.id || job.ciphertext}`
              });
              
              this.log(id, 'success', `💾 Job stored in database to prevent future duplicates`);
            } catch (storeError) {
              // Don't fail the whole process if storage fails
              this.log(id, 'warning', `⚠️ Failed to store job in duplicate database: ${storeError.message}`);
            }
            // ====== END STORE PROCESSED JOB ======
            
            // Record result
            successfulRepos.push({
              jobId: job.id,
              jobTitle: job.title,
              niche: filterResult.niche,
              platform: filterResult.platform,
              tool: filterResult.tool,
              repoName: workflowResult.repoData?.repo_name || 'unknown',
              filesGenerated: workflowResult.filesGenerated || 0,
              codeGenerated: workflowResult.codeGenerated || false,
              timestamp: new Date().toISOString()
            });
            
            // Save results
            await storage.updateUpworkCampaign(id, {
              results: successfulRepos
            });
            
          } catch (error) {
            this.log(id, 'error', `Failed to process job: ${error.message}`);
            // Continue with next job
          }
        }
        
        // After processing batch, wait before next poll
        this.log(id, 'info', `✅ Batch processed. Waiting ${scanCooldown / 1000}s before next scan...`);
        if (duplicatesSkipped > 0) {
          this.log(id, 'info', `   📊 Total duplicates skipped: ${duplicatesSkipped}`);
        }
        await this.delay(scanCooldown, id);
        
      } catch (error) {
        if (!this.running.has(id)) {
          break;
        }
        this.log(id, 'error', `Error in campaign loop: ${error.message}`);
        this.log(id, 'info', 'Retrying in 30 seconds...');
        await this.delay(30000, id);
      }
    }
    
    if (!this.running.has(id)) {
      console.log('Campaign ended because it was stopped by user');
      return;
    }
    
    this.log(id, 'success', `Campaign completed - Total duplicates prevented: ${duplicatesSkipped}`);
    this.setStatus(id, 'Completed');
    
  } catch (error) {
    if (!this.running.has(id)) {
      console.log('Campaign error caught after stop, ignoring:', error.message);
      return;
    }
    this.log(id, 'error', `Campaign failed: ${error.message}`);
    this.setStatus(id, 'Failed');
  } finally {
    this.running.delete(id);
    // Clear seen jobs for this campaign
    this.seenJobIds.delete(id);
  }
}

  async stopCampaign(id) {
    console.log(`Stopping Upwork campaign: ${id}`);
    
    if (!this.running.get(id)) {
      console.log('Campaign is not running');
      this.setStatus(id, 'Stopped');
      return;
    }
    
    this.log(id, 'info', 'Stopping campaign...');
    this.running.delete(id);
    
    // Clear seen jobs for this campaign to allow fresh start
    if (this.seenJobIds.has(id)) {
      this.seenJobIds.delete(id);
      console.log('Cleared seen jobs cache for campaign');
    }
    
    this.setStatus(id, 'Stopped');
    console.log('Campaign stopped');
  }



  /**
   * Extract job ID from Upwork job URL
   * @param {string} url - Upwork job URL
   * @returns {string|null} Job ID or null if invalid
   */
  extractJobIdFromUrl(url) {
    try {
      // Handle different Upwork URL formats:
      // 1. https://www.upwork.com/jobs/~01234567890abcdef
      // 2. https://www.upwork.com/ab/proposals/job/~01234567890abcdef
      // 3. Job ID might be in URL params or path
      
      const urlObj = new URL(url);
      const pathname = urlObj.pathname || '';

      // 1) Prefer explicit ~id patterns anywhere in the pathname (returns without the ~)
      let match = pathname.match(/~([a-zA-Z0-9]+)/);
      if (match && match[1]) return match[1];

      // 2) Handle slug_~id patterns (e.g. "...slug_~0219918.../")
      match = pathname.match(/_~([a-zA-Z0-9]+)/);
      if (match && match[1]) return match[1];

      // 3) Check common query params that might contain an id
      const params = urlObj.searchParams;
      if (params.has('id')) return params.get('id');
      if (params.has('jobId')) return params.get('jobId');

      // 4) Fallback: inspect last path segment and try to extract trailing alphanumeric id
      const parts = pathname.split('/').filter(p => p.length > 0);
      if (parts.length > 0) {
        const lastPart = parts[parts.length - 1];
        // If last part contains a ~ anywhere, return the alphanumeric after it
        match = lastPart.match(/~?([a-zA-Z0-9]+)$/);
        if (match && match[1]) return match[1];
      }

      return null;
    } catch (error) {
      console.error('Failed to extract job ID from URL:', error);
      return null;
    }
  }

  /**
   * Start a scrape-jobs campaign - processes specific job URLs
   * @param {string} id - Campaign ID
   */
  parseManualJobEntry(jobText) {
  const lines = jobText.split('\n').map(l => l.trim()).filter(l => l);
  
  const job = {
    title: '',
    description: '',
    skills: '',
    budget: '',
    duration: '',
    fullText: jobText
  };
  
  for (const line of lines) {
    const lower = line.toLowerCase();
    
    if (lower.startsWith('job title:') || lower.startsWith('title:')) {
      job.title = line.split(':').slice(1).join(':').trim();
    } else if (lower.startsWith('description:')) {
      job.description = line.split(':').slice(1).join(':').trim();
    } else if (lower.startsWith('skills:') || lower.startsWith('required skills:')) {
      job.skills = line.split(':').slice(1).join(':').trim();
    } else if (lower.startsWith('budget:')) {
      job.budget = line.split(':').slice(1).join(':').trim();
    } else if (lower.startsWith('duration:')) {
      job.duration = line.split(':').slice(1).join(':').trim();
    } else if (!job.description && job.title) {
      // If we have a title but no description yet, treat remaining lines as description
      job.description += (job.description ? ' ' : '') + line;
    }
  }
  
  // Fallback: if no structured data found, use first line as title and rest as description
  if (!job.title && lines.length > 0) {
    job.title = lines[0];
    job.description = lines.slice(1).join(' ');
  }
  
  return job;
}

/**
 * Build job description for GPT from manual entry
 * @param {Object} jobEntry - Parsed job object
 * @returns {string} Formatted job description
 */
buildManualJobDescription(jobEntry) {
  const sections = [];
  
  if (jobEntry.title) {
    sections.push(`Job Title: ${jobEntry.title}`);
  }
  
  if (jobEntry.description) {
    sections.push(`\nJob Description:\n${jobEntry.description}`);
  }
  
  if (jobEntry.skills) {
    sections.push(`\nRequired Skills: ${jobEntry.skills}`);
  }
  
  if (jobEntry.budget) {
    sections.push(`\nBudget: ${jobEntry.budget}`);
  }
  
  if (jobEntry.duration) {
    sections.push(`\nDuration: ${jobEntry.duration}`);
  }
  
  return sections.join('\n');
}

/**
 * Start a scrape-jobs campaign with manual job entries
 * @param {string} id - Campaign ID
 */
async startScrapeJobsCampaign(id) {
  console.log('\n===== STARTING MANUAL JOBS CAMPAIGN =====');
  console.log('Campaign ID:', id);
  
  if (this.running.get(id)) {
    console.log('Campaign already running');
    return;
  }

  this.running.set(id, true);
  this.setStatus(id, 'Running');

  const campaign = await storage.getScrapeJobsCampaign(id);

  if (!campaign) {
    console.log('Campaign not found');
    this.running.delete(id);
    return;
  }

  console.log('Campaign found:', campaign.name);
  console.log('Manual jobs to process:', campaign.scrapeJobUrls.length);
  console.log('Selected niche:', campaign.scrapeJobNiche);

  try {
    this.log(id, 'info', `🚀 Starting Manual Jobs campaign: ${campaign.name}`);
    this.log(id, 'info', `📋 Total jobs to process: ${campaign.scrapeJobUrls.length}`);
    this.log(id, 'info', `🎯 Niche: ${campaign.scrapeJobNiche}`);
    this.log(id, 'info', `🛡️ Duplicate detection: ENABLED`);
    
    // Get GPT cookies
    const cookies = await this.getGPTCookies(campaign.gptAccountId, id);
    
    let processed = 0;
    let successfulRepos = 0;
    let duplicates = 0;
    let errors = 0;
    let results = [];
    
    // Process each manual job entry
    for (let i = 0; i < campaign.scrapeJobUrls.length; i++) {
      // Check if campaign was stopped
      if (!this.running.get(id)) {
        this.log(id, 'info', 'Campaign stopped by user');
        break;
      }

      const jobText = campaign.scrapeJobUrls[i];
      
      try {
        processed++;
        const progress = {
          processed,
          total: campaign.scrapeJobUrls.length,
          successfulRepos,
          duplicates,
          errors
        };
        await storage.updateScrapeJobsCampaign(id, { progress });
        this.emit('progress', { campaignId: id, ...progress });
        
        this.log(id, 'info', `\n📋 Processing job ${processed}/${campaign.scrapeJobUrls.length}`);
        
        // Parse manual job entry
        this.log(id, 'info', '📝 Parsing manual job entry...');
        const jobEntry = this.parseManualJobEntry(jobText);
        
        if (!jobEntry.title) {
          this.log(id, 'error', `❌ Could not parse job entry (no title found)`);
          errors++;
          
          // Update progress for parse error
          const parseErrorProgress = {
            processed,
            total: campaign.scrapeJobUrls.length,
            successfulRepos,
            duplicates,
            errors
          };
          await storage.updateScrapeJobsCampaign(id, { progress: parseErrorProgress });
          this.emit('progress', { campaignId: id, ...parseErrorProgress });
          
          continue;
        }
        
        this.log(id, 'success', `✅ Job parsed: ${jobEntry.title}`);
        
        // Check for duplicates
        this.log(id, 'info', '🔍 Checking for duplicate jobs in database...');
        
        const isDuplicate = await storage.checkJobDuplicate(
          jobEntry.title,
          jobEntry.description,
          0.85
        );
        
        if (isDuplicate) {
          duplicates++;
          const newProgress = {
            processed,
            total: campaign.scrapeJobUrls.length,
            successfulRepos,
            duplicates,
            errors
          };
          await storage.updateScrapeJobsCampaign(id, { progress: newProgress });
          this.emit('progress', { campaignId: id, ...newProgress });
          
          this.log(id, 'warning', `⚠️ DUPLICATE DETECTED - Skipping job`);
          this.log(id, 'warning', `   Original job: "${isDuplicate.title}"`);
          this.log(id, 'warning', `   Processed on: ${new Date(isDuplicate.createdAt).toLocaleString()}`);
          if (isDuplicate.repoUrl) {
            this.log(id, 'warning', `   Saved URL: ${isDuplicate.repoUrl}`);
          }
          this.log(id, 'info', `   Total duplicates skipped: ${duplicates}`);
          
          // Wait before next job
          if (i < campaign.scrapeJobUrls.length - 1) {
            this.log(id, 'info', `⏸️ Waiting ${Math.round(campaign.delayBetweenRepos / 1000)}s before next job...`);
            await this.delay(campaign.delayBetweenRepos);
          }
          continue;
        }
        
        this.log(id, 'success', `✅ No duplicate found - proceeding with job`);
        
        // Use user-selected niche (no GPT filtering needed)
        const niche = campaign.scrapeJobNiche;
        this.log(id, 'info', `🎯 Using selected niche: ${niche}`);
        
        this.log(id, 'info', `🚀 Running complete workflow (local)`);
        
        // Prepare scraped data from manual entry
        const scrapedData = {
          title: jobEntry.title,
          description: this.buildManualJobDescription(jobEntry),
          niche: niche,
          platform: 'None', // Manual entries don't have extracted platform/tool
          tool: 'None',
          source: 'upwork'
        };
        
        // Save selected viable job to the database
        let jobId = null;
        try {
          const savedJob = await storage.saveSelectedJob({
            campaignId: id,
            jobTitle: jobEntry.title,
            jobDescription: jobEntry.description || this.buildManualJobDescription(jobEntry),
            budget: jobEntry.budget || 'N/A',
            viability: 'Yes',
            niche: niche,
            platform: 'None',
            tool: 'None'
          });
          jobId = savedJob.id;
          this.log(id, 'success', `💾 Viable job saved to jobs_selected table with ID: ${jobId}`);
          
          // Emit event for notification system
          this.emit('job-viable', savedJob);
        } catch (dbErr) {
          this.log(id, 'error', `⚠️ Failed to save job to jobs_selected: ${dbErr.message}`);
        }

        // Run complete workflow (same as live upwork campaign)
        const workflowResult = await completeWorkflow({
          scrapedData,
          cookies,
          logFn: (msg) => this.log(id, 'info', msg),
          vaPlatform: 'bitbash',
          campaignId: id  // Pass campaign ID for export data storage
        });
        
        this.log(id, 'success', `✅ Successfully generated product description from ChatGPT`);
        
        // Save generated description of job to product table
        if (workflowResult.readme && jobId) {
          const generatedDescriptionOfJob = workflowResult.readme;
          try {
            await storage.saveProduct(jobId, generatedDescriptionOfJob);
            this.log(id, 'success', '💾 Product description saved successfully in product table');
          } catch (dbErr) {
            this.log(id, 'error', `⚠️ Failed to save product description to product table: ${dbErr.message}`);
          }

          // ====== SAVE BLOG POST (CONSOLIDATED PROMPT) ======
          if (workflowResult.blogContent) {
            try {
              await storage.saveBlog(jobId, workflowResult.blogContent);
              this.log(id, 'success', '💾 Blog post saved successfully in blog table');
            } catch (blogErr) {
              this.log(id, 'error', `⚠️ Failed to save blog post: ${blogErr.message}`);
            }
          } else {
            this.log(id, 'warning', '⚠️ No blog post content returned in listing generation');
          }

          // ====== SAVE SERVICES PAGE (CONSOLIDATED PROMPT) ======
          if (workflowResult.servicesContent) {
            try {
              await storage.saveServices(jobId, workflowResult.servicesContent);
              this.log(id, 'success', '💾 Services page saved successfully in services table');
            } catch (serviceErr) {
              this.log(id, 'error', `⚠️ Failed to save services page: ${serviceErr.message}`);
            }
          } else {
            this.log(id, 'warning', '⚠️ No services page content returned in listing generation');
          }
        }
        
        successfulRepos++;
        
        // Store processed job to prevent duplicates
        try {
          await storage.storeProcessedJob({
            id: `manual_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            title: jobEntry.title,
            description: jobEntry.description,
            campaignId: id,
            niche: niche,
            platform: 'None',
            tool: 'None',
            upworkJobUrl: 'manual-entry'
          });
          
          this.log(id, 'success', `💾 Job stored in database to prevent future duplicates`);
        } catch (storeError) {
          this.log(id, 'warning', `⚠️ Failed to store job in duplicate database: ${storeError.message}`);
        }
        
        // Record result
        results.push({
          jobTitle: jobEntry.title,
          niche: niche,
          repoName: workflowResult.repoData?.repo_name || 'unknown',
          repoDescription: workflowResult.repoData?.description || '',
          filesGenerated: workflowResult.filesGenerated || 0,
          codeGenerated: workflowResult.codeGenerated || false,
          timestamp: new Date().toISOString(),
          status: 'success'
        });
        
        // Update progress with successful repo count
        const updatedProgress = {
          processed,
          total: campaign.scrapeJobUrls.length,
          successfulRepos,
          duplicates,
          errors
        };
        
        // Save results and updated progress
        await storage.updateScrapeJobsCampaign(id, {
          results: results,
          progress: updatedProgress
        });
        this.emit('progress', { campaignId: id, ...updatedProgress });
        
        this.log(id, 'success', `📊 Progress: ${successfulRepos} products / ${duplicates} duplicates / ${errors} errors`);
        
      } catch (error) {
        this.log(id, 'error', `❌ Failed to process job: ${error.message}`);
        errors++;
        
        // Record failed result
        results.push({
          jobText: jobText.substring(0, 100) + '...',
          status: 'failed',
          error: error.message,
          timestamp: new Date().toISOString()
        });
        
        // Update progress with error count
        const errorProgress = {
          processed,
          total: campaign.scrapeJobUrls.length,
          successfulRepos,
          duplicates,
          errors
        };
        
        await storage.updateScrapeJobsCampaign(id, {
          results: results,
          progress: errorProgress
        });
        this.emit('progress', { campaignId: id, ...errorProgress });
      }
      
      // Wait before next job (unless it's the last one)
      if (i < campaign.scrapeJobUrls.length - 1 && this.running.get(id)) {
        this.log(id, 'info', `⏸️ Waiting ${Math.round(campaign.delayBetweenRepos / 1000)}s before next job...`);
        await this.delay(campaign.delayBetweenRepos, id);
      }
    }
    
    if (!this.running.has(id)) {
      console.log('Scrape campaign ended because it was stopped by user');
      return;
    }
    
    this.log(id, 'success', `\n✅ Campaign completed!`);
    this.log(id, 'success', `   📊 Final stats:`);
    this.log(id, 'success', `   - Total processed: ${processed}`);
    this.log(id, 'success', `   - Products created: ${successfulRepos}`);
    this.log(id, 'success', `   - Duplicates skipped: ${duplicates}`);
    this.log(id, 'success', `   - Errors: ${errors}`);
    
    this.setStatus(id, 'Completed');
    
  } catch (error) {
    if (!this.running.has(id)) {
      console.log('Scrape campaign error caught after stop, ignoring:', error.message);
      return;
    }
    this.log(id, 'error', `Campaign failed: ${error.message}`);
    this.setStatus(id, 'Failed');
  } finally {
    this.running.delete(id);
  }
}


  async delay(ms, campaignId = null) {
    if (!campaignId) {
      return new Promise(resolve => setTimeout(resolve, ms));
    }
    const checkInterval = 1000;
    let elapsed = 0;
    while (elapsed < ms && this.running.get(campaignId)) {
      await new Promise(resolve => setTimeout(resolve, checkInterval));
      elapsed += checkInterval;
    }
  }

  getCampaignLogs(id) {
    console.log(`Getting logs for Upwork campaign: ${id}`);
    return storage.getLogs(id);
  }
}

export const upworkCampaignManager = new UpworkCampaignManager();