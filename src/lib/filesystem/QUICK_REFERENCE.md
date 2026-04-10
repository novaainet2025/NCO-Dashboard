# File API Error Handling - Quick Reference

## Import

```typescript
import {
  readFile,
  writeFile,
  extractErrorInfo,
  formatErrorMessage,
  type FileErrorCode
} from '@/lib/filesystem/file-api';
```

## Basic Usage

```typescript
const result = await readFile(path);

if (!result.success) {
  const info = extractErrorInfo(result.error);
  alert(info.userMessage);
  return;
}

// Use result.data
console.log(result.data.content);
```

## Error Codes

| Code | Message | Suggestions |
|------|---------|-------------|
| `NOT_FOUND` | 파일을 찾을 수 없습니다 | 경로 확인, 삭제 여부 확인 |
| `ACCESS_DENIED` | 파일에 접근할 수 없습니다 | Workspace 확인, 권한 확인 |
| `PATH_TRAVERSAL` | 보안: 허용되지 않은 경로 | Workspace 내부 경로 사용 |
| `TOO_LARGE` | 파일이 너무 큽니다 | 5MB 이하 파일 사용 |
| `NETWORK_ERROR` | 서버에 연결할 수 없습니다 | 서버 상태 확인 |
| `INVALID_WORKSPACE` | 유효하지 않은 Workspace | Workspace 등록 확인 |
| `PERMISSION_DENIED` | 권한이 없습니다 | 권한 설정 확인 |

## Common Patterns

### Toast Notification

```typescript
import { toast } from 'sonner';

const result = await readFile(path);
if (!result.success) {
  const info = extractErrorInfo(result.error);
  toast.error(info.userMessage, {
    description: info.suggestions[0]
  });
}
```

### React Component

```typescript
const [error, setError] = useState<string | null>(null);

const loadFile = async () => {
  const result = await readFile(path);
  if (!result.success) {
    const info = extractErrorInfo(result.error);
    setError(info.userMessage);
    return;
  }
  setContent(result.data.content);
};
```

### Error Logging

```typescript
const result = await readFile(path);
if (!result.success) {
  const info = extractErrorInfo(result.error);
  await issueLogger.log({
    type: 'file_error',
    message: info.userMessage,
    metadata: { errorCode: info.errorCode }
  });
}
```

### Formatted Display

```typescript
const result = await readFile(path);
if (!result.success) {
  // Get fully formatted message with suggestions
  const formatted = formatErrorMessage(result.error);
  alert(formatted);
}
```

## All File Operations

All functions return `Result<T, APIError>` with enhanced error handling:

```typescript
// Read operations
await getWorkspaces()
await getFileTree(workspace)
await listDirectory(path)
await readFile(path)
await pathExists(path)
await getMetadata(path)
await searchFiles(query, rootPath)

// Write operations
await writeFile(path, content)
await createFile(path, content?)
await createDirectory(path)
await deleteFile(path)
await renameFile(oldPath, newPath)
await copyFile(sourcePath, destPath)
```

## Error Info Structure

```typescript
{
  userMessage: string;      // "파일을 찾을 수 없습니다."
  suggestions: string[];    // ["경로를 확인하세요.", ...]
  errorCode?: FileErrorCode; // "NOT_FOUND"
}
```

## Testing Errors

```typescript
// Test NOT_FOUND
await readFile('/mnt/d/NCO-Dashboard/nonexistent.txt');

// Test PATH_TRAVERSAL
await readFile('/etc/passwd');

// Test INVALID_WORKSPACE
await readFile('/mnt/d/InvalidWorkspace/file.txt');
```

## Example Component

See `/mnt/d/NCO-Dashboard/src/components/examples/FileErrorHandlingExample.tsx` for a complete interactive example.

## Full Documentation

- **Usage Guide**: `FILE_API_ERROR_HANDLING.md`
- **Enhancement Details**: `/mnt/d/NCO-Dashboard/FILE_API_ENHANCEMENTS.md`
- **Flow Diagram**: `ERROR_FLOW_DIAGRAM.md`
- **Tests**: `__tests__/error-handling.test.ts`
