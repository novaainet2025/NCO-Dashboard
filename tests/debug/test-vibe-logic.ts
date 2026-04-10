import { extractAllFencedCodeBlocks, parseSearchReplaceBlocks, applySearchReplaceBlocks } from './src/lib/vibe/search-replace-parser';

const mockResponse = `
I will create the landing page.

FILE: src/index.html
\`\`\`html
<html><body><h1>Welcome</h1></body></html>
\`\`\`

FILE: src/styles.css
\`\`\`css
body { color: blue; }
\`\`\`

FILE: src/App.tsx
\`\`\`tsx
<<<< SEARCH
function Old() {}
==== REPLACE
function New() {}
>>>>
\`\`\`
`;

console.log("--- Testing extractAllFencedCodeBlocks ---");
const blocks = extractAllFencedCodeBlocks(mockResponse);
console.log("Found blocks:", blocks.length);
blocks.forEach((b, i) => {
    console.log(`Block ${i+1}: path=${b.filePath}, lang=${b.language}, codeLen=${b.code.length}`);
});

if (blocks.length === 3 && blocks[0].filePath === 'src/index.html' && blocks[1].filePath === 'src/styles.css') {
    console.log("✅ Multi-file extraction SUCCESS");
} else {
    console.error("❌ Multi-file extraction FAILED");
    process.exit(1);
}

console.log("\n--- Testing SEARCH/REPLACE parsing ---");
const srBlock = blocks[2];
const srResult = parseSearchReplaceBlocks(srBlock.code);
if (srResult.success && srResult.blocks.length === 1) {
    console.log("✅ SEARCH/REPLACE parsing SUCCESS");
} else {
    console.error("❌ SEARCH/REPLACE parsing FAILED");
    process.exit(1);
}

console.log("\n--- Testing Application logic ---");
const originalCode = "function Old() {}";
const applyResult = applySearchReplaceBlocks(originalCode, srResult.blocks);
if (applyResult.success && applyResult.newContent === "function New() {}") {
    console.log("✅ Code application SUCCESS");
} else {
    console.error("❌ Code application FAILED");
    process.exit(1);
}

console.log("\n🚀 ALL LOGIC VERIFIED SUCCESSFULLY");
