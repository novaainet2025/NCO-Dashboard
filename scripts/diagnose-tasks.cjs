
const fs = require('fs');
const path = require('path');

const tasksDbPath = path.join(__dirname, '.nco-workspace', 'db', 'tasks.json');

console.log(`[Diagnostic Script] Reading tasks from: ${tasksDbPath}`);

try {
    if (!fs.existsSync(tasksDbPath)) {
        // NOTE: This file is created dynamically by the vite-tasks-plugin.
        // It might not exist on a fresh checkout, which is a valid state.
        // The server should handle this gracefully.
        console.log('[Diagnostic Script] Info: tasks.json file does not exist. This might be normal.');
        process.exit(0);
    }

    const fileContent = fs.readFileSync(tasksDbPath, 'utf-8');
    console.log(`[Diagnostic Script] File content read (${fileContent.length} bytes).`);

    if (fileContent.trim() === '') {
        console.log('[Diagnostic Script] File is empty. This is valid, but there are no tasks.');
        process.exit(0);
    }

    const data = JSON.parse(fileContent);

    if (data && Array.isArray(data.tasks)) {
        console.log(`[Diagnostic Script] Success! Parsed ${data.tasks.length} tasks.`);
    } else {
        console.error('[Diagnostic Script] Error: Parsed data is not in the expected format (missing "tasks" array).');
        console.log('[Diagnostic Script] Parsed data type:', typeof data);
        process.exit(1);
    }

} catch (error) {
    console.error('[Diagnostic Script] FATAL: Failed to parse tasks.json.');
    console.error(error);
    process.exit(1);
}
