/**
 * AI Settings Page - Enhanced
 * Central management for AI providers with real-time sync across all dashboard
 * Changes apply immediately to: Chat, Tasks, Monitoring, Health, Daemon Status
 */

import { useState, useEffect } from 'react';
import {
  Settings, Plus, Trash2, Power, PowerOff,
  Save, RefreshCw, CheckCircle, XCircle, AlertTriangle,
  Terminal, Bot, Cpu, Zap, Edit2, Eye, EyeOff,
  Activity, Clock, Gauge, MessageSquare, Users, Layers
} from 'lucide-react';
import { useAIProviders, AI_PROVIDER_EVENTS } from '../context/AIProviderContext';

// AI Provider configuration type (exported for other components)
export interface AIProviderConfig {
  id: string;
  name: string;
  displayName: string;
  enabled: boolean;
  status: 'online' | 'offline' | 'error' | 'unknown';
  endpoint?: string;
  apiKey?: string;
  model?: string;
  color: string;
  icon: 'bot' | 'cpu' | 'terminal' | 'zap';
  features: {
    streaming: boolean;
    discussion: boolean;
    parallel: boolean;
    consensus: boolean;
  };
  rateLimit?: {
    requestsPerMinute: number;
    tokensPerMinute: number;
  };
  createdAt: number;
  updatedAt: number;
}

const IconMap = {
  bot: Bot,
  cpu: Cpu,
  terminal: Terminal,
  zap: Zap,
};

const ColorOptions = [
  { value: 'bg-blue-500', label: 'Blue', preview: 'bg-blue-500' },
  { value: 'bg-green-500', label: 'Green', preview: 'bg-green-500' },
  { value: 'bg-purple-500', label: 'Purple', preview: 'bg-purple-500' },
  { value: 'bg-orange-500', label: 'Orange', preview: 'bg-orange-500' },
  { value: 'bg-cyan-500', label: 'Cyan', preview: 'bg-cyan-500' },
  { value: 'bg-pink-500', label: 'Pink', preview: 'bg-pink-500' },
  { value: 'bg-indigo-500', label: 'Indigo', preview: 'bg-indigo-500' },
  { value: 'bg-gray-500', label: 'Gray', preview: 'bg-gray-500' },
  { value: 'bg-red-500', label: 'Red', preview: 'bg-red-500' },
  { value: 'bg-yellow-500', label: 'Yellow', preview: 'bg-yellow-500' },
];

