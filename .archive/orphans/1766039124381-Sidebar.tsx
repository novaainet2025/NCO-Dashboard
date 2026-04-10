import { useState, useEffect, useRef, useCallback } from 'react';
import { Home, Server, ShoppingBag, ClipboardList, Users, BookOpen, HeartPulse, Shield, ShieldCheck, UserCircle, ChevronLeft, ChevronRight, FolderTree, LayoutGrid, Grid3x3, GitBranch, Settings, MessageSquare, Network, Microscope } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

import type { PageType } from '../../types/app';

interface SidebarProps {
  onNavigate: (page: PageType) => void;
  currentPage: PageType;
  onCollapsedChange?: (collapsed: boolean) => void;
  onWidthChange?: (width: number) => void;
  onChatToggle?: () => void; // 사이드바 채팅 토글
  isChatOpen?: boolean; // 사이드바 채팅 열림 상태
}

interface NavSection {
  title: string;
  items: NavItem[];
}

interface NavItem {
  id: PageType;
  icon: any;
  label: string;
  description: string;
  badge?: string;
}

const MIN_WIDTH = 200;
const MAX_WIDTH = 400;
const DEFAULT_WIDTH = 288;
const COLLAPSED_WIDTH = 64;
const STORAGE_KEY = 'nco_sidebar_width';

