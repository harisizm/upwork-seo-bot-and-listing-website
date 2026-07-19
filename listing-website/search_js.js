import fs from 'fs';

const content = fs.readFileSync('c:\\Users\\haris\\Desktop\\One-Week-work-with-CEO-main\\src\\services\\apifyToGPTProcessor.js', 'utf-8');
const lines = content.split('\n');

lines.forEach((line, idx) => {
  if (line.includes('replace') || line.includes('blog') || line.includes('service')) {
    console.log(`Line ${idx + 1}: ${line.trim()}`);
  }
});
