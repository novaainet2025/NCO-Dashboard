// Mock parser logic to verify algorithms
function extractAllFencedCodeBlocks(input) {
  const results = [];
  const lines = input.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line.startsWith('```')) continue;
    const fileHint = i > 0 ? lines[i-1].match(/^(file|path)\s*:\s*(.+)$/i)?.[2]?.trim() : undefined;
    const codeLines = [];
    let j = i + 1;
    for (; j < lines.length; j++) {
      if (lines[j].trim().startsWith('```')) break;
      codeLines.push(lines[j]);
    }
    if (j < lines.length) {
      results.push({ code: codeLines.join('\n').trimEnd(), filePath: fileHint });
      i = j;
    }
  }
  return results;
}

function parseSearchReplaceBlocks(input) {
  const blocks = [];
  let inSearch = false, inReplace = false;
  let sLines = [], rLines = [];
  input.split('\n').forEach(line => {
    if (line.startsWith('<<<< SEARCH')) inSearch = true;
    else if (line.startsWith('==== REPLACE')) { inSearch = false; inReplace = true; }
    else if (line.startsWith('>>>>')) { blocks.push({ s: sLines.join('\n'), r: rLines.join('\n') }); inReplace = false; sLines=[]; rLines=[]; }
    else if (inSearch) sLines.push(line);
    else if (inReplace) rLines.push(line);
  });
  return blocks;
}

// Test cases
const mock = `
FILE: index.html
\`\`\`html
<h1>Hi</h1>
\`\`\`
FILE: style.css
\`\`\`css
body { color: red; }
\`\`\`
`;

console.log("--- Multi-file Extraction Test ---");
const blocks = extractAllFencedCodeBlocks(mock);
if (blocks.length === 2 && blocks[0].filePath === 'index.html' && blocks[1].filePath === 'style.css') {
    console.log("✅ Multi-file extraction: SUCCESS");
} else {
    console.error("❌ Multi-file extraction: FAILED", blocks);
}

const srMock = \`<<<< SEARCH
old
==== REPLACE
new
>>>>\`;
console.log("--- SEARCH/REPLACE Parsing Test ---");
const srBlocks = parseSearchReplaceBlocks(srMock);
if (srBlocks.length === 1 && srBlocks[0].s === 'old' && srBlocks[0].r === 'new') {
    console.log("✅ SEARCH/REPLACE parsing: SUCCESS");
} else {
    console.error("❌ SEARCH/REPLACE parsing: FAILED", srBlocks);
}