export default function AISettingsPage() {
  const {
    providers,
    enabledProviders,
    onlineProviders,
    disabledProviders,
    isLoading,
    lastUpdated,
    refreshProviders,
    toggleProvider,
    updateProvider,
    addProvider,
    removeProvider,
  } = useAIProviders();

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingProvider, setEditingProvider] = useState<AIProviderConfig | null>(null);
  const [showApiKeys, setShowApiKeys] = useState<Record<string, boolean>>({});
  const [newProvider, setNewProvider] = useState<Partial<AIProviderConfig>>({
    name: '',
    displayName: '',
    color: 'bg-indigo-500',
    icon: 'bot',
    features: { streaming: true, discussion: true, parallel: true, consensus: true },
  });

  const handleAddProvider = () => {
    if (!newProvider.name || !newProvider.displayName) return;

    addProvider({
      name: newProvider.name!.toLowerCase().replace(/\s+/g, '-'),
      displayName: newProvider.displayName!,
      enabled: true,
      status: 'unknown',
      color: newProvider.color || 'bg-indigo-500',
      icon: newProvider.icon || 'bot',
      features: newProvider.features || { streaming: true, discussion: true, parallel: true, consensus: true },
      endpoint: newProvider.endpoint,
      model: newProvider.model,
      rateLimit: newProvider.rateLimit,
    });

    setNewProvider({
      name: '',
      displayName: '',
      color: 'bg-indigo-500',
      icon: 'bot',
      features: { streaming: true, discussion: true, parallel: true, consensus: true },
    });
    setShowAddModal(false);
  };

  const handleRemoveProvider = (id: string) => {
    const provider = providers.find(p => p.id === id);
    if (confirm(`Remove ${provider?.displayName}? This will affect all dashboard components.`)) {
      removeProvider(id);
    }
  };

  const handleUpdateProvider = (id: string, updates: Partial<AIProviderConfig>) => {
    updateProvider(id, updates);
    setEditingProvider(null);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'online': return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'offline': return <XCircle className="w-4 h-4 text-gray-400" />;
      case 'error': return <AlertTriangle className="w-4 h-4 text-red-500" />;
      default: return <AlertTriangle className="w-4 h-4 text-yellow-500" />;
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'online': return 'Online';
      case 'offline': return 'Offline';
      case 'error': return 'Error';
      default: return 'Unknown';
    }
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleString('ko-KR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Settings className="w-8 h-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">AI Provider Settings</h1>
            <p className="text-sm text-muted-foreground">
              Manage AI providers - changes apply instantly across all NCO Dashboard
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground">
            Last updated: {formatDate(lastUpdated)}
          </span>
          <button
            onClick={refreshProviders}
            className="flex items-center gap-2 px-4 py-2 bg-muted hover:bg-muted/80 rounded-lg transition"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-card border rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <Layers className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Total</span>
          </div>
          <div className="text-2xl font-bold">{providers.length}</div>
        </div>
        <div className="bg-card border rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <Power className="w-4 h-4 text-green-500" />
            <span className="text-sm text-muted-foreground">Enabled</span>
          </div>
          <div className="text-2xl font-bold text-green-500">{enabledProviders.length}</div>
        </div>
        <div className="bg-card border rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <Activity className="w-4 h-4 text-blue-500" />
            <span className="text-sm text-muted-foreground">Online</span>
          </div>
          <div className="text-2xl font-bold text-blue-500">{onlineProviders.length}</div>
        </div>
        <div className="bg-card border rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <PowerOff className="w-4 h-4 text-gray-400" />
            <span className="text-sm text-muted-foreground">Disabled</span>
          </div>
          <div className="text-2xl font-bold text-gray-400">{disabledProviders.length}</div>
        </div>
      </div>

      {/* Sync Notice */}
      <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-4 flex items-start gap-3">
        <Activity className="w-5 h-5 text-blue-500 mt-0.5" />
        <div>
          <p className="font-medium text-blue-500">Real-time Sync Active</p>
          <p className="text-sm text-muted-foreground">
            Changes are automatically synced to: Chat modes, Task delegation, Daemon status,
            Health monitoring, and all AI-related components.
          </p>
        </div>
      </div>

      {/* Provider List */}
      <div className="bg-card border rounded-lg">
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="font-semibold">AI Providers ({providers.length})</h2>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-sm hover:bg-primary/90 transition"
          >
            <Plus className="w-4 h-4" />
            Add Provider
          </button>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center p-8">
            <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="divide-y">
            {providers.map(provider => {
              const Icon = IconMap[provider.icon] || Bot;
              const isEditing = editingProvider?.id === provider.id;

              return (
                <div key={provider.id} className={`p-4 transition ${!provider.enabled ? 'opacity-60' : ''}`}>
                  <div className="flex items-start gap-4">
                    {/* Icon & Color */}
                    <div className={`w-12 h-12 rounded-lg ${provider.color} flex items-center justify-center flex-shrink-0`}>
                      <Icon className="w-6 h-6 text-white" />
                    </div>

                    {/* Main Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-semibold text-lg">{provider.displayName}</span>
                        {getStatusIcon(provider.status)}
                        <span className={`text-xs px-2 py-0.5 rounded-full ${
                          provider.status === 'online' ? 'bg-green-500/10 text-green-500' :
                          provider.status === 'error' ? 'bg-red-500/10 text-red-500' :
                          'bg-gray-500/10 text-gray-500'
                        }`}>
                          {getStatusText(provider.status)}
                        </span>
                        {!provider.enabled && (
                          <span className="text-xs px-2 py-0.5 bg-yellow-500/10 text-yellow-500 rounded-full">
                            Disabled
                          </span>
                        )}
                      </div>

                      {/* Details Grid */}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-3 text-sm">
                        <div>
                          <span className="text-muted-foreground">ID:</span>
                          <span className="ml-2 font-mono">{provider.id}</span>
                        </div>
                        {provider.model && (
                          <div>
                            <span className="text-muted-foreground">Model:</span>
                            <span className="ml-2">{provider.model}</span>
                          </div>
                        )}
                        {provider.endpoint && (
                          <div className="col-span-2">
                            <span className="text-muted-foreground">Endpoint:</span>
                            <span className="ml-2 font-mono text-xs">{provider.endpoint}</span>
                          </div>
                        )}
                        {provider.rateLimit && (
                          <>
                            <div>
                              <span className="text-muted-foreground">RPM:</span>
                              <span className="ml-2">{provider.rateLimit.requestsPerMinute}</span>
                            </div>
                            <div>
                              <span className="text-muted-foreground">TPM:</span>
                              <span className="ml-2">{provider.rateLimit.tokensPerMinute?.toLocaleString()}</span>
                            </div>
                          </>
                        )}
                      </div>

                      {/* Features */}
                      <div className="flex flex-wrap items-center gap-2 mt-3">
                        {provider.features.streaming && (
                          <span className="text-xs px-2 py-1 bg-blue-500/10 text-blue-500 rounded flex items-center gap-1">
                            <MessageSquare className="w-3 h-3" /> Streaming
                          </span>
                        )}
                        {provider.features.parallel && (
                          <span className="text-xs px-2 py-1 bg-green-500/10 text-green-500 rounded flex items-center gap-1">
                            <Layers className="w-3 h-3" /> Parallel
                          </span>
                        )}
                        {provider.features.discussion && (
                          <span className="text-xs px-2 py-1 bg-purple-500/10 text-purple-500 rounded flex items-center gap-1">
                            <Users className="w-3 h-3" /> Discussion
                          </span>
                        )}
                        {provider.features.consensus && (
                          <span className="text-xs px-2 py-1 bg-orange-500/10 text-orange-500 rounded flex items-center gap-1">
                            <CheckCircle className="w-3 h-3" /> Consensus
                          </span>
                        )}
                      </div>

                      {/* Timestamps */}
                      {(provider.createdAt || provider.updatedAt) && (
                        <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
                          {provider.createdAt && (
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              Created: {formatDate(provider.createdAt)}
                            </span>
                          )}
                          {provider.updatedAt && (
                            <span className="flex items-center gap-1">
                              <RefreshCw className="w-3 h-3" />
                              Updated: {formatDate(provider.updatedAt)}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        onClick={() => setEditingProvider(provider)}
                        className="p-2 rounded-lg bg-muted hover:bg-muted/80 transition"
                        title="Edit"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => toggleProvider(provider.id)}
                        className={`p-2 rounded-lg transition ${
                          provider.enabled
                            ? 'bg-green-500/10 text-green-500 hover:bg-green-500/20'
                            : 'bg-muted text-muted-foreground hover:bg-muted/80'
                        }`}
                        title={provider.enabled ? 'Disable' : 'Enable'}
                      >
                        {provider.enabled ? <Power className="w-4 h-4" /> : <PowerOff className="w-4 h-4" />}
                      </button>
                      <button
                        onClick={() => handleRemoveProvider(provider.id)}
                        className="p-2 rounded-lg bg-red-500/10 text-red-500 hover:bg-red-500/20 transition"
                        title="Remove"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add Provider Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-card border rounded-lg w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-semibold">Add New AI Provider</h3>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Provider ID *</label>
                  <input
                    type="text"
                    value={newProvider.name || ''}
                    onChange={e => setNewProvider(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="my-custom-ai"
                    className="w-full mt-1 px-3 py-2 bg-muted border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Display Name *</label>
                  <input
                    type="text"
                    value={newProvider.displayName || ''}
                    onChange={e => setNewProvider(prev => ({ ...prev, displayName: e.target.value }))}
                    placeholder="My Custom AI"
                    className="w-full mt-1 px-3 py-2 bg-muted border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>

              <div>
                <label className="text-sm font-medium">Endpoint (Optional)</label>
                <input
                  type="text"
                  value={newProvider.endpoint || ''}
                  onChange={e => setNewProvider(prev => ({ ...prev, endpoint: e.target.value }))}
                  placeholder="http://localhost:8000"
                  className="w-full mt-1 px-3 py-2 bg-muted border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Model</label>
                  <input
                    type="text"
                    value={newProvider.model || ''}
                    onChange={e => setNewProvider(prev => ({ ...prev, model: e.target.value }))}
                    placeholder="gpt-4, llama-3"
                    className="w-full mt-1 px-3 py-2 bg-muted border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Icon</label>
                  <select
                    value={newProvider.icon}
                    onChange={e => setNewProvider(prev => ({ ...prev, icon: e.target.value as any }))}
                    className="w-full mt-1 px-3 py-2 bg-muted border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="bot">Bot</option>
                    <option value="cpu">CPU</option>
                    <option value="terminal">Terminal</option>
                    <option value="zap">Zap</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium">Color</label>
                <div className="flex flex-wrap gap-2 mt-2">
                  {ColorOptions.map(color => (
                    <button
                      key={color.value}
                      onClick={() => setNewProvider(prev => ({ ...prev, color: color.value }))}
                      className={`w-8 h-8 rounded-lg ${color.preview} ${
                        newProvider.color === color.value ? 'ring-2 ring-primary ring-offset-2' : ''
                      }`}
                      title={color.label}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="text-sm font-medium">Rate Limits (Optional)</label>
                <div className="grid grid-cols-2 gap-4 mt-2">
                  <div>
                    <label className="text-xs text-muted-foreground">Requests/min</label>
                    <input
                      type="number"
                      value={newProvider.rateLimit?.requestsPerMinute || ''}
                      onChange={e => setNewProvider(prev => ({
                        ...prev,
                        rateLimit: { ...prev.rateLimit, requestsPerMinute: parseInt(e.target.value) || 0, tokensPerMinute: prev.rateLimit?.tokensPerMinute || 0 }
                      }))}
                      placeholder="60"
                      className="w-full mt-1 px-3 py-2 bg-muted border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Tokens/min</label>
                    <input
                      type="number"
                      value={newProvider.rateLimit?.tokensPerMinute || ''}
                      onChange={e => setNewProvider(prev => ({
                        ...prev,
                        rateLimit: { ...prev.rateLimit, tokensPerMinute: parseInt(e.target.value) || 0, requestsPerMinute: prev.rateLimit?.requestsPerMinute || 0 }
                      }))}
                      placeholder="100000"
                      className="w-full mt-1 px-3 py-2 bg-muted border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium">Features</label>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  {['streaming', 'discussion', 'parallel', 'consensus'].map(feature => (
                    <label key={feature} className="flex items-center gap-2 p-2 bg-muted rounded-lg cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newProvider.features?.[feature as keyof typeof newProvider.features] ?? true}
                        onChange={e => setNewProvider(prev => ({
                          ...prev,
                          features: { ...prev.features!, [feature]: e.target.checked }
                        }))}
                        className="rounded"
                      />
                      <span className="text-sm capitalize">{feature}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t">
              <button
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 bg-muted hover:bg-muted/80 rounded-lg transition"
              >
                Cancel
              </button>
              <button
                onClick={handleAddProvider}
                disabled={!newProvider.name || !newProvider.displayName}
                className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition disabled:opacity-50"
              >
                Add Provider
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Provider Modal */}
      {editingProvider && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-card border rounded-lg w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-semibold">Edit {editingProvider.displayName}</h3>

            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium">Display Name</label>
                <input
                  type="text"
                  value={editingProvider.displayName}
                  onChange={e => setEditingProvider({ ...editingProvider, displayName: e.target.value })}
                  className="w-full mt-1 px-3 py-2 bg-muted border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <label className="text-sm font-medium">Endpoint</label>
                <input
                  type="text"
                  value={editingProvider.endpoint || ''}
                  onChange={e => setEditingProvider({ ...editingProvider, endpoint: e.target.value })}
                  placeholder="http://localhost:8000"
                  className="w-full mt-1 px-3 py-2 bg-muted border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <label className="text-sm font-medium">Model</label>
                <input
                  type="text"
                  value={editingProvider.model || ''}
                  onChange={e => setEditingProvider({ ...editingProvider, model: e.target.value })}
                  placeholder="gpt-4, llama-3"
                  className="w-full mt-1 px-3 py-2 bg-muted border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <label className="text-sm font-medium">Color</label>
                <div className="flex flex-wrap gap-2 mt-2">
                  {ColorOptions.map(color => (
                    <button
                      key={color.value}
                      onClick={() => setEditingProvider({ ...editingProvider, color: color.value })}
                      className={`w-8 h-8 rounded-lg ${color.preview} ${
                        editingProvider.color === color.value ? 'ring-2 ring-primary ring-offset-2' : ''
                      }`}
                      title={color.label}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="text-sm font-medium">Rate Limits</label>
                <div className="grid grid-cols-2 gap-4 mt-2">
                  <div>
                    <label className="text-xs text-muted-foreground">Requests/min</label>
                    <input
                      type="number"
                      value={editingProvider.rateLimit?.requestsPerMinute || ''}
                      onChange={e => setEditingProvider({
                        ...editingProvider,
                        rateLimit: {
                          requestsPerMinute: parseInt(e.target.value) || 0,
                          tokensPerMinute: editingProvider.rateLimit?.tokensPerMinute || 0
                        }
                      })}
                      className="w-full mt-1 px-3 py-2 bg-muted border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Tokens/min</label>
                    <input
                      type="number"
                      value={editingProvider.rateLimit?.tokensPerMinute || ''}
                      onChange={e => setEditingProvider({
                        ...editingProvider,
                        rateLimit: {
                          requestsPerMinute: editingProvider.rateLimit?.requestsPerMinute || 0,
                          tokensPerMinute: parseInt(e.target.value) || 0
                        }
                      })}
                      className="w-full mt-1 px-3 py-2 bg-muted border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium">Features</label>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  {['streaming', 'discussion', 'parallel', 'consensus'].map(feature => (
                    <label key={feature} className="flex items-center gap-2 p-2 bg-muted rounded-lg cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingProvider.features[feature as keyof typeof editingProvider.features]}
                        onChange={e => setEditingProvider({
                          ...editingProvider,
                          features: { ...editingProvider.features, [feature]: e.target.checked }
                        })}
                        className="rounded"
                      />
                      <span className="text-sm capitalize">{feature}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t">
              <button
                onClick={() => setEditingProvider(null)}
                className="px-4 py-2 bg-muted hover:bg-muted/80 rounded-lg transition"
              >
                Cancel
              </button>
              <button
                onClick={() => handleUpdateProvider(editingProvider.id, editingProvider)}
                className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Info */}
      <div className="bg-muted/50 border rounded-lg p-4 text-sm">
        <p className="font-medium text-foreground mb-2">How AI Settings Work</p>
        <ul className="list-disc list-inside space-y-1 text-muted-foreground">
          <li><strong>Instant Sync:</strong> Changes apply immediately across Chat, Tasks, Monitoring, Health pages</li>
          <li><strong>Disabled Providers:</strong> Won't appear in AI selectors, won't receive tasks or chat messages</li>
          <li><strong>Custom Providers:</strong> Require NCO backend configuration (daemon scripts) to function</li>
          <li><strong>Status Updates:</strong> Automatically refreshed every 30 seconds from NCO backend</li>
          <li><strong>Persistence:</strong> Settings saved to browser localStorage and synced with backend</li>
        </ul>
      </div>
    </div>
  );
}
