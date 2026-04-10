# File API Error Handling Guide

## Overview

The File API (`src/lib/filesystem/file-api.ts`) now includes comprehensive user-friendly error handling with Korean language support. All errors include:

- **Error codes**: Categorized error types
- **User messages**: Korean language user-friendly messages
- **Suggestions**: Actionable steps to resolve the issue

## Error Codes

| Code | Description | HTTP Status |
|------|-------------|-------------|
| `ACCESS_DENIED` | 파일에 접근할 수 없습니다 | 403 |
| `NOT_FOUND` | 파일을 찾을 수 없습니다 | 404 |
| `TOO_LARGE` | 파일이 너무 큽니다 (최대 5MB) | 413 |
| `INVALID_WORKSPACE` | 유효하지 않은 Workspace입니다 | 400 |
| `PATH_TRAVERSAL` | 보안: 허용되지 않은 경로입니다 | 403 |
| `NETWORK_ERROR` | 서버에 연결할 수 없습니다 | 0, 503, 504 |
| `PERMISSION_DENIED` | 파일 작업 권한이 없습니다 | 403 |
| `UNKNOWN` | 알 수 없는 오류가 발생했습니다 | Other |

## Usage Examples

### Basic Usage with Error Handling

```typescript
import { readFile, extractErrorInfo, formatErrorMessage } from '@/lib/filesystem/file-api';

async function loadFileWithErrorHandling() {
  const result = await readFile('/mnt/d/NCO-Dashboard/src/App.tsx');

  if (!result.success) {
    // Extract user-friendly error information
    const errorInfo = extractErrorInfo(result.error);

    console.error('Error:', errorInfo.userMessage);
    console.log('Suggestions:');
    errorInfo.suggestions.forEach(s => console.log(`  - ${s}`));

    // Or get formatted message for display
    const formattedMessage = formatErrorMessage(result.error);
    alert(formattedMessage);

    return;
  }

  // Success - use the data
  console.log('File content:', result.data.content);
}
```

### React Component Example

```typescript
import { useState } from 'react';
import { readFile, extractErrorInfo } from '@/lib/filesystem/file-api';

function FileViewer({ filePath }: { filePath: string }) {
  const [content, setContent] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);

  const loadFile = async () => {
    const result = await readFile(filePath);

    if (!result.success) {
      const errorInfo = extractErrorInfo(result.error);
      setError(errorInfo.userMessage);
      setSuggestions(errorInfo.suggestions);
      return;
    }

    setContent(result.data.content);
    setError(null);
    setSuggestions([]);
  };

  return (
    <div>
      {error && (
        <div className="error-banner">
          <p className="error-message">{error}</p>
          {suggestions.length > 0 && (
            <ul className="suggestions">
              {suggestions.map((suggestion, i) => (
                <li key={i}>{suggestion}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {content && <pre>{content}</pre>}
    </div>
  );
}
```

### Writing Files with Error Handling

```typescript
import { writeFile, extractErrorInfo, type FileErrorCode } from '@/lib/filesystem/file-api';

async function saveFile(filePath: string, content: string) {
  const result = await writeFile(filePath, content);

  if (!result.success) {
    const errorInfo = extractErrorInfo(result.error);

    // Handle specific error codes
    switch (errorInfo.errorCode) {
      case 'ACCESS_DENIED':
        console.error('권한 오류:', errorInfo.userMessage);
        // Show permission request dialog
        break;

      case 'NOT_FOUND':
        console.error('파일 없음:', errorInfo.userMessage);
        // Offer to create the file
        break;

      case 'TOO_LARGE':
        console.error('파일 크기 초과:', errorInfo.userMessage);
        // Suggest compression or splitting
        break;

      default:
        console.error('에러:', errorInfo.userMessage);
    }

    return false;
  }

  console.log('파일 저장 성공!');
  return true;
}
```

### Toast Notification Integration

```typescript
import { toast } from 'sonner';
import { readFile, extractErrorInfo } from '@/lib/filesystem/file-api';

async function loadFileWithToast(filePath: string) {
  const result = await readFile(filePath);

  if (!result.success) {
    const errorInfo = extractErrorInfo(result.error);

    // Show error toast with suggestions
    toast.error(errorInfo.userMessage, {
      description: errorInfo.suggestions[0], // First suggestion as description
      action: errorInfo.suggestions.length > 1 ? {
        label: '자세히 보기',
        onClick: () => {
          // Show all suggestions in a modal
          console.log('All suggestions:', errorInfo.suggestions);
        }
      } : undefined
    });

    return null;
  }

  toast.success('파일을 불러왔습니다');
  return result.data.content;
}
```

### Error Logging

```typescript
import { readFile, extractErrorInfo } from '@/lib/filesystem/file-api';
import { issueLogger } from '@/lib/issue-logger';

async function loadFileWithLogging(filePath: string) {
  const result = await readFile(filePath);

  if (!result.success) {
    const errorInfo = extractErrorInfo(result.error);

    // Log the error
    await issueLogger.log({
      type: 'file_error',
      severity: 'error',
      message: errorInfo.userMessage,
      metadata: {
        filePath,
        errorCode: errorInfo.errorCode,
        suggestions: errorInfo.suggestions
      }
    });

    return null;
  }

  return result.data.content;
}
```

## Error Response Structure

All file API functions return a `Result` type:

```typescript
type Result<T, E> =
  | { success: true; data: T }
  | { success: false; error: E; statusCode?: number };
```

The error object is an `APIError` with enhanced data:

```typescript
class APIError {
  message: string;      // Technical error message
  statusCode: number;   // HTTP status code
  data: {
    userMessage: string;      // Korean user-friendly message
    suggestions: string[];    // Array of suggestions
    errorCode: FileErrorCode; // Error category
  };
}
```

## Best Practices

1. **Always check `result.success`** before accessing data
2. **Use `extractErrorInfo()`** to get user-friendly error details
3. **Display suggestions** to help users resolve issues
4. **Log errors** for debugging and monitoring
5. **Handle specific error codes** when appropriate
6. **Show contextual help** based on error type

## Testing Error Handling

```typescript
import { createFileError, type FileErrorCode } from '@/lib/filesystem/file-api';

// Test error creation
const testErrors: FileErrorCode[] = [
  'ACCESS_DENIED',
  'NOT_FOUND',
  'TOO_LARGE',
  'PATH_TRAVERSAL'
];

testErrors.forEach(code => {
  const error = createFileError(403, code);
  console.log(`${code}:`, error.userMessage);
  console.log('Suggestions:', error.suggestions);
});
```

## Localization

All error messages and suggestions are currently in Korean. To add English support:

1. Create an `ERROR_MESSAGES_EN` constant
2. Add a locale parameter to `createFileError()`
3. Update the error creation logic to select the appropriate messages

## Migration Guide

If you have existing code using the file API without error handling:

**Before:**
```typescript
const result = await readFile(path);
if (!result.success) {
  alert(result.error.message); // Technical error message
}
```

**After:**
```typescript
const result = await readFile(path);
if (!result.success) {
  const errorInfo = extractErrorInfo(result.error);
  alert(formatErrorMessage(result.error)); // User-friendly with suggestions
}
```
