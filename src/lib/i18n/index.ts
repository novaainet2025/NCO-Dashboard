/**
 * NCO Dashboard i18n (Internationalization) System
 *
 * Supports: English (en), Korean (ko)
 * AI names and technical terms remain unchanged
 *
 * Translations split into separate files for maintainability:
 * - locales/en.ts - English translations
 * - locales/ko.ts - Korean translations
 */

import React, { createContext, useContext, useState, useEffect, useCallback, type JSX } from 'react';
import { en, ko, type TranslationStrings } from './locales';

// Supported languages
export type Language = 'en' | 'ko';

export const LANGUAGES: { code: Language; name: string; flag: string }[] = [
  { code: 'en', name: 'English', flag: '🇺🇸' },
  { code: 'ko', name: '한국어', flag: '🇰🇷' },
];

// Translation keys type - string for flexibility with dynamic keys
export type TranslationKey = string;

// All translations
export const translations = { en, ko } as const;

// i18n Context
interface I18nContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextType | null>(null);

// Storage key
const LANGUAGE_STORAGE_KEY = 'nco-dashboard-language';

// Get initial language from storage or browser
function getInitialLanguage(): Language {
  if (typeof window !== 'undefined') {
    const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (stored === 'en' || stored === 'ko') {
      return stored;
    }
    // Check browser language
    const browserLang = navigator.language.toLowerCase();
    if (browserLang.startsWith('ko')) {
      return 'ko';
    }
  }
  return 'en';
}

// Provider component
export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>(getInitialLanguage);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    // Update document lang attribute
    document.documentElement.lang = lang;
  }, []);

  // Translation function with parameter support
  const t = useCallback((key: TranslationKey, params?: Record<string, string | number>): string => {
    let text = translations[language][key] || translations.en[key] || key;

    // Replace parameters like {count}, {total}
    if (params) {
      Object.entries(params).forEach(([paramKey, value]) => {
        text = text.replace(new RegExp(`\\{${paramKey}\\}`, 'g'), String(value));
      });
    }

    return text;
  }, [language]);

  // Set initial document language
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const value = React.useMemo(() => ({ language, setLanguage, t }), [language, setLanguage, t]);

  return React.createElement(I18nContext.Provider, { value }, children);
}

// Hook to use i18n
export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return context;
}

// Shorthand hook for translation only
export function useTranslation() {
  const { t, language } = useI18n();
  return { t, language };
}

/**
 * T Component - Inline translation component for JSX
 * Usage: <T k="common.loading" /> or <T k="dashboard.tasksRunning" params={{ count: 5 }} />
 */
interface TProps {
  k: TranslationKey;
  params?: Record<string, string | number>;
  className?: string;
  as?: keyof JSX.IntrinsicElements;
}

export function T({ k, params, className, as: Component = 'span' }: TProps) {
  const { t } = useI18n();
  return React.createElement(Component, { className }, t(k, params));
}

/**
 * Higher-Order Component to inject translation function
 * Usage: export default withI18n(MyComponent);
 */
export function withI18n<P extends object>(
  WrappedComponent: React.ComponentType<P & { t: (key: TranslationKey, params?: Record<string, string | number>) => string; language: Language }>
) {
  const displayName = WrappedComponent.displayName || WrappedComponent.name || 'Component';

  const ComponentWithI18n = (props: P) => {
    const { t, language } = useI18n();
    return React.createElement(WrappedComponent, { ...props, t, language });
  };

  ComponentWithI18n.displayName = `withI18n(${displayName})`;
  return ComponentWithI18n;
}

/**
 * Development-only helper to check if a translation key exists
 * Returns the key itself if missing (for easy identification in UI)
 */
export function checkTranslationKey(key: unknown): key is TranslationKey {
  return typeof key === 'string' && key in translations.en;
}

/**
 * Get all available translation keys (useful for autocomplete/validation)
 */
export function getTranslationKeys(): TranslationKey[] {
  return Object.keys(translations.en) as TranslationKey[];
}

export default { I18nProvider, useI18n, useTranslation, translations, LANGUAGES, T, withI18n };
