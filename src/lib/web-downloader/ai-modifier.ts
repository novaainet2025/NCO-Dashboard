/**
import { Check, Combine, Framer, Image, Replace } from 'lucide-react';

 * NCO Web Downloader Phase 9: AI-Based Auto Modification System
 *
 * Features:
 * - Badge removal (Webflow "Made in Webflow", Framer badges, etc.)
 * - Logo batch replacement (replace all logo images)
 * - Text batch transformation (AI translation/conversion with context)
 * - Theme changing (e.g., headphone site → cooking site)
 *   - Related image replacement (AI image generation or alternatives)
 *   - Text topic transformation
 *   - Color scheme changes
 * - Natural language command interface
 *
 * @example
 * ```ts
 * const modifier = new AIModifier();
 *
 * // Remove badges
 * await modifier.processCommand('Webflow 뱃지 삭제', downloadDir);
 *
 * // Replace logos
 * await modifier.processCommand('모든 로고를 logo.png로 변경', downloadDir);
 *
 * // Change theme
 * await modifier.processCommand('이 사이트를 요리 관련 사이트로 변경', downloadDir);
 * ```
 */

import { ncoClient } from '../nco-client';
import type { AIProvider } from '../../types/ai-provider';
import * as cheerio from 'cheerio';
import type { Element } from 'domhandler';
import { promises as fs } from 'fs';
import path from 'path';

import { systemLogger } from '../logger';
// ============================================
// Types
// ============================================

export interface ModificationCommand {
  type: 'badge-removal' | 'logo-replacement' | 'text-transformation' | 'theme-change' | 'custom';
  target: string;
  params: Record<string, unknown>;
  description: string;
}

export interface ModificationResult {
  success: boolean;
  filesModified: number;
  changes: ModificationChange[];
  errors: string[];
  warnings: string[];
  confidence: number;
}

export interface ModificationChange {
  file: string;
  type: string;
  description: string;
  before?: string;
  after?: string;
}

export interface BadgePattern {
  selector: string;
  text?: RegExp;
  href?: RegExp;
  class?: RegExp;
  id?: RegExp;
  src?: RegExp;
}

export interface ThemeChangeRequest {
  fromTheme: string;
  toTheme: string;
  includeImages: boolean;
  includeColors: boolean;
  includeText: boolean;
}

export interface ColorScheme {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  text: string;
}

// ============================================
// AI Command Parser
// ============================================

export class AICommandParser {
  private aiProvider: AIProvider = 'gemini'; // Fast and good for text analysis

  constructor(aiProvider?: AIProvider) {
    if (aiProvider) {
      this.aiProvider = aiProvider;
    }
  }

