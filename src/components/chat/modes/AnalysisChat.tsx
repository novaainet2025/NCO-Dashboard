import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Send, Globe, Loader2, Play, Layout, BookOpen, Database, FileCode, Download } from 'lucide-react';
import { MessageBubble } from '../shared/MessageBubble';
import type { ChatMessage } from '@/types/chat';
import type { AIProvider } from '@/lib/nco-client';
import AIComprehensiveAnalysisViewer from '../../web-downloader/AIComprehensiveAnalysisViewer';
import { enhancePromptWithRAG, checkRAGAvailability } from '@/lib/chat-rag-enhancer';
import { useChatMemory } from '@/hooks/useChatMemory';
import { performClientSideMigration } from '@/lib/web-downloader/migration-bridge';
import { generateNextJsProjectFiles, MigrationResult } from '@/lib/web-downloader/nextjs-migrator';

export const AnalysisChat: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showViewer, setShowViewer] = useState(false);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  
  // Migration state
  const [isMigrating, setIsMigrating] = useState(false);
  const [migrationResult, setMigrationResult] = useState<MigrationResult | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const lastSavedMessageIdRef = useRef<string | null>(null);

  // RAG state
  const [useRAG, setUseRAG] = useState(true);
  const [isRAGAvailable, setIsRAGAvailable] = useState(true);

  // RAG availability check
  useEffect(() => {
    checkRAGAvailability().then(setIsRAGAvailable);
  }, []);

  // Session Memory Integration
  const sessionId = useMemo(() => "analysis_default_opencode", []);

  const {
    addUserMessage: saveUserMessageToMemory,
    addAssistantMessage: saveAssistantMessageToMemory,
    stats: memoryStats,
  } = useChatMemory(sessionId, { autoLoad: true, maxMessages: 50 });

  // Auto-save messages to memory
  useEffect(() => {
    const lastMsg = messages[messages.length - 1];
    if (lastMsg && lastMsg.id !== lastSavedMessageIdRef.current) {
      lastSavedMessageIdRef.current = lastMsg.id;
      if (lastMsg.role === 'user') {
        saveUserMessageToMemory(lastMsg.content, { mode: 'analysis', url: lastMsg.content }).catch(() => {});
      } else if (lastMsg.role === 'assistant' && lastMsg.ai) {
        saveAssistantMessageToMemory(lastMsg.content, lastMsg.ai as AIProvider, { mode: 'analysis' }).catch(() => {});
      }
    }
  }, [messages, saveUserMessageToMemory, saveAssistantMessageToMemory]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (messages.length === 0) {
      setMessages([
        {
          id: 'intro',
          role: 'assistant',
          content: 'Hello! I am the AI Analysis Agent. Enter a URL to analyze its structure, components, and animations.',
          timestamp: Date.now(),
          workspaceId: 'default',
          ai: 'opencode'
        }
      ]);
    }
  }, []);

  const handleAnalyze = async (url: string) => {
    setIsLoading(true);
    setMigrationResult(null); // Reset migration

    // Enhance analysis prompt with RAG context if available
    let analysisContext = `Analyze this URL: ${url}`;
    if (useRAG && isRAGAvailable) {
      const { enhanced, ragUsed } = await enhancePromptWithRAG(`web analysis ${url}`);
      if (ragUsed) {
        analysisContext = enhanced;
      }
    }

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: `Analyze this URL: ${url}`,
      timestamp: Date.now(),
      workspaceId: 'default'
    };

    const systemMsg: ChatMessage = {
      id: `sys-${Date.now()}`,
      role: 'assistant',
      content: useRAG && isRAGAvailable ? 'Starting analysis with RAG context...' : 'Starting analysis task...',
      timestamp: Date.now() + 1,
      workspaceId: 'default',
      ai: 'opencode'
    };

    setMessages(prev => [...prev, userMsg, systemMsg]);

    try {
      const response = await fetch('/api/downloader/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url,
          options: {
            maxDepth: 0,
            extractAnimations: true,
            cleanFramerClasses: true,
            ragContext: useRAG && isRAGAvailable ? analysisContext : undefined
          }
        }),
      });

      if (!response.ok) throw new Error('Failed to start analysis');
      
      const data = await response.json();
      
      setMessages(prev => prev.map(m => 
        m.id === systemMsg.id 
          ? { ...m, content: 'Analysis complete! You can now view the comprehensive report or start the Next.js migration.' } 
          : m
      ));

      if (data.task?.id) {
        setActiveTaskId(data.task.id);
        setShowViewer(true);
      }

    } catch (err) {
      setMessages(prev => [...prev, {
        id: `err-${Date.now()}`,
        role: 'assistant',
        content: `Error: ${err instanceof Error ? err.message : 'Analysis failed'}`,
        timestamp: Date.now(),
        workspaceId: 'default',
        ai: 'opencode',
        metadata: { isError: true }
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleMigration = async () => {
    if (!activeTaskId) return;

    setIsMigrating(true);
    try {
      // Add message
      setMessages(prev => [...prev, {
        id: `mig-${Date.now()}`,
        role: 'assistant',
        content: 'Starting Next.js migration process...',
        timestamp: Date.now(),
        workspaceId: 'default',
        ai: 'opencode'
      }]);

      const result = await performClientSideMigration(activeTaskId);
      setMigrationResult(result);

      const stats = result.stats;
      const successMsg = `Migration successful!
Generated:
- ${stats.totalPages} Pages
- ${stats.totalComponents} Components
- ${stats.totalAssets} Assets

Converted:
- ${stats.imagesConverted} Images to next/image
- ${stats.linksConverted} Links to next/link`;

      setMessages(prev => [...prev, {
        id: `mig-done-${Date.now()}`,
        role: 'assistant',
        content: successMsg,
        timestamp: Date.now(),
        workspaceId: 'default',
        ai: 'opencode'
      }]);

    } catch (err) {
      setMessages(prev => [...prev, {
        id: `mig-err-${Date.now()}`,
        role: 'assistant',
        content: `Migration failed: ${err instanceof Error ? err.message : 'Unknown error'}`,
        timestamp: Date.now(),
        workspaceId: 'default',
        ai: 'opencode',
        metadata: { isError: true }
      }]);
    } finally {
      setIsMigrating(false);
    }
  };

  const downloadMigration = () => {
    if (!migrationResult) return;
    
    const files = generateNextJsProjectFiles(migrationResult);
    // Simple JSON download for now
    const blob = new Blob([JSON.stringify(files, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nextjs-migration-files.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSubmit = () => {
    if (!input.trim()) return;

    if (input.startsWith('http')) {
      handleAnalyze(input);
    } else {
      setMessages(prev => [
        ...prev,
        {
          id: `user-${Date.now()}`,
          role: 'user',
          content: input,
          timestamp: Date.now(),
          workspaceId: 'default'
        },
        {
          id: `ai-${Date.now()}`,
          role: 'assistant',
          content: 'Please provide a valid URL (starting with http:// or https://) to start analysis.',
          timestamp: Date.now() + 1,
          workspaceId: 'default',
          ai: 'opencode'
        }
      ]);
    }
    setInput('');
  };

  return (
    <div className="flex flex-col h-full bg-background relative">
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map(msg => (
          <MessageBubble key={msg.id} message={msg} />
        ))}
        {isLoading && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground p-4">
            <Loader2 className="w-4 h-4 animate-spin" />
            Analyzing content...
          </div>
        )}
        {isMigrating && (
          <div className="flex items-center gap-2 text-sm text-purple-400 p-4">
            <Loader2 className="w-4 h-4 animate-spin" />
            Migrating to Next.js...
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 border-t border-border bg-card/50">
        {memoryStats.messageCount > 0 && (
          <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground px-2">
            <span className="flex items-center gap-1 text-cyan-500">
              <Database className="w-3 h-3" />
              {memoryStats.messageCount} messages in session
            </span>
          </div>
        )}

        {/* Action Buttons */}
        {activeTaskId && !showViewer && (
          <div className="flex gap-2 mb-2">
            <button
              onClick={() => setShowViewer(true)}
              className="flex-1 py-2 bg-purple-600/20 hover:bg-purple-600/30 text-purple-400 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors"
            >
              <Layout className="w-4 h-4" />
              Open Analysis Viewer
            </button>
            
            <button
              onClick={handleMigration}
              disabled={isMigrating}
              className="flex-1 py-2 bg-black text-white border border-white/20 hover:bg-white/10 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors"
            >
              {isMigrating ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileCode className="w-4 h-4" />}
              Migrate to Next.js
            </button>
          </div>
        )}

        {migrationResult && (
           <button
             onClick={downloadMigration}
             className="w-full mb-2 py-2 bg-green-600/20 hover:bg-green-600/30 text-green-400 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors"
           >
             <Download className="w-4 h-4" />
             Download Migration Files (JSON)
           </button>
        )}

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
              placeholder="Enter URL to analyze..."
              className="w-full pl-9 pr-4 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={isLoading}
            />
          </div>
          {/* RAG Toggle */}
          <button
            onClick={() => setUseRAG(!useRAG)}
            disabled={!isRAGAvailable}
            className={`p-2 rounded-lg transition-colors ${
              useRAG && isRAGAvailable
                ? 'bg-primary/20 text-primary'
                : 'bg-muted text-muted-foreground'
            } disabled:opacity-50`}
            title={isRAGAvailable ? 'RAG 지식 베이스 사용' : 'RAG 서비스 불가'}
          >
            <BookOpen className="w-4 h-4" />
          </button>
          <button
            onClick={handleSubmit}
            disabled={!input.trim() || isLoading}
            className="p-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg transition-colors"
          >
            {input.startsWith('http') ? <Play className="w-4 h-4 text-white" /> : <Send className="w-4 h-4 text-white" />}
          </button>
        </div>
      </div>

      {showViewer && (
        <AIComprehensiveAnalysisViewer
          taskId={activeTaskId || undefined}
          onClose={() => setShowViewer(false)}
        />
      )}
    </div>
  );
};
