/**
import { Cast, Scan } from 'lucide-react';

 * React Hook for Font Face Generator
 *
 * Provides easy integration of the FontFaceGenerator in React components.
 * Handles font loading, error handling, and state management.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { FontFaceGenerator, MappedFontEntry } from '@/lib/font-face-generator';

/**
 * Font generation state
 */
export interface FontGenerationState {
  loading: boolean;
  error: Error | null;
  css: string | null;
  metadata: Record<string, any> | null;
  fontFamilies: string[];
  mappedEntries: MappedFontEntry[];
}

/**
 * Hook configuration
 */
export interface UseFontFaceGeneratorConfig {
  fontDirectory: string;
  htmlContent?: string;
  autoLoad?: boolean;
  injectCSS?: boolean;
}

/**
 * useLocalFonts Hook
 *
 * Generates and manages @font-face CSS declarations for local fonts.
 *
 * @example
 * ```typescript
 * const { css, loading, error, fontFamilies } = useLocalFonts({
 *   fontDirectory: '/fonts',
 *   htmlContent: htmlString,
 *   autoLoad: true,
 *   injectCSS: true
 * });
 *
 * if (loading) return <div>Loading fonts...</div>;
 * if (error) return <div>Error: {error.message}</div>;
 *
 * return <div style={{ fontFamily: fontFamilies[0] }}>Content</div>;
 * ```
 */
export function useLocalFonts(config: UseFontFaceGeneratorConfig) {
  const [state, setState] = useState<FontGenerationState>({
    loading: config.autoLoad !== false,
    error: null,
    css: null,
    metadata: null,
    fontFamilies: [],
    mappedEntries: [],
  });

  const generatorRef = useRef<FontFaceGenerator | null>(null);
  const styleElementRef = useRef<HTMLStyleElement | null>(null);

  // Initialize generator
  useEffect(() => {
    if (!generatorRef.current) {
      generatorRef.current = new FontFaceGenerator(config.fontDirectory);
    }
  }, [config.fontDirectory]);

  // Generate fonts
  const generateFonts = useCallback(async (htmlContent?: string) => {
    if (!generatorRef.current || !htmlContent) {
      return;
    }

    setState((prev) => ({ ...prev, loading: true, error: null }));

    try {
      const result = await generatorRef.current.generateComplete(htmlContent);

      setState((prev) => ({
        ...prev,
        css: result.css,
        metadata: JSON.parse(result.metadata),
        fontFamilies: result.fontFamilies,
        loading: false,
      }));

      // Scan for mapped entries
      const fontFiles = await generatorRef.current.scanFontDirectory();
      const metadata = generatorRef.current.parseGoogleFontsMetadata(htmlContent);
      const mappings = generatorRef.current.parseSourceMappings(htmlContent);
      const mappedEntries = generatorRef.current.matchMetadataToFiles(metadata, mappings);

      setState((prev) => ({
        ...prev,
        mappedEntries,
      }));
    } catch (error) {
      setState((prev) => ({
        ...prev,
        error: error instanceof Error ? error : new Error('Unknown error'),
        loading: false,
      }));
    }
  }, []);

  // Auto-load fonts if config provides content
  useEffect(() => {
    if (config.autoLoad !== false && config.htmlContent) {
      generateFonts(config.htmlContent);
    }
  }, [config.htmlContent, config.autoLoad, generateFonts]);

  // Inject CSS into document if requested
  useEffect(() => {
    if (config.injectCSS && state.css && !styleElementRef.current) {
      const style = document.createElement('style');
      style.setAttribute('data-source', 'font-face-generator');
      style.textContent = state.css;
      document.head.appendChild(style);
      styleElementRef.current = style;

      return () => {
        if (styleElementRef.current) {
          styleElementRef.current.remove();
          styleElementRef.current = null;
        }
      };
    }
  }, [state.css, config.injectCSS]);

  return {
    ...state,
    generateFonts,
  };
}

/**
 * useFontPreload Hook
 *
 * Preloads fonts for better performance.
 * Must be called after fonts are generated.
 *
 * @example
 * ```typescript
 * const { css, fontFamilies } = useLocalFonts({ ... });
 * useFontPreload(fontFamilies);
 * ```
 */
export function useFontPreload(fontFamilies: string[]) {
  useEffect(() => {
    if (fontFamilies.length === 0) {
      return;
    }

    fontFamilies.forEach((family, index) => {
      const link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'font';
      link.type = 'font/woff2';

      // Convert family name to filename
      const fontFile = family
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9-]/g, '');
      link.href = `/fonts/${fontFile}.woff2`;

      link.crossOrigin = 'anonymous';
      link.setAttribute('data-font-preload', family);

      document.head.appendChild(link);
    });
  }, [fontFamilies]);
}

/**
 * useFontFamilyCSS Hook
 *
 * Generates CSS variable declarations for font families.
 *
 * @example
 * ```typescript
 * const { css, variables } = useFontFamilyCSS(['DM Sans', 'Inter']);
 *
 * // Use in inline style
 * <div style={{ fontFamily: variables['DM Sans'] }}>Text</div>
 * ```
 */
