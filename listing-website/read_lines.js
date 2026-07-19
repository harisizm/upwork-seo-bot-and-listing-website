import fs from 'fs';

const content = fs.readFileSync('c:\\Users\\haris\\Desktop\\One-Week-work-with-CEO-main\\src\\services\\apifyToGPTProcessor.js', 'utf-8');
const lines = content.split('\n');

for (let i = 1420; i < 1450; i++) {
  console.log(`${i}: ${lines[i - 1]}`);
}
