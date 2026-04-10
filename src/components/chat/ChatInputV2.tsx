/**
 * ChatInputV2 Component
 * Claude Code / Cursor style chat input with enhanced features
 *
 * @deprecated This component is not used. Use UnifiedChatSidebar instead.
 * UnifiedChatSidebar provides all chat functionality including input.
 * This file is kept for reference and potential future use.
 */

import React, { memo, useState, useRef, useCallback, useEffect } from 'react';
import {
  Send,
  Paperclip,
  X,
  Image,
  FileText,
  Code,
  Mic,
  MicOff,
  Command,
  CornerDownLeft,
  Loader2,
  AtSign,
  Hash,
  Slash,
} from 'lucide-react';

export interface ChatInputV2Props {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onFileAttach?: (files: File[]) => void;
  disabled?: boolean;
  isLoading?: boolean;
  placeholder?: string;
  attachedFiles?: File[];
  onRemoveFile?: (index: number) => void;
  availableMentions?: Array<{ id: string; name: string; color?: string }>;
  availableCommands?: Array<{ id: string; name: string; description?: string }>;
  className?: string;
}

// Get file icon based on type
function getFileIcon(file: File) {
  const type = file.type;
  if (type.startsWith('image/')) return <Image className="h-3 w-3" />;
  if (
    type.includes('javascript') ||
    type.includes('typescript') ||
    file.name.match(/\.(js|ts|jsx|tsx|py|go|rs|java|cpp|c|h)$/)
  )
    return <Code className="h-3 w-3" />;
  return <FileText className="h-3 w-3" />;
}

// Format file size
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

