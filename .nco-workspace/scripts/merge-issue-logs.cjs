// Merge duplicate issue log files into single centralized file
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const issueLog1Path = path.join(ROOT, '.nco-workspace', 'issue-log.json');
const issueLog2Path = path.join(ROOT, '.nco-workspace', 'data', 'issue-log.json');

let issues1 = [];
let issues2 = [];

// Load first file (security issues)
if (fs.existsSync(issueLog1Path)) {
  const data = JSON.parse(fs.readFileSync(issueLog1Path, 'utf-8'));
  issues1 = data.issues || [];
  console.log('Loaded', issues1.length, 'issues from', issueLog1Path);
}

// Load second file (general issues)
if (fs.existsSync(issueLog2Path)) {
  const data = JSON.parse(fs.readFileSync(issueLog2Path, 'utf-8'));
  issues2 = data.issues || [];
  console.log('Loaded', issues2.length, 'issues from', issueLog2Path);
}

// Merge issues (deduplicate by id)
const idSet = new Set();
const mergedIssues = [];

for (const issue of [...issues1, ...issues2]) {
  if (!idSet.has(issue.id)) {
    idSet.add(issue.id);
    mergedIssues.push(issue);
  }
}

// Sort by timestamp (newest first)
mergedIssues.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

console.log('Total merged issues:', mergedIssues.length);

// Calculate stats
const stats = {
  total: mergedIssues.length,
  resolved: mergedIssues.filter(i => i.status === 'Resolved' || i.status === 'resolved').length,
  open: mergedIssues.filter(i => i.status === 'Open' || i.status === 'open' || i.status === 'In Progress').length,
  bySeverity: {},
  byCategory: {},
};

mergedIssues.forEach(issue => {
  const severity = issue.severity || 'unknown';
  const category = issue.category || 'general';
  stats.bySeverity[severity] = (stats.bySeverity[severity] || 0) + 1;
  stats.byCategory[category] = (stats.byCategory[category] || 0) + 1;
});

// Write unified file
const unifiedData = {
  issues: mergedIssues,
  stats,
  lastUpdated: new Date().toISOString(),
};

fs.writeFileSync(issueLog1Path, JSON.stringify(unifiedData, null, 2));
console.log('Unified issue log saved to', issueLog1Path);

// Backup and remove old file
if (fs.existsSync(issueLog2Path)) {
  const backupPath = path.join(ROOT, '.nco-workspace', 'data', 'issue-log.json.bak');
  fs.renameSync(issueLog2Path, backupPath);
  console.log('Old file backed up to', backupPath);
}

console.log('\nStats:', JSON.stringify(stats, null, 2));
