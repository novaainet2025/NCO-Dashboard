import { Globe, Info, Plus, RefreshCw, Search } from 'lucide-react';

/**
 * MCP Tab - MCP Server Management Tab for AI Settings Page
 * Manages Model Context Protocol servers
 */

import { useState } from 'react';
import { useMCPs } from '@/lib/hooks';
import { MCPList } from '@/components/mcp/MCPList';
import { MCPForm } from '@/components/mcp/MCPForm';
import { MCPServerBrowser } from '@/components/mcp/MCPServerBrowser';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import type { MCPServer } from '@/types/api';
import { useToast } from '@/components/common/Toast';
import { useTranslation } from '@/lib/i18n';

export default function MCPTab() {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = useMCPs();
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [showBrowser, setShowBrowser] = useState(false);
  const toast = useToast();

  const mcps = data?.mcps || [];

  const filteredMCPs = mcps.filter((mcp: MCPServer) => {
    const query = searchQuery.toLowerCase();
    return (
      mcp.name.toLowerCase().includes(query) ||
      mcp.command?.toLowerCase().includes(query) ||
      mcp.description?.toLowerCase().includes(query)
    );
  });

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-4">
        {/* Search */}
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder={t('mcp.searchPlaceholder')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-card border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <button
            onClick={() => refetch()}
            className="flex items-center gap-2 px-4 py-2 bg-card border rounded-lg hover:bg-accent transition-colors"
          >
            <RefreshCw className="h-4 w-4" />
            {t('mcp.refresh')}
          </button>
          <button
            onClick={() => setShowBrowser(true)}
            className="flex items-center gap-2 px-4 py-2 bg-card border rounded-lg hover:bg-accent transition-colors"
          >
            <Globe className="h-4 w-4" />
            {t('mcp.browseServers')}
          </button>
          <button
            onClick={() => setShowAddForm(true)}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
          >
            <Plus className="h-4 w-4" />
            {t('mcp.addMcp')}
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-card border rounded-lg p-4">
          <div className="text-2xl font-bold">{mcps.length || 0}</div>
          <div className="text-sm text-muted-foreground">{t('mcp.totalMcps')}</div>
        </div>
        <div className="bg-card border rounded-lg p-4">
          <div className="text-2xl font-bold text-green-500">
            {mcps.filter((m: MCPServer) => m.enabled).length || 0}
          </div>
          <div className="text-sm text-muted-foreground">{t('mcp.enabled')}</div>
        </div>
        <div className="bg-card border rounded-lg p-4">
          <div className="text-2xl font-bold text-gray-500">
            {mcps.filter((m: MCPServer) => !m.enabled).length || 0}
          </div>
          <div className="text-sm text-muted-foreground">{t('mcp.disabled')}</div>
        </div>
      </div>

      {/* MCP List */}
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <LoadingSpinner size="lg" />
        </div>
      ) : filteredMCPs && filteredMCPs.length > 0 ? (
        <MCPList mcps={filteredMCPs} />
      ) : (
        <div className="bg-card border rounded-lg p-12 text-center">
          <div className="text-muted-foreground mb-4">
            {searchQuery ? 'No MCPs found matching your search' : 'No MCPs configured yet'}
          </div>
          {!searchQuery && (
            <button
              onClick={() => setShowAddForm(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
            >
              <Plus className="h-4 w-4" />
              Add Your First MCP
            </button>
          )}
        </div>
      )}

      {/* Info */}
      <div className="bg-muted/50 border rounded-lg p-4 text-sm">
        <p className="font-medium text-foreground mb-2">About MCP Servers</p>
        <ul className="list-disc list-inside space-y-1 text-muted-foreground">
          <li><strong>MCP:</strong> Model Context Protocol - standard for connecting AI to external tools</li>
          <li><strong>Enabled Servers:</strong> Available to all AI providers for tool use</li>
          <li><strong>Browse:</strong> Find and install official MCP servers from the marketplace</li>
          <li><strong>Custom:</strong> Add your own MCP servers with custom commands</li>
        </ul>
      </div>

      {/* Add MCP Form Modal */}
      {showAddForm && <MCPForm onClose={() => setShowAddForm(false)} />}

      {/* MCP Server Browser Modal */}
      {showBrowser && (
        <MCPServerBrowser
          onSelect={async (server) => {
            try {
              toast.info(`${server.package} 설치 중...`);

              const response = await fetch('/api/mcps', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  package: server.package,
                  name: server.name,
                })
              });

              const result = await response.json();

              if (result.success) {
                toast.success(`✅ ${server.package} 설치 완료! 모든 AI가 사용 가능합니다.`);
                refetch();
                return { success: true, mcp: result.mcp };
              } else {
                throw new Error(result.error || '설치 실패');
              }
            } catch (error: any) {
              toast.error(`❌ 설치 실패: ${error.message || 'MCP 설치 중 오류가 발생했습니다.'}`);
              return { success: false };
            }
          }}
          onClose={() => setShowBrowser(false)}
        />
      )}
    </div>
  );
}