const ChatInputV2 = memo(function ChatInputV2({
  value,
  onChange,
  onSend,
  onFileAttach,
  disabled = false,
  isLoading = false,
  placeholder = 'Type a message...',
  attachedFiles = [],
  onRemoveFile,
  availableMentions = [],
  availableCommands = [],
  className = '',
}: ChatInputV2Props) {
  const [showMentions, setShowMentions] = useState(false);
  const [showCommands, setShowCommands] = useState(false);
  const [mentionFilter, setMentionFilter] = useState('');
  const [commandFilter, setCommandFilter] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = Math.min(textarea.scrollHeight, 200) + 'px';
    }
  }, [value]);

  // Handle input change
  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const newValue = e.target.value;
      onChange(newValue);

      // Check for @ mentions
      const lastAtIndex = newValue.lastIndexOf('@');
      if (
        (lastAtIndex >= 0 && lastAtIndex === newValue.length - 1) ||
        (lastAtIndex >= 0 && !newValue.slice(lastAtIndex).includes(' '))
      ) {
        const filter = newValue.slice(lastAtIndex + 1);
        setMentionFilter(filter);
        setShowMentions(true);
        setShowCommands(false);
        setSelectedIndex(0);
      } else {
        setShowMentions(false);
      }

      // Check for / commands
      if (newValue.startsWith('/') && !newValue.includes(' ')) {
        const filter = newValue.slice(1);
        setCommandFilter(filter);
        setShowCommands(true);
        setShowMentions(false);
        setSelectedIndex(0);
      } else if (!newValue.startsWith('/')) {
        setShowCommands(false);
      }
    },
    [onChange]
  );

  // Filtered mentions and commands
  const filteredMentions = availableMentions.filter((m) =>
    m.name.toLowerCase().includes(mentionFilter.toLowerCase())
  );
  const filteredCommands = availableCommands.filter((c) =>
    c.name.toLowerCase().includes(commandFilter.toLowerCase())
  );

  // Handle keyboard
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      // Handle mention/command selection
      if (showMentions || showCommands) {
        const items = showMentions ? filteredMentions : filteredCommands;
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setSelectedIndex((i) => Math.min(i + 1, items.length - 1));
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setSelectedIndex((i) => Math.max(i - 1, 0));
          return;
        }
        if (e.key === 'Enter' || e.key === 'Tab') {
          e.preventDefault();
          const selected = items[selectedIndex];
          if (selected) {
            if (showMentions) {
              const lastAtIndex = value.lastIndexOf('@');
              onChange(value.slice(0, lastAtIndex) + '@' + selected.id + ' ');
            } else {
              onChange('/' + selected.id + ' ');
            }
            setShowMentions(false);
            setShowCommands(false);
          }
          return;
        }
        if (e.key === 'Escape') {
          setShowMentions(false);
          setShowCommands(false);
          return;
        }
      }

      // Send on Enter (without Shift)
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (!disabled && !isLoading && (value.trim() || attachedFiles.length > 0)) {
          onSend();
        }
      }
    },
    [
      showMentions,
      showCommands,
      filteredMentions,
      filteredCommands,
      selectedIndex,
      value,
      onChange,
      disabled,
      isLoading,
      attachedFiles.length,
      onSend,
    ]
  );

  // Handle file selection
  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files || []);
      if (files.length > 0 && onFileAttach) {
        onFileAttach(files);
      }
      e.target.value = '';
    },
    [onFileAttach]
  );

  // Handle paste for files
  const handlePaste = useCallback(
    (e: React.ClipboardEvent) => {
      const items = Array.from(e.clipboardData.items);
      const files: File[] = [];
      items.forEach((item) => {
        if (item.kind === 'file') {
          const file = item.getAsFile();
          if (file) files.push(file);
        }
      });
      if (files.length > 0 && onFileAttach) {
        e.preventDefault();
        onFileAttach(files);
      }
    },
    [onFileAttach]
  );

  const canSend = !disabled && !isLoading && (value.trim() || attachedFiles.length > 0);

  return (
    <div className={`relative ${className}`}>
      {/* Mentions Dropdown */}
      {showMentions && filteredMentions.length > 0 && (
        <div className="absolute bottom-full left-0 w-64 mb-2 py-1 bg-popover border border-border rounded-lg shadow-lg z-50 max-h-48 overflow-y-auto">
          <div className="px-2 py-1 text-xs text-muted-foreground flex items-center gap-1">
            <AtSign className="h-3 w-3" />
            Mention AI
          </div>
          {filteredMentions.map((mention, index) => (
            <button
              key={mention.id}
              onClick={() => {
                const lastAtIndex = value.lastIndexOf('@');
                onChange(value.slice(0, lastAtIndex) + '@' + mention.id + ' ');
                setShowMentions(false);
                textareaRef.current?.focus();
              }}
              className={`w-full px-3 py-1.5 text-sm text-left hover:bg-muted flex items-center gap-2 ${
                index === selectedIndex ? 'bg-primary/10' : ''
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${mention.color || 'bg-primary'}`} />
              {mention.name}
            </button>
          ))}
        </div>
      )}

      {/* Commands Dropdown */}
      {showCommands && filteredCommands.length > 0 && (
        <div className="absolute bottom-full left-0 w-72 mb-2 py-1 bg-popover border border-border rounded-lg shadow-lg z-50 max-h-48 overflow-y-auto">
          <div className="px-2 py-1 text-xs text-muted-foreground flex items-center gap-1">
            <Slash className="h-3 w-3" />
            Commands
          </div>
          {filteredCommands.map((cmd, index) => (
            <button
              key={cmd.id}
              onClick={() => {
                onChange('/' + cmd.id + ' ');
                setShowCommands(false);
                textareaRef.current?.focus();
              }}
              className={`w-full px-3 py-1.5 text-sm text-left hover:bg-muted ${
                index === selectedIndex ? 'bg-primary/10' : ''
              }`}
            >
              <div className="font-medium">/{cmd.name}</div>
              {cmd.description && (
                <div className="text-xs text-muted-foreground">{cmd.description}</div>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Attached Files */}
      {attachedFiles.length > 0 && (
        <div className="flex flex-wrap gap-2 p-2 border-b border-border">
          {attachedFiles.map((file, index) => (
            <div
              key={index}
              className="flex items-center gap-1.5 px-2 py-1 bg-muted rounded text-xs"
            >
              {getFileIcon(file)}
              <span className="max-w-[120px] truncate">{file.name}</span>
              <span className="text-muted-foreground">({formatFileSize(file.size)})</span>
              {onRemoveFile && (
                <button
                  onClick={() => onRemoveFile(index)}
                  className="p-0.5 hover:bg-destructive/20 rounded"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Input Area */}
      <div className="flex items-end gap-2 p-2 border border-border rounded-lg bg-background focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/20 transition-all">
        {/* File Attach Button */}
        {onFileAttach && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              onChange={handleFileSelect}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled}
              className="p-2 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
              title="Attach file"
            >
              <Paperclip className="h-4 w-4" />
            </button>
          </>
        )}

        {/* Textarea */}
        <textarea
          ref={textareaRef}
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          disabled={disabled}
          placeholder={placeholder}
          rows={1}
          className="flex-1 resize-none bg-transparent border-0 outline-none text-sm placeholder:text-muted-foreground disabled:opacity-50 min-h-[36px] max-h-[200px] py-2"
        />

        {/* Send Button */}
        <button
          onClick={onSend}
          disabled={!canSend}
          className={`p-2 rounded-md transition-all ${
            canSend
              ? 'bg-primary text-primary-foreground hover:bg-primary/90'
              : 'bg-muted text-muted-foreground'
          }`}
          title="Send message (Enter)"
        >
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </div>

      {/* Keyboard Hint */}
      <div className="flex items-center justify-between px-2 py-1 text-[10px] text-muted-foreground">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            <CornerDownLeft className="h-2.5 w-2.5" />
            Send
          </span>
          <span className="flex items-center gap-1">
            <Command className="h-2.5 w-2.5" />+ Enter for newline
          </span>
        </div>
        <div className="flex items-center gap-2">
          {availableMentions.length > 0 && (
            <span className="flex items-center gap-1">
              <AtSign className="h-2.5 w-2.5" />
              to mention
            </span>
          )}
          {availableCommands.length > 0 && (
            <span className="flex items-center gap-1">
              <Slash className="h-2.5 w-2.5" />
              for commands
            </span>
          )}
        </div>
      </div>
    </div>
  );
});

export default ChatInputV2;