export function Sidebar({ onNavigate, currentPage, onCollapsedChange, onWidthChange, onChatToggle, isChatOpen }: SidebarProps) {
  const { t } = useTranslation();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_WIDTH);
  const [isResizing, setIsResizing] = useState(false);
  const sidebarRef = useRef<HTMLElement>(null);

  // Load saved width
  useEffect(() => {
    const savedWidth = localStorage.getItem(STORAGE_KEY);
    if (savedWidth) {
      const width = parseInt(savedWidth);
      if (width >= MIN_WIDTH && width <= MAX_WIDTH) {
        setSidebarWidth(width);
      }
    }
  }, []);

  // Save width and notify parent
  useEffect(() => {
    if (!isCollapsed) {
      localStorage.setItem(STORAGE_KEY, sidebarWidth.toString());
    }
    onWidthChange?.(isCollapsed ? COLLAPSED_WIDTH : sidebarWidth);
  }, [sidebarWidth, isCollapsed, onWidthChange]);

  const handleToggleCollapse = () => {
    const newState = !isCollapsed;
    setIsCollapsed(newState);
    onCollapsedChange?.(newState);
  };

  // Resize handlers
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (isCollapsed) return;
    e.preventDefault();
    setIsResizing(true);
    document.body.classList.add('resizing');
  }, [isCollapsed]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;
      const newWidth = e.clientX;
      if (newWidth >= MIN_WIDTH && newWidth <= MAX_WIDTH) {
        setSidebarWidth(newWidth);
      }
    };

    const handleMouseUp = () => {
      if (isResizing) {
        setIsResizing(false);
        document.body.classList.remove('resizing');
      }
    };

    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing]);

  const navSections: NavSection[] = [
    {
      title: t('nav.core'),
      items: [
        { id: 'dashboard' as const, icon: Home, label: t('nav.dashboard'), description: t('nav.dashboard.desc') },
        { id: 'chat' as const, icon: MessageSquare, label: t('nav.chat') || 'Chat', description: t('nav.chat.desc') || 'AI Chat Interface' },
        { id: 'file-tree' as const, icon: FolderTree, label: t('nav.fileTree'), description: t('nav.fileTree.desc') },
        { id: 'topology' as const, icon: Network, label: 'System Topology', description: 'NCO Architecture UML', badge: 'New' },
      ]
    },
    {
      title: t('nav.unifiedPages'),
      items: [
        { id: 'tasks' as const, icon: LayoutGrid, label: t('nav.tasks'), description: t('nav.tasks.desc'), badge: 'New' },
        { id: 'monitoring' as const, icon: Shield, label: t('nav.monitoring'), description: t('nav.monitoring.desc'), badge: 'New' },
        { id: 'marketplace' as const, icon: ShoppingBag, label: t('nav.marketplace'), description: t('nav.marketplace.desc'), badge: 'New' },
        { id: 'personas' as const, icon: UserCircle, label: t('nav.personas'), description: t('nav.personas.desc'), badge: 'New' },
        { id: 'learning' as const, icon: BookOpen, label: t('nav.learning'), description: t('nav.learning.desc'), badge: 'New' },
        { id: 'security' as const, icon: ShieldCheck, label: 'Security', description: 'AI Security Operations', badge: 'ASOC' },
      ]
    },
    {
      title: t('nav.integration'),
      items: [
        { id: 'mcp' as const, icon: Server, label: t('nav.mcpServers'), description: t('nav.mcpServers.desc') },
        { id: 'collaboration' as const, icon: Users, label: t('nav.collaboration'), description: t('nav.collaboration.desc') },
        { id: 'checkpoints' as const, icon: GitBranch, label: t('nav.checkpoints'), description: t('nav.checkpoints.desc') },
        { id: 'settings' as const, icon: Settings, label: t('nav.aiSettings'), description: t('nav.aiSettings.desc'), badge: 'New' },
      ]
    },
    {
      title: t('nav.advanced'),
      items: [
        { id: 'matrix-view' as const, icon: Grid3x3, label: 'Matrix View', description: 'Multi-dimensional view' },
        { id: 'workspace-test' as const, icon: ClipboardList, label: 'Workspace Test', description: 'Task planning & testing' },
        { id: 'workspace-analyzer' as const, icon: Microscope, label: '워크스페이스 분석기', description: '통합 코드베이스 분석', badge: 'New' },
      ]
    }
  ];

  const currentWidth = isCollapsed ? COLLAPSED_WIDTH : sidebarWidth;

  return (
    <aside
      ref={sidebarRef}
      className="nco-sidebar left-0"
      style={{ width: `${currentWidth}px` }}
    >
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-border min-h-[60px]">
        {!isCollapsed && (
          <h2 className="text-lg font-semibold truncate">NCO Dashboard</h2>
        )}
        <button
          onClick={handleToggleCollapse}
          className="p-2 hover:bg-muted rounded-lg transition-colors ml-auto flex-shrink-0"
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCollapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
        </button>
      </div>

      {/* Navigation Items */}
      <nav className="flex-1 overflow-y-auto p-3 scrollbar-thin">
        <div className="space-y-5">
          {navSections.map((section) => (
            <div key={section.title}>
              {!isCollapsed && (
                <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-3">
                  {section.title}
                </h3>
              )}
              <div className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  // 채팅 항목은 사이드바 채팅이 열려 있을 때 활성화 표시
                  const isActive = item.id === 'chat' ? isChatOpen : currentPage === item.id;

                  return (
                    <button
                      key={item.id}
                      onClick={(e) => {
                        // 채팅 클릭 시 사이드바 채팅 열기 (onChatToggle이 있는 경우)
                        if (item.id === 'chat' && onChatToggle) {
                          e.preventDefault();
                          e.stopPropagation();
                          onChatToggle();
                          return;
                        }
                        onNavigate(item.id);
                      }}
                      className={`
                        w-full flex items-start gap-3 p-3 rounded-lg transition-all relative group
                        ${isActive
                          ? 'bg-primary text-primary-foreground shadow-md'
                          : 'hover:bg-muted'
                        }
                        ${isCollapsed ? 'justify-center' : ''}
                      `}
                      title={isCollapsed ? item.label : undefined}
                    >
                      <Icon className="h-5 w-5 flex-shrink-0 mt-0.5" />
                      {!isCollapsed && (
                        <div className="text-left flex-1 min-w-0">
                          <div className="font-medium text-sm flex items-center gap-2">
                            <span className="truncate">{item.label}</span>
                            {item.badge && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-green-500/20 text-green-600 dark:text-green-400 font-semibold flex-shrink-0">
                                {item.badge}
                              </span>
                            )}
                          </div>
                          <div className={`text-xs truncate ${isActive ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>
                            {item.description}
                          </div>
                        </div>
                      )}

                      {/* Tooltip for collapsed state */}
                      {isCollapsed && (
                        <div className="absolute left-full ml-2 px-3 py-2 bg-popover border border-border rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50 whitespace-nowrap">
                          <div className="font-medium text-sm">{item.label}</div>
                          <div className="text-xs text-muted-foreground">{item.description}</div>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </nav>

      {/* Footer */}
      {!isCollapsed && (
        <div className="p-4 border-t border-border">
          <div className="text-xs text-muted-foreground">
            <p className="font-medium mb-1">{t('nav.multiAiTask')}</p>
            <p className="text-xs opacity-70">v5.0</p>
          </div>
        </div>
      )}

      {/* Resize Handle */}
      {!isCollapsed && (
        <div
          className={`resize-handle resize-handle-right ${isResizing ? 'active' : ''}`}
          onMouseDown={handleMouseDown}
        />
      )}
    </aside>
  );
}