  /**
   * Parse natural language command into structured modification command
   */
  async parse(command: string): Promise<ModificationCommand> {
    const prompt = `다음 명령어를 분석하여 JSON 형식으로 변환해주세요:

명령어: "${command}"

응답 형식 (반드시 JSON만 반환):
{
  "type": "badge-removal" | "logo-replacement" | "text-transformation" | "theme-change" | "custom",
  "target": "대상 (예: Webflow, logo, 전체)",
  "params": {
    // type에 따른 추가 파라미터
    // badge-removal: { "badgeType": "webflow" | "framer" | "all" }
    // logo-replacement: { "logoPath": "logo.png" }
    // text-transformation: { "from": "원문", "to": "번역문" }
    // theme-change: { "fromTheme": "이어폰", "toTheme": "요리" }
  },
  "description": "수행할 작업 설명"
}`;

    try {
      const task = await ncoClient.submitTask({
        ai: this.aiProvider,
        prompt,
        task_name: `Parse command: ${command.substring(0, 30)}`,
        metadata: { source: 'AI Modifier' },
      });

      const result = await ncoClient.waitForTask(task.taskId, this.aiProvider, {
        maxWaitTime: 30000,
      });

      if (result.status === 'failed' || !result.response) {
        throw new Error(result.error || 'Failed to parse command');
      }

      // Extract JSON from AI response
      const jsonMatch = result.response.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('AI did not return valid JSON');
      }

      return JSON.parse(jsonMatch[0]);
    } catch (error) {
      systemLogger.error('[AICommandParser] Failed to parse:', error);

      // Fallback: Simple pattern matching
      return this.fallbackParse(command);
    }
  }

  /**
   * Fallback parser using simple pattern matching
   */
  private fallbackParse(command: string): ModificationCommand {
    const lowerCommand = command.toLowerCase();

    // Badge removal patterns
    if (
      lowerCommand.includes('뱃지') &&
      (lowerCommand.includes('삭제') || lowerCommand.includes('제거'))
    ) {
      let badgeType: string = 'all';
      if (lowerCommand.includes('webflow')) badgeType = 'webflow';
      else if (lowerCommand.includes('framer')) badgeType = 'framer';

      return {
        type: 'badge-removal',
        target: badgeType,
        params: { badgeType },
        description: `Remove ${badgeType} badges`,
      };
    }

    // Logo replacement patterns
    if (lowerCommand.includes('로고') && lowerCommand.includes('변경')) {
      const logoPathMatch = command.match(/(['"]?)([^'"]+\.(?:png|jpg|jpeg|svg))\1/i);
      const logoPath = logoPathMatch ? logoPathMatch[2] : 'logo.png';

      return {
        type: 'logo-replacement',
        target: 'all-logos',
        params: { logoPath },
        description: `Replace all logos with ${logoPath}`,
      };
    }

    // Theme change patterns
    if (lowerCommand.includes('사이트') && lowerCommand.includes('변경')) {
      const themeMatch = command.match(/([가-힣a-z]+)\s*(?:관련\s*)?사이트/gi);
      const toTheme =
        themeMatch && themeMatch.length > 0
          ? themeMatch[themeMatch.length - 1].replace(/사이트|관련/g, '').trim()
          : 'general';

      return {
        type: 'theme-change',
        target: 'full-site',
        params: {
          fromTheme: 'current',
          toTheme,
          includeImages: true,
          includeColors: true,
          includeText: true,
        },
        description: `Change site theme to ${toTheme}`,
      };
    }

    // Default: custom command
    return {
      type: 'custom',
      target: 'unknown',
      params: {},
      description: command,
    };
  }
}

// ============================================
// Badge Remover
// ============================================

export class BadgeRemover {
  private predefinedPatterns: Record<string, BadgePattern[]> = {
    webflow: [
      { selector: 'a[href*="webflow.com"]', text: /made\s+in\s+webflow/i },
      { selector: '.w-webflow-badge', class: /w-webflow-badge/ },
      { selector: '[class*="webflow"]', text: /webflow/i },
      { selector: 'img[alt*="webflow"]' },
      { selector: 'img[src*="badge"]', src: /webflow/i },
    ],
    framer: [
      { selector: 'a[href*="framer.com"]', text: /framer/i },
      { selector: '[data-framer-badge]' },
      { selector: 'img[alt*="framer"]' },
    ],
    all: [], // Will be combined
  };

  constructor() {
    // Combine all patterns for 'all' type
    this.predefinedPatterns.all = [
      ...this.predefinedPatterns.webflow,
      ...this.predefinedPatterns.framer,
    ];
  }

  /**
   * Remove badges from HTML content
   */
  async removeBadges(
    htmlContent: string,
    badgeType: string = 'all'
  ): Promise<{
    html: string;
    removed: number;
    changes: ModificationChange[];
  }> {
    const $ = cheerio.load(htmlContent);
    const patterns = this.predefinedPatterns[badgeType] || this.predefinedPatterns.all;
    const changes: ModificationChange[] = [];
    let removed = 0;

    for (const pattern of patterns) {
      const elements = $(pattern.selector);

      elements.each((_, elem) => {
        const $elem = $(elem);
        let shouldRemove = false;
        const elementHtml = $.html(elem);

        // Check text pattern
        if (pattern.text && pattern.text.test($elem.text())) {
          shouldRemove = true;
        }

        // Check href pattern
        if (pattern.href && pattern.href.test($elem.attr('href') || '')) {
          shouldRemove = true;
        }

        // Check class pattern
        if (pattern.class && pattern.class.test($elem.attr('class') || '')) {
          shouldRemove = true;
        }

        // Check id pattern
        if (pattern.id && pattern.id.test($elem.attr('id') || '')) {
          shouldRemove = true;
        }

        // If selector-only pattern, remove immediately
        if (!pattern.text && !pattern.href && !pattern.class && !pattern.id) {
          shouldRemove = true;
        }

        if (shouldRemove) {
          $elem.remove();
          removed++;
          changes.push({
            file: '',
            type: 'badge-removal',
            description: `Removed ${badgeType} badge`,
            before: elementHtml.substring(0, 100),
            after: '',
          });
        }
      });
    }

    return {
      html: $.html(),
      removed,
      changes,
    };
  }
}

// ============================================
// Logo Replacer
// ============================================

export class LogoReplacer {
  private logoSelectors = [
    'img[alt*="logo" i]',
    'img[src*="logo" i]',
    'img[class*="logo" i]',
    'img[id*="logo" i]',
    '.logo img',
    '#logo img',
    'header img',
    'nav img',
  ];

  /**
   * Replace all logo images
   */
  async replaceLogos(
    htmlContent: string,
    newLogoPath: string
  ): Promise<{
    html: string;
    replaced: number;
    changes: ModificationChange[];
  }> {
    const $ = cheerio.load(htmlContent);
    const changes: ModificationChange[] = [];
    let replaced = 0;
    const processedElements = new Set<string>();

    for (const selector of this.logoSelectors) {
      const elements = $(selector);

      elements.each((_, elem) => {
        const $elem = $(elem);
        const oldSrc = $elem.attr('src') || '';

        // Avoid processing same element twice
        const elemId = $.html(elem);
        if (processedElements.has(elemId)) return;
        processedElements.add(elemId);

        // Skip if already the target logo
        if (oldSrc.includes(newLogoPath)) return;

        // Check if it's likely a logo based on size or position
        const width = parseInt($elem.attr('width') || '0');
        const height = parseInt($elem.attr('height') || '0');
        const isSmallImage = width > 0 && width < 300 && height > 0 && height < 150;
        const hasLogoIndicator =
          oldSrc.toLowerCase().includes('logo') ||
          ($elem.attr('alt') || '').toLowerCase().includes('logo') ||
          ($elem.attr('class') || '').toLowerCase().includes('logo');

        if (isSmallImage || hasLogoIndicator) {
          $elem.attr('src', newLogoPath);
          replaced++;
          changes.push({
            file: '',
            type: 'logo-replacement',
            description: 'Replaced logo image',
            before: oldSrc,
            after: newLogoPath,
          });
        }
      });
    }

    return {
      html: $.html(),
      replaced,
      changes,
    };
  }
}

// ============================================
// Text Transformer
// ============================================

export class TextTransformer {
  private aiProvider: AIProvider = 'gemini';

  constructor(aiProvider?: AIProvider) {
    if (aiProvider) {
      this.aiProvider = aiProvider;
    }
  }

  /**
   * Transform text content with AI
   */
  async transformText(
    htmlContent: string,
    transformation: {
      type: 'translate' | 'rewrite' | 'theme-adapt';
      params: Record<string, string>;
    }
  ): Promise<{
    html: string;
    transformed: number;
    changes: ModificationChange[];
  }> {
    const $ = cheerio.load(htmlContent);
    const changes: ModificationChange[] = [];
    const transformed = 0;

    // Extract all text nodes
    const textElements = $('h1, h2, h3, h4, h5, h6, p, span, a, button, li').filter((_, elem) => {
      const $elem = $(elem);
      const text = $elem.text().trim();
      return text.length > 0 && text.length < 500; // Reasonable text length
    });

    const batchSize = 10;
    const batches: string[] = [];
    const elementsMap: Record<number, cheerio.Cheerio<Element>> = {};

    textElements.each((index, elem) => {
      const $elem = $(elem);
      const text = $elem.text().trim();
      batches.push(text);
      elementsMap[index] = $elem;
    });

    // Process in batches for efficiency
    for (let i = 0; i < batches.length; i += batchSize) {
      const batch = batches.slice(i, i + batchSize);
      const transformed = await this.transformBatch(batch, transformation);

      for (let j = 0; j < transformed.length; j++) {
        const index = i + j;
        const $elem = elementsMap[index];
        const originalText = batch[j];
        const newText = transformed[j];

        if (newText && newText !== originalText) {
          // Replace only the text content, preserve HTML structure
          $elem.text(newText);

          changes.push({
            file: '',
            type: 'text-transformation',
            description: `${transformation.type}: ${originalText.substring(0, 50)}...`,
            before: originalText,
            after: newText,
          });
        }
      }
    }

    return {
      html: $.html(),
      transformed: changes.length,
      changes,
    };
  }

  /**
   * Transform a batch of text using AI
   */
  private async transformBatch(
    texts: string[],
    transformation: { type: string; params: Record<string, string> }
  ): Promise<string[]> {
    let prompt = '';

    switch (transformation.type) {
      case 'translate':
        prompt = `다음 텍스트들을 ${transformation.params.targetLanguage || '영어'}로 번역해주세요. 각 줄을 독립적으로 번역하고, 줄 수를 유지해주세요.\n\n${texts.join('\n')}`;
        break;
      case 'theme-adapt':
        prompt = `다음 텍스트들을 "${transformation.params.toTheme}" 주제에 맞게 변경해주세요. 원래 의미를 유지하되 주제에 맞는 단어로 교체하세요. 각 줄을 독립적으로 변경하고, 줄 수를 유지해주세요.\n\n${texts.join('\n')}`;
        break;
      case 'rewrite':
        prompt = `다음 텍스트들을 ${transformation.params.tone || '자연스럽게'} 다시 작성해주세요. 각 줄을 독립적으로 변경하고, 줄 수를 유지해주세요.\n\n${texts.join('\n')}`;
        break;
      default:
        return texts;
    }

    try {
      const task = await ncoClient.submitTask({
        ai: this.aiProvider,
        prompt,
        task_name: `Transform ${texts.length} texts`,
        metadata: { source: 'Text Transformer' },
      });

      const result = await ncoClient.waitForTask(task.taskId, this.aiProvider, {
        maxWaitTime: 60000,
      });

      if (result.status === 'failed' || !result.response) {
        systemLogger.warn('[TextTransformer] AI transformation failed, returning original');
        return texts;
      }

      // Parse response - expect line-by-line output
      const lines = result.response
        .trim()
        .split('\n')
        .filter((line) => line.trim());

      // Return transformed texts or original if count doesn't match
      return lines.length === texts.length ? lines : texts;
    } catch (error) {
      systemLogger.error('[TextTransformer] Error:', error);
      return texts;
    }
  }
}

// ============================================
// Theme Changer
// ============================================

export class ThemeChanger {
  private textTransformer: TextTransformer;
  private logoReplacer: LogoReplacer;
  private aiProvider: AIProvider = 'gemini';

  constructor(aiProvider?: AIProvider) {
    this.aiProvider = aiProvider || 'gemini';
    this.textTransformer = new TextTransformer(this.aiProvider);
    this.logoReplacer = new LogoReplacer();
  }

  /**
   * Change theme of entire site
   */
  async changeTheme(
    htmlContent: string,
    request: ThemeChangeRequest
  ): Promise<{
    html: string;
    changes: ModificationChange[];
  }> {
    let $ = cheerio.load(htmlContent);
    const allChanges: ModificationChange[] = [];

    // 1. Text transformation (theme-adapted)
    if (request.includeText) {
      const textResult = await this.textTransformer.transformText(htmlContent, {
        type: 'theme-adapt',
        params: {
          fromTheme: request.fromTheme,
          toTheme: request.toTheme,
        },
      });

      $ = cheerio.load(textResult.html);
      allChanges.push(...textResult.changes);
    }

    // 2. Color scheme changes
    if (request.includeColors) {
      const colorScheme = await this.generateColorScheme(request.toTheme);
      const colorChanges = await this.applyColorScheme($.html(), colorScheme);

      $ = cheerio.load(colorChanges.html);
      allChanges.push(...colorChanges.changes);
    }

    // 3. Image replacements (placeholder for now)
    if (request.includeImages) {
      const imageChanges = await this.replaceThemeImages($.html(), request.toTheme);

      $ = cheerio.load(imageChanges.html);
      allChanges.push(...imageChanges.changes);
    }

    return {
      html: $.html(),
      changes: allChanges,
    };
  }

  /**
   * Generate color scheme for theme using AI
   */
  private async generateColorScheme(theme: string): Promise<ColorScheme> {
    const prompt = `"${theme}" 주제에 어울리는 웹사이트 색상 구성을 JSON 형식으로 생성해주세요:

{
  "primary": "#RRGGBB",
  "secondary": "#RRGGBB",
  "accent": "#RRGGBB",
  "background": "#RRGGBB",
  "text": "#RRGGBB"
}

반드시 HEX 컬러 코드만 사용하세요.`;

    try {
      const task = await ncoClient.submitTask({
        ai: this.aiProvider,
        prompt,
        task_name: `Generate color scheme: ${theme}`,
        metadata: { source: 'Theme Changer' },
      });

      const result = await ncoClient.waitForTask(task.taskId, this.aiProvider, {
        maxWaitTime: 30000,
      });

      if (result.status === 'failed' || !result.response) {
        throw new Error('Failed to generate color scheme');
      }

      const jsonMatch = result.response.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No valid JSON in response');
      }

      return JSON.parse(jsonMatch[0]);
    } catch (error) {
      systemLogger.error('[ThemeChanger] Failed to generate color scheme:', error);

      // Fallback: Default neutral scheme
      return {
        primary: '#3B82F6',
        secondary: '#10B981',
        accent: '#F59E0B',
        background: '#FFFFFF',
        text: '#1F2937',
      };
    }
  }

  /**
   * Apply color scheme to HTML/CSS
   */
  private async applyColorScheme(
    htmlContent: string,
    colors: ColorScheme
  ): Promise<{
    html: string;
    changes: ModificationChange[];
  }> {
    const $ = cheerio.load(htmlContent);
    const changes: ModificationChange[] = [];

    // Find and modify style tags
    $('style').each((_, elem) => {
      const $elem = $(elem);
      let css = $elem.html() || '';
      const originalCss = css;

      // Replace color values (simple regex-based replacement)
      // This is a basic implementation - a full CSS parser would be better
      const colorPatterns = [
        { pattern: /#[0-9A-Fa-f]{6}/g, name: 'primary' },
        { pattern: /rgb\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\)/g, name: 'secondary' },
      ];

      // Replace primary colors
      css = css.replace(/#[0-9A-Fa-f]{6}/g, (match) => {
        // Simple heuristic: replace based on brightness
        const brightness =
          parseInt(match.slice(1, 3), 16) +
          parseInt(match.slice(3, 5), 16) +
          parseInt(match.slice(5, 7), 16);

        if (brightness < 100) return colors.text;
        if (brightness > 650) return colors.background;
        return colors.primary;
      });

      if (css !== originalCss) {
        $elem.html(css);
        changes.push({
          file: '',
          type: 'color-scheme',
          description: 'Applied new color scheme to CSS',
        });
      }
    });

    // Modify inline styles
    $('[style]').each((_, elem) => {
      const $elem = $(elem);
      const style = $elem.attr('style') || '';
      const newStyle = style.replace(/#[0-9A-Fa-f]{6}/g, colors.primary);

      if (newStyle !== style) {
        $elem.attr('style', newStyle);
        changes.push({
          file: '',
          type: 'color-scheme',
          description: 'Applied color to inline style',
        });
      }
    });

    return {
      html: $.html(),
      changes,
    };
  }

  /**
   * Replace theme-specific images (placeholder)
   */
  private async replaceThemeImages(
    htmlContent: string,
    theme: string
  ): Promise<{
    html: string;
    changes: ModificationChange[];
  }> {
    // TODO: Implement AI image generation or Unsplash API integration
    // For now, just mark images that should be replaced
    const $ = cheerio.load(htmlContent);
    const changes: ModificationChange[] = [];

    $('img').each((_, elem) => {
      const $elem = $(elem);
      const src = $elem.attr('src') || '';

      // Add data attribute to mark for replacement
      if (!src.includes('logo') && !src.includes('icon')) {
        $elem.attr('data-theme-image', theme);
        changes.push({
          file: '',
          type: 'image-placeholder',
          description: `Marked image for ${theme} theme replacement`,
          before: src,
        });
      }
    });

    return {
      html: $.html(),
      changes,
    };
  }
}

// ============================================
// Main AI Modifier
// ============================================

export class AIModifier {
  private commandParser: AICommandParser;
  private badgeRemover: BadgeRemover;
  private logoReplacer: LogoReplacer;
  private textTransformer: TextTransformer;
  private themeChanger: ThemeChanger;
  private aiProvider: AIProvider;

  constructor(aiProvider: AIProvider = 'gemini') {
    this.aiProvider = aiProvider;
    this.commandParser = new AICommandParser(aiProvider);
    this.badgeRemover = new BadgeRemover();
    this.logoReplacer = new LogoReplacer();
    this.textTransformer = new TextTransformer(aiProvider);
    this.themeChanger = new ThemeChanger(aiProvider);
  }

  /**
   * Process natural language command
   */
  async processCommand(command: string, targetDir: string): Promise<ModificationResult> {
    const result: ModificationResult = {
      success: false,
      filesModified: 0,
      changes: [],
      errors: [],
      warnings: [],
      confidence: 0,
    };

    try {
      // 1. Parse command
      const parsedCommand = await this.commandParser.parse(command);
      systemLogger.info('[AIModifier] Parsed command:', parsedCommand);

      // 2. Find HTML files
      const htmlFiles = await this.findHtmlFiles(targetDir);

      if (htmlFiles.length === 0) {
        result.errors.push('No HTML files found in target directory');
        return result;
      }

      // 3. Process each file
      for (const htmlFile of htmlFiles) {
        try {
          const fileResult = await this.processFile(htmlFile, parsedCommand);

          if (fileResult.modified) {
            result.filesModified++;
            result.changes.push(...fileResult.changes);
          }
        } catch (error) {
          result.errors.push(`Failed to process ${htmlFile}: ${error}`);
        }
      }

      result.success = result.filesModified > 0;
      result.confidence = this.calculateConfidence(result);

      return result;
    } catch (error) {
      result.errors.push(`Command processing failed: ${error}`);
      return result;
    }
  }

  /**
   * Process single HTML file
   */
  private async processFile(
    filePath: string,
    command: ModificationCommand
  ): Promise<{
    modified: boolean;
    changes: ModificationChange[];
  }> {
    const htmlContent = await fs.readFile(filePath, 'utf-8');
    let modifiedHtml = htmlContent;
    const changes: ModificationChange[] = [];

    switch (command.type) {
      case 'badge-removal': {
        const result = await this.badgeRemover.removeBadges(
          modifiedHtml,
          command.params.badgeType as string
        );
        modifiedHtml = result.html;
        changes.push(...result.changes.map((c) => ({ ...c, file: filePath })));
        break;
      }

      case 'logo-replacement': {
        const result = await this.logoReplacer.replaceLogos(
          modifiedHtml,
          command.params.logoPath as string
        );
        modifiedHtml = result.html;
        changes.push(...result.changes.map((c) => ({ ...c, file: filePath })));
        break;
      }

      case 'text-transformation': {
        const result = await this.textTransformer.transformText(modifiedHtml, {
          type:
            (command.params.transformType as 'translate' | 'rewrite' | 'theme-adapt') || 'rewrite',
          params: command.params as Record<string, string>,
        });
        modifiedHtml = result.html;
        changes.push(...result.changes.map((c) => ({ ...c, file: filePath })));
        break;
      }

      case 'theme-change': {
        const result = await this.themeChanger.changeTheme(modifiedHtml, {
          fromTheme: (command.params.fromTheme as string) || 'current',
          toTheme: (command.params.toTheme as string) || 'general',
          includeImages: command.params.includeImages !== false,
          includeColors: command.params.includeColors !== false,
          includeText: command.params.includeText !== false,
        });
        modifiedHtml = result.html;
        changes.push(...result.changes.map((c) => ({ ...c, file: filePath })));
        break;
      }

      default:
        return { modified: false, changes: [] };
    }

    // Write modified content back
    if (modifiedHtml !== htmlContent) {
      await fs.writeFile(filePath, modifiedHtml, 'utf-8');
      return { modified: true, changes };
    }

    return { modified: false, changes };
  }

  /**
   * Find all HTML files in directory
   */
  private async findHtmlFiles(dir: string): Promise<string[]> {
    const files: string[] = [];

    try {
      const entries = await fs.readdir(dir, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);

        if (entry.isDirectory()) {
          // Recursively search subdirectories
          const subFiles = await this.findHtmlFiles(fullPath);
          files.push(...subFiles);
        } else if (entry.isFile() && /\.html?$/i.test(entry.name)) {
          files.push(fullPath);
        }
      }
    } catch (error) {
      systemLogger.error('[AIModifier] Error reading directory:', error);
    }

    return files;
  }

  /**
   * Calculate confidence score
   */
  private calculateConfidence(result: ModificationResult): number {
    let confidence = 100;

    // Reduce confidence for errors
    confidence -= result.errors.length * 10;

    // Reduce confidence for warnings
    confidence -= result.warnings.length * 5;

    // Increase confidence for successful changes
    if (result.changes.length > 0) {
      confidence += Math.min(result.changes.length * 2, 20);
    }

    return Math.max(0, Math.min(100, confidence));
  }
}

// ============================================
// Export
// ============================================

export default AIModifier;
