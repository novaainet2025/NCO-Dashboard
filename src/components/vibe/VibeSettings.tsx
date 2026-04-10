/**
 * VibeSettings Component
 *
 * Settings panel for OpenVibe Studio configuration.
 * Manages editor preferences, runtime settings, and AI configuration.
 */

import { memo, useState, useCallback, useEffect } from 'react';
import {
  Settings,
  X,
  Monitor,
  Code2,
  Terminal,
  Brain,
  Cloud,
  Shield,
  Palette,
  Keyboard,
  Save,
  RotateCcw,
  Check,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useVibeStore } from '@/stores/vibe-store';

interface VibeSettingsProps {
  isOpen: boolean;
  onClose: () => void;
}

type SettingsTab = 'editor' | 'appearance' | 'runtime' | 'ai' | 'security' | 'keyboard';

export const VibeSettings = memo(function VibeSettings({
  isOpen,
  onClose
}: VibeSettingsProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('editor');
  const [hasChanges, setHasChanges] = useState(false);

  const {
    editorTheme,
    fontSize,
    wordWrap,
    minimap,
    panelAnimationEnabled,
    setEditorTheme,
    setFontSize,
    setWordWrap,
    setMinimap,
    setPanelAnimationEnabled
  } = useVibeStore();

  // Local state for settings
  const [localSettings, setLocalSettings] = useState({
    editor: {
      theme: editorTheme,
      fontSize: fontSize,
      wordWrap: wordWrap,
      minimap: minimap,
      lineNumbers: true,
      autoSave: true,
      formatOnSave: true,
      tabSize: 2
    },
    appearance: {
      accentColor: 'purple' as 'purple' | 'blue' | 'green' | 'orange' | 'pink',
      panelAnimation: true,
      compactMode: false,
      showStatusBar: true,
    },
    runtime: {
      preferredRuntime: 'auto' as 'webcontainer' | 'e2b' | 'auto',
      autoInstallDeps: true,
      livePreview: true,
      hotReload: true,
      terminalRows: 24
    },
    ai: {
      showThinking: true,
      maxRetries: 3,
      autoHeal: true,
      confirmChanges: false,
      streamResponses: true
    },
    security: {
      sandboxMode: true,
      allowExternalUrls: false,
      commandWhitelist: true,
      maxFileSize: 10
    }
  });

  // Sync appearance.panelAnimation from store when modal opens
  useEffect(() => {
    if (isOpen) {
      setLocalSettings(prev => ({
        ...prev,
        appearance: {
          ...prev.appearance,
          panelAnimation: panelAnimationEnabled
        }
      }));
    }
  }, [isOpen, panelAnimationEnabled]);

  const handleChange = useCallback((
    category: keyof typeof localSettings,
    key: string,
    value: any
  ) => {
    if (category === 'appearance' && key === 'panelAnimation') {
      setPanelAnimationEnabled(Boolean(value));
    }
    setLocalSettings(prev => ({
      ...prev,
      [category]: {
        ...prev[category],
        [key]: value
      }
    }));
    setHasChanges(true);
  }, [setPanelAnimationEnabled]);

  const handleSave = useCallback(() => {
    // Apply editor settings
    setEditorTheme(localSettings.editor.theme);
    setFontSize(localSettings.editor.fontSize);
    setWordWrap(localSettings.editor.wordWrap);
    setMinimap(localSettings.editor.minimap);
    setPanelAnimationEnabled(localSettings.appearance.panelAnimation);

    setHasChanges(false);
    // Could also save to localStorage or API here
  }, [localSettings, setEditorTheme, setFontSize, setWordWrap, setMinimap, setPanelAnimationEnabled]);

  const handleReset = useCallback(() => {
    setLocalSettings(prev => ({
      ...prev,
      editor: {
        ...prev.editor,
        theme: 'vs-dark',
        fontSize: 14,
        wordWrap: 'on',
        minimap: true,
        lineNumbers: true,
        autoSave: true,
        formatOnSave: true,
        tabSize: 2
      }
    }));
    setHasChanges(true);
  }, []);

  const tabs: { id: SettingsTab; label: string; icon: typeof Settings }[] = [
    { id: 'editor', label: 'Editor', icon: Code2 },
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'runtime', label: 'Runtime', icon: Terminal },
    { id: 'ai', label: 'AI Assistant', icon: Brain },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'keyboard', label: 'Shortcuts', icon: Keyboard }
  ];

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          className="w-full max-w-3xl h-[80vh] bg-card border border-border rounded-2xl shadow-2xl overflow-hidden flex flex-col"
          onClick={e => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-border">
            <div className="flex items-center gap-3">
              <Settings className="w-5 h-5 text-purple-400" />
              <h2 className="text-lg font-bold">Settings</h2>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-muted rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 flex overflow-hidden">
            {/* Sidebar */}
            <div className="w-48 border-r border-border py-2">
              {tabs.map(tab => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
                      activeTab === tab.id
                        ? 'bg-purple-500/20 text-purple-400 border-r-2 border-purple-500'
                        : 'hover:bg-muted'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Main Content */}
            <div className="flex-1 overflow-y-auto p-6">
              {activeTab === 'editor' && (
                <EditorSettings
                  settings={localSettings.editor}
                  onChange={(key, value) => handleChange('editor', key, value)}
                />
              )}

              {activeTab === 'appearance' && (
                <AppearanceSettings
                  settings={localSettings.appearance}
                  onChange={(key, value) => handleChange('appearance', key, value)}
                />
              )}

              {activeTab === 'runtime' && (
                <RuntimeSettings
                  settings={localSettings.runtime}
                  onChange={(key, value) => handleChange('runtime', key, value)}
                />
              )}

              {activeTab === 'ai' && (
                <AISettings
                  settings={localSettings.ai}
                  onChange={(key, value) => handleChange('ai', key, value)}
                />
              )}

              {activeTab === 'security' && (
                <SecuritySettings
                  settings={localSettings.security}
                  onChange={(key, value) => handleChange('security', key, value)}
                />
              )}

              {activeTab === 'keyboard' && (
                <KeyboardShortcuts />
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between px-6 py-4 border-t border-border bg-muted/30">
            <button
              onClick={handleReset}
              className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-muted rounded-lg transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Reset to Defaults
            </button>

            <div className="flex items-center gap-2">
              <button
                onClick={onClose}
                className="px-4 py-2 text-sm hover:bg-muted rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={!hasChanges}
                className="flex items-center gap-2 px-4 py-2 text-sm bg-purple-500 text-white rounded-lg hover:bg-purple-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <Save className="w-4 h-4" />
                Save Changes
              </button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
});

// ============================================================================
// Appearance Settings
// ============================================================================

interface AppearanceSettingsProps {
  settings: {
    accentColor: string;
    panelAnimation: boolean;
    compactMode: boolean;
    showStatusBar: boolean;
  };
  onChange: (key: string, value: any) => void;
}

const AppearanceSettings = memo(function AppearanceSettings({
  settings,
  onChange
}: AppearanceSettingsProps) {
  const accentColors = [
    { id: 'purple', label: 'Purple', color: 'bg-purple-500' },
    { id: 'blue', label: 'Blue', color: 'bg-blue-500' },
    { id: 'green', label: 'Green', color: 'bg-green-500' },
    { id: 'orange', label: 'Orange', color: 'bg-orange-500' },
    { id: 'pink', label: 'Pink', color: 'bg-pink-500' },
  ];

  return (
    <div className="space-y-6">
      <h3 className="text-lg font-semibold mb-4">Appearance</h3>

      <SettingRow label="Accent Color" description="Choose the UI accent color">
        <div className="flex items-center gap-2">
          {accentColors.map(c => (
            <button
              key={c.id}
              onClick={() => onChange('accentColor', c.id)}
              className={`w-7 h-7 rounded-full ${c.color} transition-all ${
                settings.accentColor === c.id ? 'ring-2 ring-white ring-offset-2 ring-offset-gray-900 scale-110' : 'opacity-60 hover:opacity-100'
              }`}
              title={c.label}
            />
          ))}
        </div>
      </SettingRow>

      <div className="space-y-3">
        <ToggleSetting
          label="Panel Animations"
          description="Enable smooth panel transition animations"
          value={settings.panelAnimation}
          onChange={(value) => onChange('panelAnimation', value)}
        />
        <ToggleSetting
          label="Compact Mode"
          description="Reduce padding and spacing for more content"
          value={settings.compactMode}
          onChange={(value) => onChange('compactMode', value)}
        />
        <ToggleSetting
          label="Status Bar"
          description="Show status bar at the bottom"
          value={settings.showStatusBar}
          onChange={(value) => onChange('showStatusBar', value)}
        />
      </div>
    </div>
  );
});

// ============================================================================
// Editor Settings
// ============================================================================

interface EditorSettingsProps {
  settings: {
    theme: 'vs-dark' | 'light' | 'hc-black';
    fontSize: number;
    wordWrap: 'on' | 'off' | 'wordWrapColumn';
    minimap: boolean;
    lineNumbers: boolean;
    autoSave: boolean;
    formatOnSave: boolean;
    tabSize: number;
  };
  onChange: (key: string, value: any) => void;
}

const EditorSettings = memo(function EditorSettings({
  settings,
  onChange
}: EditorSettingsProps) {
  return (
    <div className="space-y-6">
      <h3 className="text-lg font-semibold mb-4">Editor Preferences</h3>

      {/* Theme */}
      <SettingRow
        label="Theme"
        description="Choose your preferred editor color scheme"
      >
        <select
          value={settings.theme}
          onChange={e => onChange('theme', e.target.value)}
          className="w-40 px-3 py-2 rounded-lg border border-border bg-muted text-sm"
        >
          <option value="vs-dark">Dark</option>
          <option value="light">Light</option>
          <option value="hc-black">High Contrast</option>
        </select>
      </SettingRow>

      {/* Font Size */}
      <SettingRow
        label="Font Size"
        description="Editor font size in pixels"
      >
        <div className="flex items-center gap-2">
          <input
            type="range"
            min={10}
            max={24}
            value={settings.fontSize}
            onChange={e => onChange('fontSize', parseInt(e.target.value))}
            className="w-32"
          />
          <span className="text-sm w-12">{settings.fontSize}px</span>
        </div>
      </SettingRow>

      {/* Tab Size */}
      <SettingRow
        label="Tab Size"
        description="Number of spaces per tab"
      >
        <select
          value={settings.tabSize}
          onChange={e => onChange('tabSize', parseInt(e.target.value))}
          className="w-20 px-3 py-2 rounded-lg border border-border bg-muted text-sm"
        >
          <option value={2}>2</option>
          <option value={4}>4</option>
          <option value={8}>8</option>
        </select>
      </SettingRow>

      {/* Word Wrap */}
      <SettingRow
        label="Word Wrap"
        description="Wrap long lines in the editor"
      >
        <select
          value={settings.wordWrap}
          onChange={e => onChange('wordWrap', e.target.value)}
          className="w-32 px-3 py-2 rounded-lg border border-border bg-muted text-sm"
        >
          <option value="on">On</option>
          <option value="off">Off</option>
          <option value="wordWrapColumn">At Column</option>
        </select>
      </SettingRow>

      {/* Toggle Settings */}
      <div className="space-y-3">
        <ToggleSetting
          label="Show Minimap"
          description="Display code minimap on the right side"
          value={settings.minimap}
          onChange={(value) => onChange('minimap', value)}
        />

        <ToggleSetting
          label="Line Numbers"
          description="Show line numbers in the gutter"
          value={settings.lineNumbers}
          onChange={(value) => onChange('lineNumbers', value)}
        />

        <ToggleSetting
          label="Auto Save"
          description="Automatically save files after changes"
          value={settings.autoSave}
          onChange={(value) => onChange('autoSave', value)}
        />

        <ToggleSetting
          label="Format on Save"
          description="Automatically format code when saving"
          value={settings.formatOnSave}
          onChange={(value) => onChange('formatOnSave', value)}
        />
      </div>
    </div>
  );
});

// ============================================================================
// Runtime Settings
// ============================================================================

interface RuntimeSettingsProps {
  settings: {
    preferredRuntime: 'webcontainer' | 'e2b' | 'auto';
    autoInstallDeps: boolean;
    livePreview: boolean;
    hotReload: boolean;
    terminalRows: number;
  };
  onChange: (key: string, value: any) => void;
}

const RuntimeSettings = memo(function RuntimeSettings({
  settings,
  onChange
}: RuntimeSettingsProps) {
  return (
    <div className="space-y-6">
      <h3 className="text-lg font-semibold mb-4">Runtime Configuration</h3>

      {/* Preferred Runtime */}
      <SettingRow
        label="Preferred Runtime"
        description="Choose between browser-based or cloud runtime"
      >
        <select
          value={settings.preferredRuntime}
          onChange={e => onChange('preferredRuntime', e.target.value)}
          className="w-44 px-3 py-2 rounded-lg border border-border bg-muted text-sm"
        >
          <option value="auto">Auto (Recommended)</option>
          <option value="webcontainer">WebContainer</option>
          <option value="e2b">E2B Cloud</option>
        </select>
      </SettingRow>

      {/* Info Box */}
      <div className="flex items-start gap-3 p-4 rounded-lg bg-blue-500/10 border border-blue-500/20">
        <Info className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
        <div className="text-sm">
          <p className="font-medium text-blue-400 mb-1">Runtime Info</p>
          <p className="text-muted-foreground">
            <strong>WebContainer:</strong> Runs in your browser (faster, no server needed)<br />
            <strong>E2B Cloud:</strong> Remote sandbox for Python/Docker workloads
          </p>
        </div>
      </div>

      {/* Terminal Rows */}
      <SettingRow
        label="Terminal Rows"
        description="Number of visible rows in the terminal"
      >
        <div className="flex items-center gap-2">
          <input
            type="range"
            min={12}
            max={48}
            value={settings.terminalRows}
            onChange={e => onChange('terminalRows', parseInt(e.target.value))}
            className="w-32"
          />
          <span className="text-sm w-12">{settings.terminalRows}</span>
        </div>
      </SettingRow>

      {/* Toggle Settings */}
      <div className="space-y-3">
        <ToggleSetting
          label="Auto Install Dependencies"
          description="Automatically install packages on project creation"
          value={settings.autoInstallDeps}
          onChange={(value) => onChange('autoInstallDeps', value)}
        />

        <ToggleSetting
          label="Live Preview"
          description="Show live preview as you code"
          value={settings.livePreview}
          onChange={(value) => onChange('livePreview', value)}
        />

        <ToggleSetting
          label="Hot Reload"
          description="Enable hot module replacement for faster updates"
          value={settings.hotReload}
          onChange={(value) => onChange('hotReload', value)}
        />
      </div>
    </div>
  );
});

// ============================================================================
// AI Settings
// ============================================================================

interface AISettingsProps {
  settings: {
    showThinking: boolean;
    maxRetries: number;
    autoHeal: boolean;
    confirmChanges: boolean;
    streamResponses: boolean;
  };
  onChange: (key: string, value: any) => void;
}

const AISettings = memo(function AISettings({
  settings,
  onChange
}: AISettingsProps) {
  return (
    <div className="space-y-6">
      <h3 className="text-lg font-semibold mb-4">AI Assistant</h3>

      {/* Max Retries */}
      <SettingRow
        label="Max Retries"
        description="Maximum retry attempts for failed operations"
      >
        <select
          value={settings.maxRetries}
          onChange={e => onChange('maxRetries', parseInt(e.target.value))}
          className="w-20 px-3 py-2 rounded-lg border border-border bg-muted text-sm"
        >
          <option value={1}>1</option>
          <option value={2}>2</option>
          <option value={3}>3</option>
          <option value={5}>5</option>
        </select>
      </SettingRow>

      {/* Toggle Settings */}
      <div className="space-y-3">
        <ToggleSetting
          label="Show Thinking Process"
          description="Display AI reasoning and planning steps"
          value={settings.showThinking}
          onChange={(value) => onChange('showThinking', value)}
        />

        <ToggleSetting
          label="Self-Healing Mode"
          description="Automatically fix errors and retry operations"
          value={settings.autoHeal}
          onChange={(value) => onChange('autoHeal', value)}
        />

        <ToggleSetting
          label="Stream Responses"
          description="Show AI responses as they are generated"
          value={settings.streamResponses}
          onChange={(value) => onChange('streamResponses', value)}
        />

        <ToggleSetting
          label="Confirm Changes"
          description="Ask before applying code changes"
          value={settings.confirmChanges}
          onChange={(value) => onChange('confirmChanges', value)}
        />
      </div>
    </div>
  );
});

// ============================================================================
// Security Settings
// ============================================================================

interface SecuritySettingsProps {
  settings: {
    sandboxMode: boolean;
    allowExternalUrls: boolean;
    commandWhitelist: boolean;
    maxFileSize: number;
  };
  onChange: (key: string, value: any) => void;
}

const SecuritySettings = memo(function SecuritySettings({
  settings,
  onChange
}: SecuritySettingsProps) {
  return (
    <div className="space-y-6">
      <h3 className="text-lg font-semibold mb-4">Security & Isolation</h3>

      {/* Max File Size */}
      <SettingRow
        label="Max File Size"
        description="Maximum allowed file size in megabytes"
      >
        <div className="flex items-center gap-2">
          <input
            type="range"
            min={1}
            max={50}
            value={settings.maxFileSize}
            onChange={e => onChange('maxFileSize', parseInt(e.target.value))}
            className="w-32"
          />
          <span className="text-sm w-12">{settings.maxFileSize}MB</span>
        </div>
      </SettingRow>

      {/* Toggle Settings */}
      <div className="space-y-3">
        <ToggleSetting
          label="Sandbox Mode"
          description="Run all code in isolated sandbox environment"
          value={settings.sandboxMode}
          onChange={(value) => onChange('sandboxMode', value)}
        />

        <ToggleSetting
          label="Command Whitelist"
          description="Only allow pre-approved terminal commands"
          value={settings.commandWhitelist}
          onChange={(value) => onChange('commandWhitelist', value)}
        />

        <ToggleSetting
          label="Allow External URLs"
          description="Allow fetching resources from external URLs"
          value={settings.allowExternalUrls}
          onChange={(value) => onChange('allowExternalUrls', value)}
        />
      </div>

      {/* BYOK API Keys Section (Phase 9) */}
      <div className="mt-6">
        <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <Cloud className="w-4 h-4 text-cyan-400" />
          API Keys (BYOK)
        </h4>
        <p className="text-xs text-muted-foreground mb-3">
          Add your own API keys for deployment and AI services. Keys are stored in your browser only.
        </p>
        <BYOKKeysSection />
      </div>

      {/* Warning */}
      <div className="flex items-start gap-3 p-4 rounded-lg bg-yellow-500/10 border border-yellow-500/20">
        <Shield className="w-5 h-5 text-yellow-400 flex-shrink-0 mt-0.5" />
        <div className="text-sm">
          <p className="font-medium text-yellow-400 mb-1">Security Notice</p>
          <p className="text-muted-foreground">
            Disabling sandbox mode or command whitelist may expose your system to risks.
            Only disable these settings if you understand the implications.
          </p>
        </div>
      </div>
    </div>
  );
});

/** BYOK Keys management inline section */
const BYOKKeysSection = memo(function BYOKKeysSection() {
  const { byokKeys, setBYOKKey, removeBYOKKey } = useVibeStore();
  const [editingProvider, setEditingProvider] = useState<string | null>(null);
  const [keyInput, setKeyInput] = useState('');

  const providers = [
    { id: 'openai', label: 'OpenAI', placeholder: 'sk-...' },
    { id: 'anthropic', label: 'Anthropic', placeholder: 'sk-ant-...' },
    { id: 'netlify', label: 'Netlify', placeholder: 'nfp_...' },
    { id: 'vercel', label: 'Vercel', placeholder: 'Bearer ...' },
  ];

  return (
    <div className="space-y-2">
      {providers.map(p => {
        const hasKey = !!byokKeys[p.id];
        const isEditing = editingProvider === p.id;
        return (
          <div key={p.id} className="flex items-center gap-2 text-xs">
            <span className="w-20 text-muted-foreground">{p.label}</span>
            {isEditing ? (
              <>
                <input
                  type="password"
                  value={keyInput}
                  onChange={e => setKeyInput(e.target.value)}
                  placeholder={p.placeholder}
                  className="flex-1 px-2 py-1 bg-background border border-border rounded text-xs focus:outline-none focus:ring-1 focus:ring-cyan-500"
                />
                <button
                  onClick={() => { setBYOKKey(p.id, keyInput); setEditingProvider(null); setKeyInput(''); }}
                  className="px-2 py-1 bg-cyan-500 text-white rounded text-xs"
                >Save</button>
                <button
                  onClick={() => { setEditingProvider(null); setKeyInput(''); }}
                  className="px-2 py-1 hover:bg-muted rounded text-xs"
                >Cancel</button>
              </>
            ) : (
              <>
                <span className={`flex-1 ${hasKey ? 'text-emerald-400' : 'text-muted-foreground'}`}>
                  {hasKey ? '••••••••' : 'Not set'}
                </span>
                <button
                  onClick={() => { setEditingProvider(p.id); setKeyInput(''); }}
                  className="px-2 py-1 hover:bg-muted rounded text-xs"
                >{hasKey ? 'Change' : 'Add'}</button>
                {hasKey && (
                  <button
                    onClick={() => removeBYOKKey(p.id)}
                    className="px-2 py-1 hover:bg-red-500/20 text-red-400 rounded text-xs"
                  >Remove</button>
                )}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
});

// ============================================================================
// Keyboard Shortcuts
// ============================================================================

const KeyboardShortcuts = memo(function KeyboardShortcuts() {
  const shortcuts = [
    { category: 'File Operations', items: [
      { keys: ['Ctrl', 'S'], description: 'Save file' },
      { keys: ['Ctrl', 'Shift', 'S'], description: 'Save all files' },
      { keys: ['Ctrl', 'N'], description: 'New file' },
      { keys: ['Ctrl', 'W'], description: 'Close file' }
    ]},
    { category: 'Editor', items: [
      { keys: ['Ctrl', 'Z'], description: 'Undo' },
      { keys: ['Ctrl', 'Shift', 'Z'], description: 'Redo' },
      { keys: ['Ctrl', 'F'], description: 'Find' },
      { keys: ['Ctrl', 'H'], description: 'Find and replace' },
      { keys: ['Ctrl', '/'], description: 'Toggle comment' },
      { keys: ['Alt', 'Shift', 'F'], description: 'Format document' }
    ]},
    { category: 'View', items: [
      { keys: ['Ctrl', 'B'], description: 'Toggle sidebar' },
      { keys: ['Ctrl', '`'], description: 'Toggle terminal' },
      { keys: ['Ctrl', 'Shift', 'P'], description: 'Command palette' },
      { keys: ['F11'], description: 'Toggle fullscreen' }
    ]},
    { category: 'AI Assistant', items: [
      { keys: ['Ctrl', 'Enter'], description: 'Send message' },
      { keys: ['Escape'], description: 'Cancel AI operation' },
      { keys: ['Ctrl', 'K'], description: 'Quick AI action' }
    ]}
  ];

  return (
    <div className="space-y-6">
      <h3 className="text-lg font-semibold mb-4">Keyboard Shortcuts</h3>

      {shortcuts.map(group => (
        <div key={group.category}>
          <h4 className="text-sm font-medium text-muted-foreground mb-3">{group.category}</h4>
          <div className="space-y-2">
            {group.items.map((shortcut, i) => (
              <div key={i} className="flex items-center justify-between py-2 border-b border-border/50">
                <span className="text-sm">{shortcut.description}</span>
                <div className="flex items-center gap-1">
                  {shortcut.keys.map((key, j) => (
                    <span key={j}>
                      <kbd className="px-2 py-1 text-xs rounded bg-muted border border-border font-mono">
                        {key}
                      </kbd>
                      {j < shortcut.keys.length - 1 && <span className="mx-1 text-muted-foreground">+</span>}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
});

// ============================================================================
// Shared Components
// ============================================================================

interface SettingRowProps {
  label: string;
  description: string;
  children: React.ReactNode;
}

const SettingRow = memo(function SettingRow({
  label,
  description,
  children
}: SettingRowProps) {
  return (
    <div className="flex items-center justify-between py-3 border-b border-border/50">
      <div>
        <div className="text-sm font-medium">{label}</div>
        <div className="text-xs text-muted-foreground">{description}</div>
      </div>
      {children}
    </div>
  );
});

interface ToggleSettingProps {
  label: string;
  description: string;
  value: boolean;
  onChange: (value: boolean) => void;
}

const ToggleSetting = memo(function ToggleSetting({
  label,
  description,
  value,
  onChange
}: ToggleSettingProps) {
  return (
    <div className="flex items-center justify-between py-3 border-b border-border/50">
      <div>
        <div className="text-sm font-medium">{label}</div>
        <div className="text-xs text-muted-foreground">{description}</div>
      </div>
      <button
        onClick={() => onChange(!value)}
        className={`relative w-11 h-6 rounded-full transition-colors ${
          value ? 'bg-purple-500' : 'bg-muted'
        }`}
      >
        <span
          className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${
            value ? 'left-6' : 'left-1'
          }`}
        />
      </button>
    </div>
  );
});

export default VibeSettings;
