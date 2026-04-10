/**
 * Symbols System - Unified Export
 * @Symbols reference system for Antigravity-NCO
 */

// Internal imports for SymbolHandlerManager
import { SymbolType as SymbolTypeEnum, type ParsedSymbol as ParsedSymbolType } from './symbol-parser';
import { FileHandler as FileHandlerClass } from './handlers/file-handler';
import { FolderHandler as FolderHandlerClass } from './handlers/folder-handler';
import { WebHandler as WebHandlerClass } from './handlers/web-handler';
import { DocsHandler as DocsHandlerClass } from './handlers/docs-handler';
import { GitHandler as GitHandlerClass } from './handlers/git-handler';
import { AgentHandler as AgentHandlerClass } from './handlers/agent-handler';

// Parser exports
export {
  parseSymbols,
  extractSymbolsByType,
  hasSymbols,
  validateSymbol,
  getSupportedSymbols,
  formatSymbol,
  isAgentSymbol,
  SymbolType,
  type ParsedSymbol,
  type ParseResult,
} from './symbol-parser';

// Handler exports
export { FileHandler, type FileHandlerResult, type FileContent } from './handlers/file-handler';
export {
  FolderHandler,
  type FolderHandlerResult,
  type FileTreeNode,
  type FolderListOptions,
} from './handlers/folder-handler';
export {
  WebHandler,
  type WebHandlerResult,
  type WebSearchResult,
  type SearchCache,
} from './handlers/web-handler';
export {
  DocsHandler,
  DocsSource,
  type DocsHandlerResult,
  type DocsSearchResult,
} from './handlers/docs-handler';
export {
  GitHandler,
  GitCommandType,
  type GitHandlerResult,
  type GitFormattedOutput,
} from './handlers/git-handler';
export {
  AgentHandler,
  AgentType,
  type AgentHandlerResult,
  type AgentState,
  type AgentRouteResult,
} from './handlers/agent-handler';

/**
 * Symbol Handler Manager
 * Unified interface to handle all symbol types
 */
export class SymbolHandlerManager {
  private fileHandler: FileHandlerClass;
  private folderHandler: FolderHandlerClass;
  private webHandler: WebHandlerClass;
  private docsHandler: DocsHandlerClass;
  private gitHandler: GitHandlerClass;
  private agentHandler: AgentHandlerClass;

  constructor(apiBaseUrl: string = '/api') {
    this.fileHandler = new FileHandlerClass(apiBaseUrl);
    this.folderHandler = new FolderHandlerClass(apiBaseUrl);
    this.webHandler = new WebHandlerClass(apiBaseUrl);
    this.docsHandler = new DocsHandlerClass(apiBaseUrl);
    this.gitHandler = new GitHandlerClass(apiBaseUrl);
    this.agentHandler = new AgentHandlerClass(apiBaseUrl);
  }

  /**
   * Handle any symbol type
   */
  async handleSymbol(symbol: ParsedSymbolType): Promise<any> {
    switch (symbol.type) {
      case SymbolTypeEnum.FILE:
        return await this.fileHandler.handle(symbol);
      case SymbolTypeEnum.FOLDER:
        return await this.folderHandler.handle(symbol);
      case SymbolTypeEnum.WEB:
        return await this.webHandler.handle(symbol);
      case SymbolTypeEnum.DOCS:
        return await this.docsHandler.handle(symbol);
      case SymbolTypeEnum.GIT:
        return await this.gitHandler.handle(symbol);
      case SymbolTypeEnum.CLAUDE:
      case SymbolTypeEnum.GEMINI:
      case SymbolTypeEnum.CODEX:
        return await this.agentHandler.handle(symbol);
      default:
        return {
          success: false,
          error: `Unsupported symbol type: ${symbol.type}`,
        };
    }
  }

  /**
   * Get specific handler
   */
  getFileHandler(): FileHandlerClass {
    return this.fileHandler;
  }

  getFolderHandler(): FolderHandlerClass {
    return this.folderHandler;
  }

  getWebHandler(): WebHandlerClass {
    return this.webHandler;
  }

  getDocsHandler(): DocsHandlerClass {
    return this.docsHandler;
  }

  getGitHandler(): GitHandlerClass {
    return this.gitHandler;
  }

  getAgentHandler(): AgentHandlerClass {
    return this.agentHandler;
  }
}