export function useFontFamilyCSS(fontFamilies: string[]) {
  const [css, setCss] = useState<string>('');
  const [variables, setVariables] = useState<Record<string, string>>({});

  useEffect(() => {
    if (fontFamilies.length === 0) {
      return;
    }

    const vars: Record<string, string> = {};
    const cssLines: string[] = [':root {'];

    fontFamilies.forEach((family) => {
      const varName = family
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9-]/g, '');

      const varValue = `var(--font-${varName})`;
      vars[family] = varValue;
      cssLines.push(`  --font-${varName}: '${family}', sans-serif;`);
    });

    cssLines.push('}');

    setCss(cssLines.join('\n'));
    setVariables(vars);
  }, [fontFamilies]);

  return { css, variables };
}

/**
 * useFontMetadata Hook
 *
 * Provides access to font metadata and statistics.
 */
export function useFontMetadata(metadata: Record<string, any> | null) {
  const [stats, setStats] = useState<{
    totalFonts: number;
    uniqueFamilies: number;
    totalFileSize: number;
    averageFileSize: number;
    fontWeights: Set<number>;
    fontStyles: Set<string>;
  } | null>(null);

  useEffect(() => {
    if (!metadata?.fonts) {
      return;
    }

    const fonts = metadata.fonts as Array<{
      fontWeight: number;
      fontStyle: string;
      fileSize: number;
    }>;

    const uniqueFamilies = new Set(metadata.fonts?.map((f: any) => f.fontFamily) || []).size;

    const totalFileSize = fonts.reduce((sum, f) => sum + (f.fileSize || 0), 0);
    const averageFileSize = totalFileSize / fonts.length;

    const fontWeights = new Set(fonts.map((f) => f.fontWeight));
    const fontStyles = new Set(fonts.map((f) => f.fontStyle));

    setStats({
      totalFonts: fonts.length,
      uniqueFamilies,
      totalFileSize,
      averageFileSize,
      fontWeights,
      fontStyles,
    });
  }, [metadata]);

  return stats;
}

/**
 * useFontSelector Hook
 *
 * Manages font selection and provides type-safe font utilities.
 *
 * @example
 * ```typescript
 * const { selectedFont, availableFonts, setFont } = useFontSelector(fontFamilies);
 *
 * <select value={selectedFont} onChange={e => setFont(e.target.value)}>
 *   {availableFonts.map(font => (
 *     <option key={font} value={font}>{font}</option>
 *   ))}
 * </select>
 * ```
 */
export function useFontSelector(availableFonts: string[], defaultFont?: string) {
  const [selectedFont, setSelectedFont] = useState<string>(
    defaultFont || availableFonts[0] || 'sans-serif'
  );

  const setFont = useCallback(
    (font: string) => {
      if (availableFonts.includes(font)) {
        setSelectedFont(font);
      }
    },
    [availableFonts]
  );

  return {
    selectedFont,
    setFont,
    availableFonts,
    isValid: availableFonts.includes(selectedFont),
  };
}

/**
 * useFontLoadingObserver Hook
 *
 * Monitors font loading progress and provides visual feedback.
 */
export function useFontLoadingObserver(fontFamilies: string[]) {
  const [loadedFonts, setLoadedFonts] = useState<Set<string>>(new Set());
  const [loadingProgress, setLoadingProgress] = useState<number>(0);

  useEffect(() => {
    if (fontFamilies.length === 0) {
      return;
    }

    let loaded = 0;

    const handleEntries = (list: PerformanceObserverEntryList) => {
      const entries = list.getEntries();
      entries.forEach((entry) => {
        // Cast to PerformanceResourceTiming to access initiatorType
        const resourceEntry = entry as PerformanceResourceTiming;
        if (resourceEntry.initiatorType === 'link' && resourceEntry.name.includes('font')) {
          // Find which font was loaded
          fontFamilies.forEach((family) => {
            const fontFile = family.toLowerCase().replace(/\s+/g, '-');
            if (resourceEntry.name.includes(fontFile)) {
              setLoadedFonts((prev) => new Set([...prev, family]));
              loaded++;
              setLoadingProgress(Math.round((loaded / fontFamilies.length) * 100));
            }
          });
        }
      });
    };

    // Use performance observer if available
    if (typeof PerformanceObserver !== 'undefined') {
      const perfObserver = new PerformanceObserver(handleEntries);
      try {
        perfObserver.observe({ entryTypes: ['resource'] });
      } catch {
        // PerformanceObserver not fully supported
      }

      return () => {
        perfObserver.disconnect();
      };
    }
  }, [fontFamilies]);

  return {
    loadedFonts,
    loadingProgress,
    isComplete: loadingProgress === 100,
  };
}

/**
 * Convenience hook combining all font features
 */
export function useFontSystem(config: UseFontFaceGeneratorConfig) {
  const fonts = useLocalFonts(config);
  // [NCO Fix] useFontPreload must be called at top level, not in callback
  const preloadResult = useFontPreload(fonts.fontFamilies);
  const { css: fontVariablesCSS, variables } = useFontFamilyCSS(fonts.fontFamilies);
  const metadata = useFontMetadata(fonts.metadata);
  const selector = useFontSelector(fonts.fontFamilies);
  const observer = useFontLoadingObserver(fonts.fontFamilies);

  useEffect(() => {
    // Preload is now handled by useFontPreload hook above
    // The hook internally manages font preloading
  }, [fonts.fontFamilies, preloadResult]);

  return {
    // Font generation
    ...fonts,

    // Font utilities
    fontVariablesCSS,
    fontVariables: variables,

    // Metadata
    stats: metadata,

    // Selection
    ...selector,

    // Loading
    ...observer,
  };
}
