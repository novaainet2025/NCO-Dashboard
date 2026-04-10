import { useState, useRef, useEffect } from 'react';
import { Send, AtSign } from 'lucide-react';
import { theme } from '@/styles/theme';

interface ComposerInputProps {
  onSubmit: (prompt: string) => void;
  disabled?: boolean;
}

interface Mention {
  type: 'file' | 'folder' | 'symbol';
  value: string;
  position: number;
}

export function ComposerInput({ onSubmit, disabled = false }: ComposerInputProps) {
  const [value, setValue] = useState('');
  const [mentions, setMentions] = useState<Mention[]>([]);
  const [showMentionMenu, setShowMentionMenu] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${Math.min(textarea.scrollHeight, 400)}px`;
    }
  }, [value]);

  // Detect @ mentions
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newValue = e.target.value;
    setValue(newValue);

    // Check for @ mentions
    const cursorPosition = e.target.selectionStart;
    const textBeforeCursor = newValue.slice(0, cursorPosition);
    const lastAtIndex = textBeforeCursor.lastIndexOf('@');

    if (lastAtIndex !== -1) {
      const textAfterAt = textBeforeCursor.slice(lastAtIndex + 1);
      if (!textAfterAt.includes(' ')) {
        setMentionQuery(textAfterAt);
        setShowMentionMenu(true);
      } else {
        setShowMentionMenu(false);
      }
    } else {
      setShowMentionMenu(false);
    }
  };

  // Handle keyboard shortcuts
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Submit with Cmd/Ctrl + Enter
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSubmit();
    }

    // Close mention menu with Escape
    if (e.key === 'Escape' && showMentionMenu) {
      setShowMentionMenu(false);
    }
  };

  const handleSubmit = () => {
    if (value.trim() && !disabled) {
      onSubmit(value);
      setValue('');
      setMentions([]);
    }
  };

  const handleMentionSelect = (mention: string) => {
    const cursorPosition = textareaRef.current?.selectionStart || 0;
    const textBeforeCursor = value.slice(0, cursorPosition);
    const textAfterCursor = value.slice(cursorPosition);
    const lastAtIndex = textBeforeCursor.lastIndexOf('@');

    const newValue =
      textBeforeCursor.slice(0, lastAtIndex) +
      `@${mention} ` +
      textAfterCursor;

    setValue(newValue);
    setShowMentionMenu(false);
    textareaRef.current?.focus();
  };

  const characterCount = value.length;
  const maxCharacters = 10000;

  // Mock mention suggestions
  const mentionSuggestions = [
    { type: 'file', label: 'src/App.tsx', icon: '📄' },
    { type: 'file', label: 'src/components/Header.tsx', icon: '📄' },
    { type: 'folder', label: 'src/components/', icon: '📁' },
    { type: 'symbol', label: 'ComposerPanel', icon: '🔧' },
  ].filter(s =>
    s.label.toLowerCase().includes(mentionQuery.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 relative">
        <textarea
          ref={textareaRef}
          value={value}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          placeholder="Describe what you want to build... Use @filename to reference files"
          disabled={disabled}
          className={`w-full h-full min-h-[200px] p-4 ${theme.colors.background.input} ${theme.colors.border.default} ${theme.colors.text.primary} ${theme.colors.text.placeholder} border rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed`}
        />

        {/* Mention autocomplete menu */}
        {showMentionMenu && mentionSuggestions.length > 0 && (
          <div
            className={`absolute left-4 bottom-full mb-2 ${theme.colors.background.secondary} ${theme.colors.border.default} border rounded-lg shadow-lg overflow-hidden max-w-md w-full z-10`}
          >
            <div className={`px-3 py-2 ${theme.colors.background.tertiary} ${theme.colors.border.default} border-b`}>
              <div className="flex items-center gap-2">
                <AtSign size={14} className={theme.colors.text.secondary} />
                <span className={`text-xs ${theme.colors.text.secondary}`}>
                  Mention files or symbols
                </span>
              </div>
            </div>
            <div className="max-h-48 overflow-y-auto">
              {mentionSuggestions.map((suggestion, idx) => (
                <button
                  key={idx}
                  onClick={() => handleMentionSelect(suggestion.label)}
                  className={`w-full px-3 py-2 text-left flex items-center gap-2 hover:${theme.colors.background.tertiary} transition-colors`}
                >
                  <span className="text-base">{suggestion.icon}</span>
                  <span className={`text-sm font-mono ${theme.colors.text.primary}`}>
                    {suggestion.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom bar */}
      <div className={`flex items-center justify-between mt-3 pt-3 ${theme.colors.border.default} border-t`}>
        <div className="flex items-center gap-4">
          <span className={`text-sm ${theme.colors.text.secondary}`}>
            {characterCount.toLocaleString()} / {maxCharacters.toLocaleString()}
          </span>
          <span className={`text-xs ${theme.colors.text.tertiary}`}>
            Use <AtSign size={12} className="inline" /> to mention files
          </span>
        </div>

        <button
          onClick={handleSubmit}
          disabled={!value.trim() || disabled}
          className={`px-4 py-2 rounded font-medium transition-colors flex items-center gap-2 ${theme.colors.button.primary} disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          <Send size={16} />
          Generate
          <kbd className="ml-1 px-2 py-0.5 rounded bg-white/10 text-xs">
            {navigator.platform.includes('Mac') ? '⌘' : 'Ctrl'}+↵
          </kbd>
        </button>
      </div>
    </div>
  );
}
