# SQLite Data Synchronization Strategy for Bolt.new (In-Memory)

## 1. Objective
Ensure NCO's SQLite database works reliably in the ephemeral Bolt.new environment (WebContainer) where the filesystem is volatile and native Node.js bindings (like `better-sqlite3`) are restricted or unavailable in the browser context.

## 2. Problem Analysis
- **Volatile Filesystem**: Bolt.new/WebContainer environments may reset the filesystem on reload or inactivity.
- **Node Native Bindings**: `better-sqlite3` depends on native C++ bindings which are not compatible with browser-based runtimes or restricted WebContainer environments.
- **Persistence Requirement**: Users need their chat history, tasks, and settings to persist across sessions/reloads.

## 3. Solution Architecture

### 3.1. Engine: `@sqlite.org/sqlite-wasm`
We will use the official SQLite WASM build. It runs entirely in-memory or backed by OPFS (Origin Private File System), but for broad compatibility and explicit control, we will use the **In-Memory** mode with manual synchronization.

### 3.2. Persistence Layer: IndexedDB via `idb`
IndexedDB is the standard browser database storage. We will use it effectively as a "Disk" for our SQLite binary image.
- **Library**: `idb` (Promisified wrapper for IndexedDB).
- **Store Name**: `nco_db_store`.
- **Key**: `sqlite_dump`.
- **Value**: `Uint8Array` (The full database binary).

### 3.3. Synchronization Logic

#### A. Initialization (Startup)
1.  **Check IndexedDB**: Query `nco_db_store` for `sqlite_dump`.
2.  **Load**:
    *   **If found**: Load the `Uint8Array` into the SQLite WASM memory instance.
    *   **If not found**: Initialize a fresh SQLite database in memory and run migration/schema scripts.

#### B. Runtime (Mutation)
Since we are using the in-memory mode, changes happen instantly in RAM. We need to persist them.
1.  **Trigger**:
    *   **Explicit Save**: Call `saveToStorage()` after critical operations (e.g., adding a message).
    *   **Periodic**: (Optional) Auto-save every X seconds if dirty.
    *   **Page Unload**: Try to save on `beforeunload` (best effort).
2.  **Process**:
    *   Export database to `Uint8Array` using `sqlite3_js_db_export()`.
    *   Write the array to IndexedDB.

#### C. Backup/Restore (External)
- **Export**: Provide a button to download the DB as a `.sqlite` file.
- **Import**: Allow uploading a `.sqlite` file to replace the current DB.

## 4. Implementation Details

### 4.1. `BoltSyncManager` Class
Located at `src/lib/db/bolt-sync-manager.ts`.

**Responsibilities**:
- Initialize the SQLite WASM backend.
- Handle loading from IDB.
- Handle saving to IDB.
- Execute SQL queries.
- Manage migrations (basic).

### 4.2. Dependencies
- `@sqlite.org/sqlite-wasm`: The core engine.
- `idb`: For interaction with IndexedDB.

## 5. Fallback & Future Proofing
- If OPFS (Origin Private File System) becomes reliably supported across all target environments (specifically Bolt.new's iframe context), we can migrate to the OPFS backend provided by `sqlite-wasm` which handles persistence automatically.
- For now, the "Load-Modify-Dump" cycle is the most robust strategy for small to medium databases (< 50MB) typical for this application.
