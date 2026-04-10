/**
 * Todo Panel Component
 * 빠른 Todo 목록 관리 패널
 */

import { useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronDown, ChevronUp, Plus, X, CheckCircle2, Circle,
  Trash2, GripVertical, Clock, AlertCircle
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { componentLogger } from '@/lib/logger';

interface TodoItem {
  id: string;
  content: string;
  status: 'pending' | 'in-progress' | 'completed' | 'cancelled';
  priority?: 'low' | 'medium' | 'high';
  createdAt: number;
  completedAt?: number;
}

interface TodoPanelProps {
  className?: string;
  defaultCollapsed?: boolean;
}

const STORAGE_KEY = 'nco-kanban-todos';

export function TodoPanel({ className, defaultCollapsed = false }: TodoPanelProps) {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [newTodo, setNewTodo] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('all');

  // Load todos from localStorage
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        setTodos(JSON.parse(saved));
      } catch (e) {
        componentLogger.error('Failed to load todos:', e);
      }
    }
  }, []);

  // Save todos to localStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
  }, [todos]);

  // Load collapse state
  useEffect(() => {
    const collapsed = localStorage.getItem('nco-todo-collapsed');
    if (collapsed !== null) {
      setIsCollapsed(collapsed === 'true');
    }
  }, []);

  // Save collapse state
  useEffect(() => {
    localStorage.setItem('nco-todo-collapsed', String(isCollapsed));
  }, [isCollapsed]);

  const handleAddTodo = useCallback(() => {
    if (!newTodo.trim()) return;

    const todo: TodoItem = {
      id: `todo-${Date.now()}`,
      content: newTodo.trim(),
      status: 'pending',
      priority: 'medium',
      createdAt: Date.now(),
    };

    setTodos((prev) => [todo, ...prev]);
    setNewTodo('');
  }, [newTodo]);

  const handleToggleTodo = useCallback((id: string) => {
    setTodos((prev) =>
      prev.map((todo) =>
        todo.id === id
          ? {
              ...todo,
              status: todo.status === 'completed' ? 'pending' : 'completed',
              completedAt: todo.status === 'completed' ? undefined : Date.now(),
            }
          : todo
      )
    );
  }, []);

  const handleDeleteTodo = useCallback((id: string) => {
    setTodos((prev) => prev.filter((todo) => todo.id !== id));
  }, []);

  const handleSetPriority = useCallback((id: string, priority: TodoItem['priority']) => {
    setTodos((prev) =>
      prev.map((todo) =>
        todo.id === id ? { ...todo, priority } : todo
      )
    );
  }, []);

  const handleClearCompleted = useCallback(() => {
    setTodos((prev) => prev.filter((todo) => todo.status !== 'completed'));
  }, []);

  const filteredTodos = todos.filter((todo) => {
    if (filter === 'active') return todo.status !== 'completed';
    if (filter === 'completed') return todo.status === 'completed';
    return true;
  });

  const activeCount = todos.filter((t) => t.status !== 'completed').length;
  const completedCount = todos.filter((t) => t.status === 'completed').length;

  return (
    <div className={cn('bg-card border rounded-lg', className)}>
      {/* Header */}
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="w-full flex items-center justify-between p-3 hover:bg-accent/50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <span className="font-semibold">Quick Todos</span>
          {activeCount > 0 && (
            <span className="px-2 py-0.5 bg-primary/10 text-primary text-xs rounded-full">
              {activeCount}
            </span>
          )}
        </div>
        {isCollapsed ? (
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        ) : (
          <ChevronUp className="h-4 w-4 text-muted-foreground" />
        )}
      </button>

      {/* Content */}
      <AnimatePresence>
        {!isCollapsed && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-3 space-y-3">
              {/* Add Todo Input */}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newTodo}
                  onChange={(e) => setNewTodo(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddTodo()}
                  placeholder="Add a quick todo..."
                  className="flex-1 px-3 py-2 text-sm bg-background border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <button
                  onClick={handleAddTodo}
                  disabled={!newTodo.trim()}
                  className="p-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              {/* Filter Tabs */}
              <div className="flex gap-1 text-xs">
                {(['all', 'active', 'completed'] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={cn(
                      'px-2 py-1 rounded capitalize transition-colors',
                      filter === f
                        ? 'bg-primary/10 text-primary'
                        : 'text-muted-foreground hover:bg-accent'
                    )}
                  >
                    {f} {f === 'active' && activeCount > 0 && `(${activeCount})`}
                    {f === 'completed' && completedCount > 0 && `(${completedCount})`}
                  </button>
                ))}
              </div>

              {/* Todo List */}
              <div className="space-y-1 max-h-64 overflow-y-auto">
                <AnimatePresence mode="popLayout">
                  {filteredTodos.length > 0 ? (
                    filteredTodos.map((todo) => (
                      <TodoItem
                        key={todo.id}
                        todo={todo}
                        onToggle={() => handleToggleTodo(todo.id)}
                        onDelete={() => handleDeleteTodo(todo.id)}
                        onSetPriority={(p) => handleSetPriority(todo.id, p)}
                      />
                    ))
                  ) : (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="text-center py-4 text-sm text-muted-foreground"
                    >
                      {filter === 'all'
                        ? 'No todos yet. Add one above!'
                        : `No ${filter} todos`}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Footer */}
              {completedCount > 0 && (
                <div className="flex justify-between items-center pt-2 border-t text-xs">
                  <span className="text-muted-foreground">
                    {completedCount} completed
                  </span>
                  <button
                    onClick={handleClearCompleted}
                    className="text-destructive hover:underline"
                  >
                    Clear completed
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function TodoItem({
  todo,
  onToggle,
  onDelete,
  onSetPriority,
}: {
  todo: TodoItem;
  onToggle: () => void;
  onDelete: () => void;
  onSetPriority: (priority: TodoItem['priority']) => void;
}) {
  const [showPriorityMenu, setShowPriorityMenu] = useState(false);

  const priorityColors: Record<string, string> = {
    low: 'text-green-500',
    medium: 'text-yellow-500',
    high: 'text-red-500',
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className={cn(
        'group flex items-center gap-2 p-2 rounded-lg hover:bg-accent/50 transition-colors',
        todo.status === 'completed' && 'opacity-50'
      )}
    >
      {/* Checkbox */}
      <button
        onClick={onToggle}
        className={cn(
          'flex-shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors',
          todo.status === 'completed'
            ? 'bg-green-500 border-green-500 text-white'
            : 'border-muted-foreground hover:border-primary'
        )}
      >
        {todo.status === 'completed' && <CheckCircle2 className="h-3 w-3" />}
      </button>

      {/* Content */}
      <span
        className={cn(
          'flex-1 text-sm',
          todo.status === 'completed' && 'line-through text-muted-foreground'
        )}
      >
        {todo.content}
      </span>

      {/* Priority Indicator */}
      <div className="relative">
        <button
          onClick={() => setShowPriorityMenu(!showPriorityMenu)}
          className={cn(
            'p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity',
            priorityColors[todo.priority || 'medium']
          )}
          title={`Priority: ${todo.priority}`}
        >
          <AlertCircle className="h-3 w-3" />
        </button>

        <AnimatePresence>
          {showPriorityMenu && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="absolute right-0 bottom-full mb-1 bg-card border rounded-lg shadow-lg py-1 z-10"
            >
              {(['low', 'medium', 'high'] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => {
                    onSetPriority(p);
                    setShowPriorityMenu(false);
                  }}
                  className={cn(
                    'w-full px-3 py-1 text-xs text-left hover:bg-accent capitalize',
                    todo.priority === p && 'bg-accent'
                  )}
                >
                  {p}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Delete */}
      <button
        onClick={onDelete}
        className="p-1 rounded text-destructive opacity-0 group-hover:opacity-100 hover:bg-destructive/10 transition-opacity"
      >
        <Trash2 className="h-3 w-3" />
      </button>
    </motion.div>
  );
}

export default TodoPanel;
