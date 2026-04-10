/**
 * ChatInput - Multi-line Text Input Component
 * Features: Auto-growing textarea, @ mentions, file attachments, Enter to send
 */

import React, { useState, useRef, useEffect, KeyboardEvent } from 'react';
import { Send, Paperclip, X, AtSign } from 'lucide-react';

interface ChatInputProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onFileAttach?: (files: File[]) => void;
  disabled?: boolean;
  placeholder?: string;
  attachedFiles?: File[];
  onRemoveFile?: (index: number) => void;
  availableMentions?: Array<{ id: string; name: string; color?: string }>;
  className?: string;
}

export default function ChatInput({
  value,
  onChange,
  onSend,
  onFileAttach,
  disabled = false,
  placeholder = 'Type a message...',
  attachedFiles = [],
  onRemoveFile,
  availableMentions = [],
  className = '',
}: ChatInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showMentions, setShowMentions] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');
  const [mentionPosition, setMentionPosition] = useState(0);
  const [selectedMentionIndex, setSelectedMentionIndex] = useState(0);
  const [isFocused, setIsFocused] = useState(false);

  // Auto-grow textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [value]);

  // Focus textarea on mount
  useEffect(() => {
    if (!disabled && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [disabled]);

  // Handle @ mention detection
  useEffect(() => {
    const cursorPos = textareaRef.current?.selectionStart || 0;
    const textBeforeCursor = value.substring(0, cursorPos);
    const lastAtIndex = textBeforeCursor.lastIndexOf('@');

    if (lastAtIndex !== -1 && lastAtIndex === cursorPos - 1) {
      // Just typed @
      setShowMentions(true);
      setMentionQuery('');
      setMentionPosition(lastAtIndex);
      setSelectedMentionIndex(0);
    } else if (lastAtIndex !== -1 && cursorPos > lastAtIndex) {
      // Typing after @
      const query = textBeforeCursor.substring(lastAtIndex + 1);
      if (query.includes(' ')) {
        // Space typed, hide mentions
        setShowMentions(false);
      } else {
        setShowMentions(true);
        setMentionQuery(query.toLowerCase());
        setMentionPosition(lastAtIndex);
        setSelectedMentionIndex(0);
      }
    } else {
      setShowMentions(false);
    }
  }, [value]);

  // Filter mentions based on query
  const filteredMentions = availableMentions.filter((mention) =>
    mention.name.toLowerCase().includes(mentionQuery) ||
    mention.id.toLowerCase().includes(mentionQuery)
  );

  // Insert mention
  const insertMention = (mention: { id: string; name: string }) => {
    const cursorPos = textareaRef.current?.selectionStart || 0;
    const textBefore = value.substring(0, mentionPosition);
    const textAfter = value.substring(cursorPos);
    const newValue = `${textBefore}@${mention.name} ${textAfter}`;
    onChange(newValue);
    setShowMentions(false);

    // Set cursor after mention
    setTimeout(() => {
      if (textareaRef.current) {
        const newPos = mentionPosition + mention.name.length + 2;
        textareaRef.current.selectionStart = newPos;
        textareaRef.current.selectionEnd = newPos;
        textareaRef.current.focus();
      }
    }, 0);
  };

  // Handle key press
  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // Handle mention selection with arrow keys
    if (showMentions && filteredMentions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedMentionIndex((prev) =>
          prev < filteredMentions.length - 1 ? prev + 1 : prev
        );
        return;
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedMentionIndex((prev) => (prev > 0 ? prev - 1 : prev));
        return;
      } else if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        insertMention(filteredMentions[selectedMentionIndex]);
        return;
      } else if (e.key === 'Escape') {
        setShowMentions(false);
        return;
      }
    }

    // Send on Enter (without Shift)
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (value.trim() || attachedFiles.length > 0) {
        onSend();
      }
    }
  };

  // Handle file selection
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0 && onFileAttach) {
      onFileAttach(files);
    }
    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Get file icon
  const getFileIcon = (file: File) => {
    if (file.type.startsWith('image/')) return '🖼️';
    if (file.type.startsWith('video/')) return '🎥';
    if (file.type.startsWith('audio/')) return '🎵';
    if (file.type.includes('pdf')) return '📄';
    if (file.type.includes('text')) return '📝';
    return '📎';
  };

  return (
    <div className={`relative ${className}`}>
      {/* File attachments preview */}
      {attachedFiles.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2">
          {attachedFiles.map((file, index) => (
            <div
              key={index}
              className="flex items-center gap-2 px-3 py-1 bg-muted rounded-lg border text-sm"
            >
              <span>{getFileIcon(file)}</span>
              <span className="max-w-[150px] truncate">{file.name}</span>
              <span className="text-xs text-muted-foreground">
                {(file.size / 1024).toFixed(1)}KB
              </span>
              {onRemoveFile && (
                <button
                  onClick={() => onRemoveFile(index)}
                  className="ml-1 hover:text-destructive transition-colors"
                  aria-label={`Remove file ${file.name}`}
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Mention autocomplete */}
      {showMentions && filteredMentions.length > 0 && (
        <div className="absolute bottom-full left-0 right-0 mb-2 bg-popover border rounded-lg shadow-lg max-h-48 overflow-y-auto z-50">
          <div className="p-2">
            <div className="text-xs text-muted-foreground mb-1 px-2">
              Mention AI
            </div>
            {filteredMentions.map((mention, index) => (
              <button
                key={mention.id}
                onClick={() => insertMention(mention)}
                className={`w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm transition-colors ${
                  index === selectedMentionIndex
                    ? 'bg-accent text-accent-foreground'
                    : 'hover:bg-accent/50'
                }`}
              >
                <AtSign className="h-4 w-4" />
                <span className="font-medium">{mention.name}</span>
                <span className="text-xs text-muted-foreground ml-auto">
                  {mention.id}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input container */}
      <div className="flex gap-2 items-end">
        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          onChange={handleFileSelect}
          className="hidden"
          accept="image/*,video/*,audio/*,.pdf,.txt,.doc,.docx,.json,.csv,.md"
        />

        {/* File attach button */}
        {onFileAttach && (
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled}
            data-testid="chat-attach-button"
            className="p-2 hover:bg-muted rounded-lg transition-colors disabled:opacity-50"
            title="Attach files"
            aria-label="Attach files"
          >
            <Paperclip className="h-5 w-5" />
          </button>
        )}

        {/* Textarea */}
        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            disabled={disabled}
            placeholder={placeholder}
            data-testid="chat-input"
            aria-label="Chat message input"
            className="w-full px-4 py-2 pb-3 rounded-lg border bg-background
                     focus:outline-none focus:ring-2 focus:ring-primary
                     disabled:opacity-50 disabled:cursor-not-allowed
                     resize-none min-h-[42px] max-h-[200px]"
            rows={1}
          />
        </div>

        {/* Send button */}
        <button
          onClick={onSend}
          disabled={disabled || (!value.trim() && attachedFiles.length === 0)}
          data-testid="chat-send-button"
          aria-label="Send message"
          className="px-4 py-2 bg-primary text-primary-foreground rounded-lg
                   hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed
                   transition-colors flex items-center gap-2 min-h-[42px]"
          title="Send message"
        >
          <Send className="h-4 w-4" />
        </button>
      </div>

      {/* Hint text */}
      <div className="mt-1 text-xs text-muted-foreground px-1">
        {isFocused ? (
          <span>
            <kbd className="px-1 py-0.5 bg-muted rounded text-xs">@</kbd> to mention
            {' • '}
            <kbd className="px-1 py-0.5 bg-muted rounded text-xs">Enter</kbd> to send
            {' • '}
            <kbd className="px-1 py-0.5 bg-muted rounded text-xs">Shift+Enter</kbd> for newline
          </span>
        ) : (
          <span>
            Type <kbd className="px-1 py-0.5 bg-muted rounded text-xs">@</kbd> to mention an AI
          </span>
        )}
      </div>
    </div>
  );
}
