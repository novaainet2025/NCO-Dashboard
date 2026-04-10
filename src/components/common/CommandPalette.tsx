import { useState, useEffect, useMemo } from 'react';
import { Search, Command, FileText, BarChart3, Filter, Sun, Moon, Trash2 } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useFilters } from '@/context/FilterContext';
import { useTasks } from '@/lib/hooks';
import { isEditableElement } from '@/lib/keyboard-utils';
import type { Task } from '@/types/api';

interface CommandAction {
  id: string;
  label: string;
  icon: React.ReactNode;
  keywords?: string[];
  onExecute: () => void;
}

interface CommandPaletteProps {
  onNavigate?: (path: string) => void;
  onTaskSelect?: (task: Task) => void;
}

export function CommandPalette({ onNavigate, onTaskSelect }: CommandPaletteProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const { theme, toggleTheme } = useTheme();
  const { setStatusFilter, resetFilters } = useFilters();
  const { data: tasksData } = useTasks();

  // Open/close with Cmd+K or Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+K / Cmd+K to toggle command palette
      // Note: This is a system-level shortcut that should work everywhere
      // except in Monaco editors where it might have special meaning
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        // Skip if in Monaco editor (has its own Ctrl+K behavior)
        const inMonaco = (e.target as HTMLElement)?.closest('.monaco-editor');
        if (inMonaco) return;
        
        // Also skip if inside an input/textarea to allow typing normal text if needed (though Ctrl+K is rarely used for typing)
        // But the user reported "some English keys not working". 
        // If there are single-letter shortcuts (like 'j', 'k', '/') elsewhere, THEY are the problem.
        
        e.preventDefault();
        setIsOpen((prev) => !prev);
        setSearch('');
        setSelectedIndex(0);
        return;
      }

      // Escape to close (works anywhere when palette is open)
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
        setSearch('');
        return;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Navigation with arrow keys
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.min(prev + 1, filteredCommands.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.max(prev - 1, 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const command = filteredCommands[selectedIndex];
        if (command) {
          command.onExecute();
          setIsOpen(false);
          setSearch('');
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, selectedIndex]);

  const baseCommands: CommandAction[] = useMemo(
    () => [
      // Navigation
      {
        id: 'nav-dashboard',
        label: 'Go to Dashboard',
        icon: <BarChart3 className="h-4 w-4" />,
        keywords: ['home', 'main'],
        onExecute: () => onNavigate?.('/'),
      },
      {
        id: 'nav-tasks',
        label: 'Go to Tasks',
        icon: <FileText className="h-4 w-4" />,
        keywords: ['list', 'view'],
        onExecute: () => onNavigate?.('/tasks'),
      },

      // Theme
      {
        id: 'theme-toggle',
        label: theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        icon: theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />,
        keywords: ['theme', 'appearance'],
        onExecute: () => toggleTheme(),
      },

      // Filters
      {
        id: 'filter-pending',
        label: 'Filter: Pending Tasks',
        icon: <Filter className="h-4 w-4" />,
        keywords: ['status', 'pending'],
        onExecute: () => {
          setStatusFilter(['pending']);
        },
      },
      {
        id: 'filter-running',
        label: 'Filter: Running Tasks',
        icon: <Filter className="h-4 w-4" />,
        keywords: ['status', 'running'],
        onExecute: () => {
          setStatusFilter(['running']);
        },
      },
      {
        id: 'filter-completed',
        label: 'Filter: Completed Tasks',
        icon: <Filter className="h-4 w-4" />,
        keywords: ['status', 'completed'],
        onExecute: () => {
          setStatusFilter(['completed']);
        },
      },
      {
        id: 'filter-failed',
        label: 'Filter: Failed Tasks',
        icon: <Filter className="h-4 w-4" />,
        keywords: ['status', 'failed', 'error'],
        onExecute: () => {
          setStatusFilter(['failed']);
        },
      },
      {
        id: 'filter-reset',
        label: 'Reset All Filters',
        icon: <Trash2 className="h-4 w-4" />,
        keywords: ['clear', 'remove'],
        onExecute: () => {
          resetFilters();
        },
      },
    ],
    [theme, toggleTheme, setStatusFilter, resetFilters, onNavigate]
  );

  // Add recent tasks to commands
  const taskCommands: CommandAction[] = useMemo(() => {
    if (!tasksData?.tasks) return [];

    return tasksData.tasks.slice(0, 10).map((task) => ({
      id: `task-${task.id}`,
      label: `View Task: ${task.task_name || task.id.substring(0, 20)}`,
      icon: <FileText className="h-4 w-4" />,
      keywords: [task.id, task.task_name || '', task.to, task.status],
      onExecute: () => {
        onTaskSelect?.(task);
      },
    }));
  }, [tasksData, onTaskSelect]);

  const allCommands = [...baseCommands, ...taskCommands];

  const filteredCommands = useMemo(() => {
    if (!search) return allCommands;

    const lowerSearch = search.toLowerCase();
    return allCommands.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(lowerSearch) ||
        cmd.keywords?.some((kw) => kw.toLowerCase().includes(lowerSearch))
    );
  }, [search, allCommands]);

  // Reset selected index when search changes
  useEffect(() => {
    setSelectedIndex(0);
  }, [search]);

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50"
        onClick={() => setIsOpen(false)}
      />

      {/* Command Palette */}
      <div className="fixed top-[20%] left-1/2 -translate-x-1/2 z-50 w-full max-w-2xl">
        <div className="bg-card border rounded-lg shadow-2xl overflow-hidden">
          {/* Search Input */}
          <div className="flex items-center gap-3 p-4 border-b">
            <Search className="h-5 w-5 text-muted-foreground" />
            <input
              type="text"
              placeholder="Type a command or search..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 bg-transparent border-none outline-none text-base"
              autoFocus
            />
            <kbd className="px-2 py-1 bg-muted rounded text-xs font-mono">ESC</kbd>
          </div>

          {/* Commands List */}
          <div className="max-h-96 overflow-y-auto">
            {filteredCommands.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">
                No commands found for "{search}"
              </div>
            ) : (
              <div className="py-2">
                {filteredCommands.map((command, index) => (
                  <button
                    key={command.id}
                    onClick={() => {
                      command.onExecute();
                      setIsOpen(false);
                      setSearch('');
                    }}
                    onMouseEnter={() => setSelectedIndex(index)}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                      index === selectedIndex
                        ? 'bg-primary text-primary-foreground'
                        : 'hover:bg-muted'
                    }`}
                  >
                    <div className={index === selectedIndex ? 'text-primary-foreground' : 'text-muted-foreground'}>
                      {command.icon}
                    </div>
                    <span className="flex-1">{command.label}</span>
                    {index === selectedIndex && (
                      <kbd className="px-2 py-1 bg-background/20 rounded text-xs font-mono">
                        ↵
                      </kbd>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center gap-4 px-4 py-3 border-t bg-muted/30 text-xs text-muted-foreground">
            <div className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-background border rounded font-mono">↑</kbd>
              <kbd className="px-1.5 py-0.5 bg-background border rounded font-mono">↓</kbd>
              <span>Navigate</span>
            </div>
            <div className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-background border rounded font-mono">↵</kbd>
              <span>Select</span>
            </div>
            <div className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-background border rounded font-mono">ESC</kbd>
              <span>Close</span>
            </div>
            <div className="ml-auto flex items-center gap-1">
              <Command className="h-3 w-3" />
              <span>+</span>
              <kbd className="px-1.5 py-0.5 bg-background border rounded font-mono">K</kbd>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
