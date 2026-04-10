/**
 * Validation Panel - Pre-Execution Validation UI
 * Display validation results with error navigation
 */

import React, { useState, useMemo } from 'react';
import { AlertCircle, AlertTriangle, Info, ChevronDown, ChevronRight, CheckCircle } from 'lucide-react';
import type { SyntaxError } from '@/lib/safety/syntax-validator';
import type { TypeError } from '@/lib/safety/type-checker';
import type { LintError } from '@/lib/safety/lint-checker';

type ValidationError = SyntaxError | TypeError | LintError;

export interface ValidationPanelProps {
  syntaxErrors?: SyntaxError[];
  typeErrors?: TypeError[];
  lintErrors?: LintError[];
  onErrorClick?: (line: number, column: number) => void;
  className?: string;
}

interface ValidationSection {
  title: string;
  errors: ValidationError[];
  type: 'syntax' | 'type' | 'lint';
}

export function ValidationPanel({
  syntaxErrors = [],
  typeErrors = [],
  lintErrors = [],
  onErrorClick,
  className = '',
}: ValidationPanelProps) {
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set(['syntax', 'type', 'lint'])
  );

  // Group errors by severity
  const { errorCount, warningCount, infoCount } = useMemo(() => {
    const allErrors = [...syntaxErrors, ...typeErrors, ...lintErrors];

    return {
      errorCount: allErrors.filter(e => e.severity === 'error').length,
      warningCount: allErrors.filter(e => e.severity === 'warning').length,
      infoCount: allErrors.filter(e => e.severity === 'info').length,
    };
  }, [syntaxErrors, typeErrors, lintErrors]);

  const sections: ValidationSection[] = [
    { title: 'Syntax Errors', errors: syntaxErrors, type: 'syntax' },
    { title: 'Type Errors', errors: typeErrors, type: 'type' },
    { title: 'Lint Issues', errors: lintErrors, type: 'lint' },
  ];

  const toggleSection = (type: string) => {
    setExpandedSections(prev => {
      const next = new Set(prev);
      if (next.has(type)) {
        next.delete(type);
      } else {
        next.add(type);
      }
      return next;
    });
  };

  const handleErrorClick = (error: ValidationError) => {
    if (onErrorClick) {
      onErrorClick(error.line, error.column);
    }
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'error':
        return <AlertCircle className="w-4 h-4 text-red-500" />;
      case 'warning':
        return <AlertTriangle className="w-4 h-4 text-yellow-500" />;
      case 'info':
        return <Info className="w-4 h-4 text-blue-500" />;
      default:
        return null;
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'error':
        return 'text-red-600 dark:text-red-400';
      case 'warning':
        return 'text-yellow-600 dark:text-yellow-400';
      case 'info':
        return 'text-blue-600 dark:text-blue-400';
      default:
        return 'text-gray-600 dark:text-gray-400';
    }
  };

  const isAllValid = errorCount === 0 && warningCount === 0 && infoCount === 0;

  return (
    <div className={`bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg ${className}`}>
      {/* Summary Header */}
      <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
            Validation Results
          </h3>
          <div className="flex items-center gap-4">
            {isAllValid ? (
              <div className="flex items-center gap-1 text-green-600 dark:text-green-400">
                <CheckCircle className="w-4 h-4" />
                <span className="text-sm font-medium">All checks passed</span>
              </div>
            ) : (
              <>
                {errorCount > 0 && (
                  <div className="flex items-center gap-1">
                    <AlertCircle className="w-4 h-4 text-red-500" />
                    <span className="text-sm font-medium text-red-600 dark:text-red-400">
                      {errorCount} {errorCount === 1 ? 'error' : 'errors'}
                    </span>
                  </div>
                )}
                {warningCount > 0 && (
                  <div className="flex items-center gap-1">
                    <AlertTriangle className="w-4 h-4 text-yellow-500" />
                    <span className="text-sm font-medium text-yellow-600 dark:text-yellow-400">
                      {warningCount} {warningCount === 1 ? 'warning' : 'warnings'}
                    </span>
                  </div>
                )}
                {infoCount > 0 && (
                  <div className="flex items-center gap-1">
                    <Info className="w-4 h-4 text-blue-500" />
                    <span className="text-sm font-medium text-blue-600 dark:text-blue-400">
                      {infoCount} {infoCount === 1 ? 'suggestion' : 'suggestions'}
                    </span>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Sections */}
      <div className="divide-y divide-gray-200 dark:divide-gray-700">
        {sections.map(section => {
          const isExpanded = expandedSections.has(section.type);
          const sectionErrors = section.errors.filter(e => e.severity === 'error').length;
          const sectionWarnings = section.errors.filter(e => e.severity === 'warning').length;
          const sectionInfo = section.errors.filter(e => e.severity === 'info').length;

          if (section.errors.length === 0) {
            return null;
          }

          return (
            <div key={section.type}>
              {/* Section Header */}
              <button
                onClick={() => toggleSection(section.type)}
                className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
              >
                <div className="flex items-center gap-2">
                  {isExpanded ? (
                    <ChevronDown className="w-4 h-4 text-gray-500" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-gray-500" />
                  )}
                  <span className="text-sm font-medium text-gray-900 dark:text-gray-100">
                    {section.title}
                  </span>
                  <span className="text-xs text-gray-500">
                    ({section.errors.length})
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  {sectionErrors > 0 && (
                    <span className="text-xs text-red-600 dark:text-red-400">
                      {sectionErrors} errors
                    </span>
                  )}
                  {sectionWarnings > 0 && (
                    <span className="text-xs text-yellow-600 dark:text-yellow-400">
                      {sectionWarnings} warnings
                    </span>
                  )}
                  {sectionInfo > 0 && (
                    <span className="text-xs text-blue-600 dark:text-blue-400">
                      {sectionInfo} info
                    </span>
                  )}
                </div>
              </button>

              {/* Section Content */}
              {isExpanded && (
                <div className="px-4 py-2 bg-gray-50 dark:bg-gray-900/50">
                  <div className="space-y-2">
                    {section.errors.map((error, index) => (
                      <div
                        key={index}
                        onClick={() => handleErrorClick(error)}
                        className="flex items-start gap-3 p-2 rounded hover:bg-white dark:hover:bg-gray-800 cursor-pointer transition-colors"
                      >
                        {getSeverityIcon(error.severity)}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-baseline gap-2">
                            <span className="text-xs text-gray-500">
                              Line {error.line}:{error.column}
                            </span>
                            {'ruleId' in error && error.ruleId && (
                              <span className="text-xs text-gray-400">
                                [{error.ruleId}]
                              </span>
                            )}
                            {'code' in error && error.code > 0 && (
                              <span className="text-xs text-gray-400">
                                [TS{error.code}]
                              </span>
                            )}
                          </div>
                          <p className={`text-sm mt-1 ${getSeverityColor(error.severity)}`}>
                            {error.message}
                          </p>
                          {'fixable' in error && error.fixable && (
                            <span className="text-xs text-green-600 dark:text-green-400 mt-1 inline-block">
                              Auto-fixable
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Empty State */}
      {isAllValid && (
        <div className="px-4 py-8 text-center">
          <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-2" />
          <p className="text-sm text-gray-600 dark:text-gray-400">
            No validation issues found
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * Compact validation summary badge
 */
export function ValidationBadge({
  errorCount,
  warningCount,
  infoCount,
  onClick,
}: {
  errorCount: number;
  warningCount: number;
  infoCount: number;
  onClick?: () => void;
}) {
  const isAllValid = errorCount === 0 && warningCount === 0 && infoCount === 0;

  if (isAllValid) {
    return (
      <button
        onClick={onClick}
        className="flex items-center gap-1 px-2 py-1 rounded bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 hover:bg-green-200 dark:hover:bg-green-900/50 transition-colors"
      >
        <CheckCircle className="w-3 h-3" />
        <span className="text-xs font-medium">Valid</span>
      </button>
    );
  }

  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2 px-2 py-1 rounded bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
    >
      {errorCount > 0 && (
        <div className="flex items-center gap-1">
          <AlertCircle className="w-3 h-3 text-red-500" />
          <span className="text-xs font-medium text-red-600 dark:text-red-400">
            {errorCount}
          </span>
        </div>
      )}
      {warningCount > 0 && (
        <div className="flex items-center gap-1">
          <AlertTriangle className="w-3 h-3 text-yellow-500" />
          <span className="text-xs font-medium text-yellow-600 dark:text-yellow-400">
            {warningCount}
          </span>
        </div>
      )}
      {infoCount > 0 && (
        <div className="flex items-center gap-1">
          <Info className="w-3 h-3 text-blue-500" />
          <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
            {infoCount}
          </span>
        </div>
      )}
    </button>
  );
}
