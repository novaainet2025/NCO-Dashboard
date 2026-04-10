/**
import { File } from 'lucide-react';

 * File API Error Handling Tests
 */

import { describe, it, expect } from 'vitest';
import {
  createFileError,
  extractErrorInfo,
  formatErrorMessage,
  type FileErrorCode,
} from '../file-api';
import { APIError } from '../../types/result';

describe('File API Error Handling', () => {
  describe('createFileError', () => {
    it('should create NOT_FOUND error for 404', () => {
      const error = createFileError(404, 'File not found');
      expect(error.code).toBe('NOT_FOUND');
      expect(error.userMessage).toBe('파일을 찾을 수 없습니다.');
      expect(error.suggestions).toHaveLength(3);
    });

    it('should create ACCESS_DENIED error for 403', () => {
      const error = createFileError(403, 'Access denied');
      expect(error.code).toBe('ACCESS_DENIED');
      expect(error.userMessage).toBe('파일에 접근할 수 없습니다.');
    });

    it('should create PATH_TRAVERSAL error for traversal attempts', () => {
      const error = createFileError(403, 'Path traversal detected');
      expect(error.code).toBe('PATH_TRAVERSAL');
      expect(error.userMessage).toBe('보안: 허용되지 않은 경로입니다.');
    });

    it('should create TOO_LARGE error for 413', () => {
      const error = createFileError(413, 'File too large');
      expect(error.code).toBe('TOO_LARGE');
      expect(error.userMessage).toBe('파일이 너무 큽니다. (최대 5MB)');
    });

    it('should create NETWORK_ERROR for 0 status', () => {
      const error = createFileError(0, 'Network error');
      expect(error.code).toBe('NETWORK_ERROR');
      expect(error.userMessage).toBe('서버에 연결할 수 없습니다.');
    });

    it('should create INVALID_WORKSPACE error for workspace errors', () => {
      const error = createFileError(400, 'Invalid workspace');
      expect(error.code).toBe('INVALID_WORKSPACE');
      expect(error.userMessage).toBe('유효하지 않은 Workspace입니다.');
    });

    it('should create UNKNOWN error for unrecognized status', () => {
      const error = createFileError(999, 'Unknown error');
      expect(error.code).toBe('UNKNOWN');
      expect(error.userMessage).toBe('알 수 없는 오류가 발생했습니다.');
    });
  });

  describe('extractErrorInfo', () => {
    it('should extract user-friendly error info from APIError', () => {
      const apiError = new APIError('Technical error', 404, {
        userMessage: '파일을 찾을 수 없습니다.',
        suggestions: ['제안 1', '제안 2'],
        errorCode: 'NOT_FOUND' as FileErrorCode,
      });

      const info = extractErrorInfo(apiError);

      expect(info.userMessage).toBe('파일을 찾을 수 없습니다.');
      expect(info.suggestions).toEqual(['제안 1', '제안 2']);
      expect(info.errorCode).toBe('NOT_FOUND');
    });

    it('should provide fallback message when no user message', () => {
      const apiError = new APIError('Technical error', 500);
      const info = extractErrorInfo(apiError);

      expect(info.userMessage).toBe('Technical error');
      expect(info.suggestions).toEqual(['잠시 후 다시 시도하세요.']);
    });
  });

  describe('formatErrorMessage', () => {
    it('should format error with suggestions', () => {
      const apiError = new APIError('Error', 404, {
        userMessage: '파일을 찾을 수 없습니다.',
        suggestions: ['제안 1', '제안 2'],
        errorCode: 'NOT_FOUND',
      });

      const formatted = formatErrorMessage(apiError);

      expect(formatted).toContain('파일을 찾을 수 없습니다.');
      expect(formatted).toContain('제안:');
      expect(formatted).toContain('• 제안 1');
      expect(formatted).toContain('• 제안 2');
    });

    it('should handle error without suggestions', () => {
      const apiError = new APIError('Error', 500, {
        userMessage: '서버 오류',
        suggestions: [],
        errorCode: 'UNKNOWN',
      });

      const formatted = formatErrorMessage(apiError);

      expect(formatted).toBe('서버 오류');
      expect(formatted).not.toContain('제안:');
    });
  });

  describe('Error Messages Coverage', () => {
    const errorCodes: FileErrorCode[] = [
      'ACCESS_DENIED',
      'NOT_FOUND',
      'TOO_LARGE',
      'INVALID_WORKSPACE',
      'PATH_TRAVERSAL',
      'NETWORK_ERROR',
      'PERMISSION_DENIED',
      'UNKNOWN',
    ];

    errorCodes.forEach((code) => {
      it(`should have Korean message for ${code}`, () => {
        const statusMap: Record<FileErrorCode, number> = {
          ACCESS_DENIED: 403,
          NOT_FOUND: 404,
          TOO_LARGE: 413,
          INVALID_WORKSPACE: 400,
          PATH_TRAVERSAL: 403,
          NETWORK_ERROR: 0,
          PERMISSION_DENIED: 403,
          UNKNOWN: 999,
        };

        const errorMessage =
          code === 'PATH_TRAVERSAL'
            ? 'traversal'
            : code === 'INVALID_WORKSPACE'
              ? 'workspace'
              : code === 'PERMISSION_DENIED'
                ? 'permission'
                : code;

        const error = createFileError(statusMap[code], errorMessage);

        expect(error.userMessage).toBeTruthy();
        expect(error.userMessage.length).toBeGreaterThan(0);
        expect(error.suggestions).toBeTruthy();
        expect(error.suggestions.length).toBeGreaterThan(0);
      });
    });
  });

  describe('Suggestion Quality', () => {
    it('should provide actionable suggestions', () => {
      const errorCodes: FileErrorCode[] = ['ACCESS_DENIED', 'NOT_FOUND', 'INVALID_WORKSPACE'];

      errorCodes.forEach((code) => {
        const error = createFileError(403, code);
        error.suggestions.forEach((suggestion) => {
          // Each suggestion should be actionable (contains verbs like 확인, 시도)
          expect(
            suggestion.includes('확인') ||
              suggestion.includes('시도') ||
              suggestion.includes('사용') ||
              suggestion.includes('선택')
          ).toBe(true);
        });
      });
    });
  });
});
