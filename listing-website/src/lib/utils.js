// Helper to restore missing newlines dynamically in LLM-generated markdown strings
export function restoreNewlines(content) {
  if (!content) return '';
  let cleaned = content;

  // 1. Split lowercase-to-uppercase transitions (excluding technical terms like WordPress)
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

  // 2. Split bullet points: [word/punct]-[space][Capital]
  cleaned = cleaned.replace(/([a-zA-Z0-9.?!:])-\s+([A-Z])/g, '$1\n- $2');

  // 3. Split blockquotes: [word/punct]>[space]
  cleaned = cleaned.replace(/([a-zA-Z0-9.?!:])\s*>\s+/g, '$1\n\n> ');

  // 4. Split tables: [word/punct]|[space]
  cleaned = cleaned.replace(/([a-zA-Z0-9.?!:])\s*\|/g, '$1\n\n|');

  // 5. Split table row boundaries: ||
  cleaned = cleaned.replace(/\|\s*\|/g, '|\n|');

  // 6. Split headings: [word/punct]##
  cleaned = cleaned.replace(/([a-zA-Z0-9.?!:])\s*(#+\s+)/g, '$1\n\n$2');

  // 7. Split horizontal rules: [word/punct]---
  cleaned = cleaned.replace(/([a-zA-Z0-9.?!:])\s*(---+)/g, '$1\n\n$2');
  cleaned = cleaned.replace(/(---+)\s*(#+\s+)/g, '$1\n\n$2');

  // 8. Split FAQ boundaries: .Q1: or .Q2: or similar
  cleaned = cleaned.replace(/([.?!])\s*(Q[0-9]+:)/g, '$1\n\n$2');

  // 9. Reconstruct Directory Trees
  // Insert newlines between tree items where they are currently run-on
  cleaned = cleaned.replace(/([^├──└──│\n\s])\s+(├──|└──|│)/g, '$1\n$2');

  // Wrap Directory Tree in ```text ... ``` markdown block
  cleaned = cleaned.replace(/(Directory Structure(?: Tree)?\s*)\n?([^\n]*\/)\n((?:(?:├──|└──|│|  │|   │|\s+│|\s+├──|\s+└──)[^\n]*\n?)+)/g, (match, title, rootDir, treeBody) => {
    if (treeBody.includes('```')) {
      return match;
    }
    return `${title}\n\n\`\`\`text\n${rootDir}\n${treeBody.trim()}\n\`\`\`\n\n`;
  });

  // 10. Use Cases reconstruction
  // Prepend list bullet to Use Cases items
  cleaned = cleaned.replace(/(Use Cases)\s*(\*\*\[[^\]]+\]\*\*)/gi, '$1\n\n- $2');
  cleaned = cleaned.replace(/(Use Cases)\s*([A-Z][a-zA-Z\s]{2,20}\s+use it to)/gi, '$1\n\n- $2');
  
  // Convert subsequent items
  cleaned = cleaned.replace(/([.?!])\s+(\*\*\[[^\]]+\]\*\*)/g, '$1\n- $2');
  cleaned = cleaned.replace(/([.?!])\s+([A-Z][a-zA-Z\s]{2,20}\s+use it to)/g, '$1\n- $2');

  // 11. FAQs reconstruction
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

// Helper to remove Bitbash branding, logos, badges, review tables, and callouts
export function stripBranding(content) {
  if (!content) return '';
  let cleaned = content;
  
  // Remove HTML entities like &nbsp;
  cleaned = cleaned.replace(/&nbsp;/gi, ' ');

  // 1. Remove centered paragraph elements containing Bitbash logos/badges/callouts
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

  // 2. Remove tables containing reviewer grids (Nathan, Eliza, Syed reviews)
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

  // Remove any loose markdown branding text
  cleaned = cleaned.replace(/Created by Bitbash, built to showcase our approach to Scraping and Automation! If you are looking for/gi, '');
  cleaned = cleaned.replace(/Created by Bitbash, built to showcase our approach to Scraping/gi, '');

  return cleaned.trim();
}

// Clean and extract a snippet of text for card descriptions
export function getSnippet(content, maxLength = 140) {
  if (!content) return '';
  
  // 1. Strip branding
  let cleaned = stripBranding(content);
  
  // 2. Restore newlines so that heading strip is line-bound (doesn't wipe the entire string)
  cleaned = restoreNewlines(cleaned);
  
  // 3. Strip HTML and markdown formatting
  const plainText = cleaned
    .replace(/<[^>]*>/g, '')                  // Strip raw HTML tags (e.g. </p>, <table>, etc.)
    .replace(/^\s*#+\s+.*$/gm, '')            // Remove heading lines
    .replace(/[#*`_\->]/g, '')                 // Remove markdown syntax chars including >
    .replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1') // Extract link text
    .replace(/\s+/g, ' ')                     // Normalize spacing
    .trim();
    
  return plainText.length > maxLength ? plainText.substring(0, maxLength) + '...' : plainText;
}
