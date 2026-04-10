/**
 * File Error Handling Example Component
 * Demonstrates how to use the enhanced error handling in file-api.ts
 */

import { useState } from 'react';
import { AlertCircle, CheckCircle2, Lightbulb } from 'lucide-react';
import {
  readFile,
  writeFile,
  extractErrorInfo,
  formatErrorMessage,
  type FileErrorCode
} from '@/lib/filesystem/file-api';

export function FileErrorHandlingExample() {
  const [filePath, setFilePath] = useState('/mnt/d/NCO-Dashboard/README.md');
  const [content, setContent] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [errorCode, setErrorCode] = useState<FileErrorCode | undefined>();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleReadFile = async () => {
    setLoading(true);
    setError(null);
    setSuggestions([]);
    setSuccess(false);

    try {
      const result = await readFile(filePath);

      if (!result.success) {
        // Extract user-friendly error information
        const errorInfo = extractErrorInfo(result.error);
        setError(errorInfo.userMessage);
        setSuggestions(errorInfo.suggestions);
        setErrorCode(errorInfo.errorCode);
        return;
      }

      // Success
      setContent(result.data.content);
      setSuccess(true);
    } finally {
      setLoading(false);
    }
  };

  const handleWriteFile = async () => {
    setLoading(true);
    setError(null);
    setSuggestions([]);
    setSuccess(false);

    try {
      const result = await writeFile(filePath, content);

      if (!result.success) {
        const errorInfo = extractErrorInfo(result.error);
        setError(errorInfo.userMessage);
        setSuggestions(errorInfo.suggestions);
        setErrorCode(errorInfo.errorCode);
        return;
      }

      setSuccess(true);
    } finally {
      setLoading(false);
    }
  };

  const getErrorColor = () => {
    switch (errorCode) {
      case 'ACCESS_DENIED':
      case 'PERMISSION_DENIED':
      case 'PATH_TRAVERSAL':
        return 'text-red-600 bg-red-50 border-red-200';
      case 'NOT_FOUND':
        return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      case 'NETWORK_ERROR':
        return 'text-orange-600 bg-orange-50 border-orange-200';
      default:
        return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-2">File API Error Handling Example</h2>
        <p className="text-gray-600">
          파일 API의 향상된 에러 처리 기능을 시연합니다
        </p>
      </div>

      {/* File Path Input */}
      <div className="space-y-2">
        <label className="block text-sm font-medium text-gray-700">
          File Path
        </label>
        <input
          type="text"
          value={filePath}
          onChange={(e) => setFilePath(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          placeholder="/mnt/d/NCO-Dashboard/README.md"
        />
      </div>

      {/* Action Buttons */}
      <div className="flex gap-3">
        <button
          onClick={handleReadFile}
          disabled={loading}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? 'Loading...' : 'Read File'}
        </button>
        <button
          onClick={handleWriteFile}
          disabled={loading || !content}
          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? 'Saving...' : 'Write File'}
        </button>
      </div>

      {/* Success Message */}
      {success && (
        <div className="flex items-start gap-3 p-4 bg-green-50 border border-green-200 rounded-lg">
          <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" />
          <div>
            <p className="font-medium text-green-900">Success!</p>
            <p className="text-sm text-green-700">
              파일 작업이 성공적으로 완료되었습니다
            </p>
          </div>
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className={`p-4 border rounded-lg ${getErrorColor()}`}>
          <div className="flex items-start gap-3 mb-3">
            <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <p className="font-medium">{error}</p>
              {errorCode && (
                <p className="text-xs mt-1 opacity-75">
                  Error Code: {errorCode}
                </p>
              )}
            </div>
          </div>

          {/* Suggestions */}
          {suggestions.length > 0 && (
            <div className="mt-3 pt-3 border-t border-current/20">
              <div className="flex items-start gap-2 mb-2">
                <Lightbulb className="w-4 h-4 mt-0.5" />
                <p className="text-sm font-medium">제안:</p>
              </div>
              <ul className="space-y-1 ml-6">
                {suggestions.map((suggestion, i) => (
                  <li key={i} className="text-sm list-disc">
                    {suggestion}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Content Editor */}
      <div className="space-y-2">
        <label className="block text-sm font-medium text-gray-700">
          File Content
        </label>
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="w-full h-64 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono text-sm"
          placeholder="File content will appear here..."
        />
      </div>

      {/* Test Scenarios */}
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
        <h3 className="font-medium mb-3">Test Scenarios</h3>
        <div className="space-y-2 text-sm">
          <button
            onClick={() => setFilePath('/mnt/d/NCO-Dashboard/nonexistent.txt')}
            className="block text-left text-blue-600 hover:underline"
          >
            Test NOT_FOUND error
          </button>
          <button
            onClick={() => setFilePath('/etc/passwd')}
            className="block text-left text-blue-600 hover:underline"
          >
            Test PATH_TRAVERSAL error
          </button>
          <button
            onClick={() => setFilePath('/mnt/d/InvalidWorkspace/file.txt')}
            className="block text-left text-blue-600 hover:underline"
          >
            Test INVALID_WORKSPACE error
          </button>
        </div>
      </div>

      {/* API Reference */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h3 className="font-medium text-blue-900 mb-2">API Reference</h3>
        <p className="text-sm text-blue-800 mb-3">
          See <code className="px-1 py-0.5 bg-blue-100 rounded">FILE_API_ERROR_HANDLING.md</code> for
          complete documentation and examples.
        </p>
        <pre className="text-xs bg-white p-3 rounded border border-blue-200 overflow-x-auto">
{`import {
  readFile,
  extractErrorInfo,
  formatErrorMessage
} from '@/lib/filesystem/file-api';

const result = await readFile(path);
if (!result.success) {
  const errorInfo = extractErrorInfo(result.error);
  // [REMOVED] console.log(errorInfo.userMessage);
  // [REMOVED] console.log(errorInfo.suggestions);
}`}
        </pre>
      </div>
    </div>
  );
}
