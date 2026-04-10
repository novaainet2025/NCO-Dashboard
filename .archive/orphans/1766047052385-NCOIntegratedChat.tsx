/**
 * NCO v2.0 Integrated Chat Component
 *
 * Example of how to integrate AIAssistantChat with NCO v2.0 API
 *
 * USAGE:
 * Replace the fetch() calls in AIAssistantChat.tsx with this pattern
 */

import React, { useState, useRef, useEffect } from 'react';
import { Send, Loader2 } from 'lucide-react';
import { useNCOTask } from '../hooks/useNCOTask';
import type { AIProvider, TaskResult } from '../lib/nco-client';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  status?: 'pending' | 'processing' | 'completed' | 'error';
}

interface NCOIntegratedChatProps {
  selectedAI: AIProvider;
}

export const NCOIntegratedChat: React.FC<NCOIntegratedChatProps> = ({ selectedAI }) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Use NCO Task Hook with WebSocket enabled for real-time streaming
  const {
    submitTask,
    isLoading,
    error,
    progress,
    chunks,
    response,
  } = useNCOTask(selectedAI, {
    enableWebSocket: true, // ENABLED - Real-time WebSocket streaming
    pollInterval: 500,     // Fallback polling interval if WebSocket unavailable
    onChunk: (chunk) => {
      console.log('[NCO] Received chunk:', chunk);
    },
    onComplete: (result) => {
      console.log('[NCO] Task completed:', result);
      console.log('[NCO] Result structure:', JSON.stringify(result, null, 2));

      // Extract response from nested result structure
      // API returns: {status, progress, result: {response}}
      type ExtendedTaskResult = Omit<TaskResult, 'result'> & {
        result?: {
          response?: string;
        } | TaskResult['result'];
      };
      const extendedResult = result as ExtendedTaskResult;
      const responseText = extendedResult.result?.response || result.response || '';
      console.log('[NCO] Extracted response text:', responseText);

      // Add completed message
      const completedMessage: Message = {
        id: `msg_${Date.now()}_complete`,
        role: 'assistant',
        content: responseText,
        timestamp: Date.now(),
        status: 'completed',
      };

      console.log('[NCO] Adding message:', completedMessage);
      setMessages(prev => {
        console.log('[NCO] Previous messages:', prev.length);
        const newMessages = [...prev, completedMessage];
        console.log('[NCO] New messages:', newMessages.length);
        return newMessages;
      });
    },
    onError: (error) => {
      console.error('[NCO] Task error:', error);

      // Add error message
      const errorMessage: Message = {
        id: `msg_${Date.now()}_error`,
        role: 'assistant',
        content: `Error: ${error.message}`,
        timestamp: Date.now(),
        status: 'error',
      };

      setMessages(prev => [...prev, errorMessage]);
    },
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, chunks]);

  const sendMessage = async () => {
    if (!inputMessage.trim() || isLoading) return;

    // Add user message
    const userMessage: Message = {
      id: `msg_${Date.now()}`,
      role: 'user',
      content: inputMessage.trim(),
      timestamp: Date.now(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');

    // Submit task to NCO
    await submitTask({
      prompt: userMessage.content,
      timeout: 120000,
      metadata: {
        source: 'Dashboard Chat',
        ai: selectedAI,
        timestamp: Date.now(),
      },
    });
  };

  return (
    <div className="flex flex-col h-full bg-gray-900">
      {/* Messages Area - with bottom padding to avoid footer overlap */}
      <div className="flex-1 overflow-y-auto p-4 pb-24 space-y-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[70%] rounded-lg p-3 ${
                msg.role === 'user'
                  ? 'bg-blue-600 text-white'
                  : msg.status === 'error'
                  ? 'bg-red-600 text-white'
                  : 'bg-gray-700 text-gray-100'
              }`}
            >
              <div className="text-sm whitespace-pre-wrap">{msg.content}</div>
              {msg.status === 'processing' && (
                <div className="mt-2 flex items-center gap-2 text-xs text-gray-300">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Processing...
                </div>
              )}
            </div>
          </div>
        ))}

        {/* Real-time streaming chunks */}
        {isLoading && chunks.length > 0 && (
          <div className="flex justify-start">
            <div className="max-w-[70%] rounded-lg p-3 bg-gray-700 text-gray-100">
              <div className="text-sm whitespace-pre-wrap">
                {chunks.join('')}
              </div>
              <div className="mt-2 flex items-center gap-2 text-xs text-gray-300">
                <Loader2 className="w-3 h-3 animate-spin" />
                {progress}% - Streaming...
              </div>
            </div>
          </div>
        )}

        {/* Loading indicator without chunks (polling mode) */}
        {isLoading && chunks.length === 0 && (
          <div className="flex justify-start">
            <div className="max-w-[70%] rounded-lg p-3 bg-gray-700 text-gray-100">
              <div className="flex items-center gap-2 text-sm">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{selectedAI} is thinking... ({progress}%)</span>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area - Fixed at bottom, above footer */}
      <div className="fixed bottom-12 left-0 right-0 border-t border-gray-700 bg-gray-900 p-4 z-40">
        <div className="container mx-auto">
          <div className="flex gap-2">
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyPress={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder={`Message ${selectedAI}...`}
              className="flex-1 bg-gray-800 text-white rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={isLoading}
            />
            <button
              onClick={sendMessage}
              disabled={isLoading || !inputMessage.trim()}
              className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white rounded-lg px-4 py-2 flex items-center gap-2"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </button>
          </div>

          {error && (
            <div className="mt-2 text-xs text-red-400">
              Error: {error.message}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/**
 * INTEGRATION GUIDE:
 *
 * To integrate NCO v2.0 API into existing AIAssistantChat.tsx:
 *
 * 1. Replace fetch('/api/chat/stream') with:
 *    const { submitTask } = useNCOTask(selectedAI, { enableWebSocket: true });
 *    await submitTask({ prompt: message, timeout: 120000 });
 *
 * 2. Remove streamAIResponse() function and replace with:
 *    useNCOTask hook handles streaming via WebSocket automatically
 *
 * 3. Replace fetch('/api/broadcast/stream') for broadcast mode:
 *    Loop through all AIs and call submitTask() for each
 *
 * 4. Update server.js to proxy NCO API (if needed):
 *    app.use('/nco', proxy('http://localhost:6200'));
 *
 * 5. Environment variables:
 *    NCO_API_URL=http://localhost:6200
 *    NCO_WS_URL=ws://localhost:6201
 */
