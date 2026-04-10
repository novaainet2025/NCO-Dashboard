# File API Error Handling Flow

## Visual Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                        User Action                                   │
│  (readFile, writeFile, deleteFile, etc.)                            │
└────────────────────────────┬────────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│                     fetchFileAPI()                                   │
│  - Sends HTTP request to /api/file-tree/*                          │
│  - Handles fetch() operation                                        │
└────────────────────────────┬────────────────────────────────────────┘
                             │
                ┌────────────┴────────────┐
                │                         │
         ✓ Success                  ✗ Error
                │                         │
                ▼                         ▼
   ┌───────────────────────┐  ┌──────────────────────────┐
   │  Return Success       │  │  Extract Error Info      │
   │  { success: true,     │  │  - status code           │
   │    data: T }          │  │  - error message         │
   └───────────────────────┘  │  - response data         │
                              └────────┬─────────────────┘
                                       │
                                       ▼
                          ┌─────────────────────────────┐
                          │  statusToErrorCode()        │
                          │  Maps HTTP status to code:  │
                          │  - 404 → NOT_FOUND          │
                          │  - 403 → ACCESS_DENIED      │
                          │  - 413 → TOO_LARGE          │
                          │  - 400 → INVALID_WORKSPACE  │
                          │  - 0   → NETWORK_ERROR      │
                          └────────┬────────────────────┘
                                   │
                                   ▼
                          ┌─────────────────────────────┐
                          │  createFileError()          │
                          │  Creates FileError with:    │
                          │  - code: FileErrorCode      │
                          │  - message: string          │
                          │  - userMessage: Korean text │
                          │  - suggestions: string[]    │
                          └────────┬────────────────────┘
                                   │
                                   ▼
                          ┌─────────────────────────────┐
                          │  createEnhancedAPIError()   │
                          │  Creates APIError with:     │
                          │  - message                  │
                          │  - statusCode               │
                          │  - data: {                  │
                          │      userMessage,           │
                          │      suggestions,           │
                          │      errorCode              │
                          │    }                        │
                          └────────┬────────────────────┘
                                   │
                                   ▼
                          ┌─────────────────────────────┐
                          │  Return Error Result        │
                          │  { success: false,          │
                          │    error: APIError,         │
                          │    statusCode: number }     │
                          └────────┬────────────────────┘
                                   │
                                   ▼
┌─────────────────────────────────────────────────────────────────────┐
│                     Caller Handles Error                             │
│                                                                      │
│  Option 1: extractErrorInfo(error)                                  │
│    → Get { userMessage, suggestions, errorCode }                    │
│                                                                      │
│  Option 2: formatErrorMessage(error)                                │
│    → Get formatted string with suggestions                          │
│                                                                      │
│  Option 3: Direct access                                            │
│    → error.data.userMessage, error.data.suggestions                 │
└─────────────────────────────────────────────────────────────────────┘
                                   │
                                   ▼
┌─────────────────────────────────────────────────────────────────────┐
│                       Display to User                                │
│  - Toast notification (sonner)                                      │
│  - Alert dialog                                                     │
│  - Error banner with suggestions                                    │
│  - Log to issue tracker                                             │
└─────────────────────────────────────────────────────────────────────┘
```

## Error Code Mapping

```
HTTP Status    +    Error Context     →    FileErrorCode
─────────────────────────────────────────────────────────
    404        +    (any)             →    NOT_FOUND
    403        +    "traversal"       →    PATH_TRAVERSAL
    403        +    "permission"      →    PERMISSION_DENIED
    403        +    (other)           →    ACCESS_DENIED
    413        +    (any)             →    TOO_LARGE
    400        +    "workspace"       →    INVALID_WORKSPACE
  0/503/504    +    (any)             →    NETWORK_ERROR
   (other)     +    (any)             →    UNKNOWN
```

## Error Data Structure

```typescript
APIError {
  name: "APIError"
  message: "File not found"              // Technical message
  statusCode: 404
  data: {
    userMessage: "파일을 찾을 수 없습니다."  // Korean UI message
    suggestions: [
      "파일 경로가 올바른지 확인하세요.",
      "파일이 삭제되지 않았는지 확인하세요.",
      "파일 이름의 대소문자를 확인하세요."
    ]
    errorCode: "NOT_FOUND"
  }
}
```

## Usage Pattern

```typescript
// 1. Call file API function
const result = await readFile('/path/to/file');

// 2. Check success
if (!result.success) {
  // 3. Extract error info
  const errorInfo = extractErrorInfo(result.error);

  // 4. Display to user
  toast.error(errorInfo.userMessage, {
    description: errorInfo.suggestions[0]
  });

  // 5. Log for debugging
  console.error('Error code:', errorInfo.errorCode);
  console.error('All suggestions:', errorInfo.suggestions);

  return;
}

// 6. Use data
console.log(result.data.content);
```

## Example: Complete Flow

```
User clicks "Open file.txt"
         ↓
readFile('/mnt/d/NCO-Dashboard/file.txt')
         ↓
fetchFileAPI('/file?workspace=NCO-Dashboard&path=file.txt')
         ↓
fetch() → HTTP 404
         ↓
statusToErrorCode(404, "File not found") → "NOT_FOUND"
         ↓
createFileError(404, "File not found")
    {
      code: "NOT_FOUND",
      message: "File not found",
      userMessage: "파일을 찾을 수 없습니다.",
      suggestions: [...]
    }
         ↓
createEnhancedAPIError(404, "File not found", data)
    APIError {
      message: "File not found",
      statusCode: 404,
      data: {
        userMessage: "파일을 찾을 수 없습니다.",
        suggestions: [...],
        errorCode: "NOT_FOUND"
      }
    }
         ↓
Return { success: false, error: APIError, statusCode: 404 }
         ↓
Component receives result
         ↓
extractErrorInfo(result.error)
    {
      userMessage: "파일을 찾을 수 없습니다.",
      suggestions: [
        "파일 경로가 올바른지 확인하세요.",
        "파일이 삭제되지 않았는지 확인하세요.",
        "파일 이름의 대소문자를 확인하세요."
      ],
      errorCode: "NOT_FOUND"
    }
         ↓
toast.error("파일을 찾을 수 없습니다.", {
  description: "파일 경로가 올바른지 확인하세요."
})
         ↓
User sees toast notification with helpful message
```

## Integration Points

### 1. Toast Notifications (Recommended)

```typescript
import { toast } from 'sonner';
import { readFile, extractErrorInfo } from '@/lib/filesystem/file-api';

const result = await readFile(path);
if (!result.success) {
  const info = extractErrorInfo(result.error);

  toast.error(info.userMessage, {
    description: info.suggestions[0],
    action: {
      label: '자세히 보기',
      onClick: () => showErrorDetails(info)
    }
  });
}
```

### 2. Error Boundary

```typescript
import { ErrorBoundary } from 'react-error-boundary';
import { extractErrorInfo } from '@/lib/filesystem/file-api';

function FileErrorFallback({ error }) {
  if (error instanceof APIError) {
    const info = extractErrorInfo(error);
    return (
      <div className="error-container">
        <h3>{info.userMessage}</h3>
        <ul>
          {info.suggestions.map(s => <li>{s}</li>)}
        </ul>
      </div>
    );
  }
  return <div>Unknown error occurred</div>;
}

<ErrorBoundary FallbackComponent={FileErrorFallback}>
  <FileEditor />
</ErrorBoundary>
```

### 3. React Query Integration

```typescript
import { useQuery } from '@tanstack/react-query';
import { readFile, extractErrorInfo } from '@/lib/filesystem/file-api';

function useFileContent(path: string) {
  return useQuery({
    queryKey: ['file', path],
    queryFn: async () => {
      const result = await readFile(path);
      if (!result.success) {
        const info = extractErrorInfo(result.error);
        throw new Error(info.userMessage);
      }
      return result.data;
    }
  });
}
```

## Benefits Summary

✓ **User-Friendly**: Korean messages users can understand
✓ **Actionable**: Specific steps to resolve each error
✓ **Consistent**: Same pattern across all 12 file operations
✓ **Type-Safe**: Full TypeScript support
✓ **Debuggable**: Preserves technical details
✓ **Extensible**: Easy to add new error types
✓ **Testable**: Clear error creation and extraction logic

## Files Modified/Created

1. `/mnt/d/NCO-Dashboard/src/lib/filesystem/file-api.ts` (776 lines)
   - Enhanced with error handling functions
   - All 12 file operations now return enhanced errors

2. `/mnt/d/NCO-Dashboard/src/lib/types/result.ts` (Updated)
   - Added `data` alias to APIError for compatibility

3. `/mnt/d/NCO-Dashboard/src/lib/filesystem/FILE_API_ERROR_HANDLING.md` (283 lines)
   - Complete documentation and usage guide

4. `/mnt/d/NCO-Dashboard/src/components/examples/FileErrorHandlingExample.tsx` (239 lines)
   - Interactive demo component

5. `/mnt/d/NCO-Dashboard/FILE_API_ENHANCEMENTS.md` (275 lines)
   - Summary and migration guide

6. `/mnt/d/NCO-Dashboard/src/lib/filesystem/__tests__/error-handling.test.ts`
   - Comprehensive test suite

Total: **1,573+ lines** of enhanced error handling code and documentation
