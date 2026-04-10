import React, { useState, useCallback } from 'react';
import {
  Settings,
  Plus,
  Trash2,
  ArrowRight,
  AlertCircle,
  Clock,
  Zap,
  Shield,
  ToggleLeft,
  ToggleRight,
  GripVertical
} from 'lucide-react';

export interface DelegationRule {
  id: string;
  sourceAI: string;
  targetAI: string;
  triggerCondition: 'timeout' | 'api_error' | 'rate_limit' | 'quality_fail';
  maxRetries: number;
  enabled: boolean;
}

interface AutoDelegationSettingsProps {
  rules: DelegationRule[];
  availableAIs: string[];
  onUpdateRules: (rules: DelegationRule[]) => void;
}

const CONDITION_LABELS: Record<DelegationRule['triggerCondition'], { label: string; icon: React.ReactNode; color: string }> = {
  timeout: { label: 'Timeout', icon: <Clock className="w-3 h-3" />, color: 'text-yellow-600' },
  api_error: { label: 'API Error', icon: <AlertCircle className="w-3 h-3" />, color: 'text-red-600' },
  rate_limit: { label: 'Rate Limit', icon: <Zap className="w-3 h-3" />, color: 'text-orange-600' },
  quality_fail: { label: 'Quality Fail', icon: <Shield className="w-3 h-3" />, color: 'text-purple-600' },
};

const AI_DISPLAY_NAMES: Record<string, string> = {
  'gemini': 'Gemini',
  'codex': 'Codex',
  'ollama': 'Ollama',
  'claude-code': 'Claude',
  'copilot': 'Copilot',
  'cursor-agent': 'Cursor',
};

export const AutoDelegationSettings: React.FC<AutoDelegationSettingsProps> = ({
  rules,
  availableAIs,
  onUpdateRules,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [newRule, setNewRule] = useState<Partial<DelegationRule>>({
    sourceAI: availableAIs[0] || '',
    targetAI: availableAIs[1] || '',
    triggerCondition: 'api_error',
    maxRetries: 3,
    enabled: true,
  });

  const handleToggleRule = useCallback((ruleId: string) => {
    const updatedRules = rules.map(rule =>
      rule.id === ruleId ? { ...rule, enabled: !rule.enabled } : rule
    );
    onUpdateRules(updatedRules);
  }, [rules, onUpdateRules]);

  const handleDeleteRule = useCallback((ruleId: string) => {
    const updatedRules = rules.filter(rule => rule.id !== ruleId);
    onUpdateRules(updatedRules);
  }, [rules, onUpdateRules]);

  const handleAddRule = useCallback(() => {
    if (!newRule.sourceAI || !newRule.targetAI) return;

    const rule: DelegationRule = {
      id: `rule-${Date.now()}`,
      sourceAI: newRule.sourceAI,
      targetAI: newRule.targetAI,
      triggerCondition: newRule.triggerCondition || 'api_error',
      maxRetries: newRule.maxRetries || 3,
      enabled: true,
    };

    onUpdateRules([...rules, rule]);
    setNewRule({
      sourceAI: availableAIs[0] || '',
      targetAI: availableAIs[1] || '',
      triggerCondition: 'api_error',
      maxRetries: 3,
      enabled: true,
    });
    setIsEditing(false);
  }, [newRule, rules, availableAIs, onUpdateRules]);

  const handleToggleAll = useCallback((enabled: boolean) => {
    const updatedRules = rules.map(rule => ({ ...rule, enabled }));
    onUpdateRules(updatedRules);
  }, [rules, onUpdateRules]);

  const enabledCount = rules.filter(r => r.enabled).length;

  return (
    <div className="space-y-4">
      {/* Header with global toggle */}
      <div className="flex items-center justify-between">
        <div className="text-sm text-muted-foreground">
          {enabledCount}/{rules.length} rules active
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleToggleAll(false)}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            Disable All
          </button>
          <button
            onClick={() => handleToggleAll(true)}
            className="text-xs text-blue-600 hover:text-blue-700"
          >
            Enable All
          </button>
        </div>
      </div>

      {/* Rules List */}
      {rules.length > 0 ? (
        <div className="space-y-2">
          {rules.map((rule) => {
            const condition = CONDITION_LABELS[rule.triggerCondition];
            return (
              <div
                key={rule.id}
                className={`flex items-center gap-2 p-2 rounded-lg border transition-colors ${
                  rule.enabled
                    ? 'bg-card border-border'
                    : 'bg-muted/30 border-border/50 opacity-60'
                }`}
              >
                <GripVertical className="w-4 h-4 text-muted-foreground cursor-grab" />

                {/* Rule visualization */}
                <div className="flex-1 flex items-center gap-2 text-sm">
                  <span className="font-medium text-foreground">
                    {AI_DISPLAY_NAMES[rule.sourceAI] || rule.sourceAI}
                  </span>

                  <div className={`flex items-center gap-1 px-2 py-0.5 rounded-full bg-muted ${condition.color}`}>
                    {condition.icon}
                    <span className="text-xs">{condition.label}</span>
                  </div>

                  <ArrowRight className="w-4 h-4 text-muted-foreground" />

                  <span className="font-medium text-foreground">
                    {AI_DISPLAY_NAMES[rule.targetAI] || rule.targetAI}
                  </span>

                  <span className="text-xs text-muted-foreground">
                    (max {rule.maxRetries} retries)
                  </span>
                </div>

                {/* Actions */}
                <button
                  onClick={() => handleToggleRule(rule.id)}
                  className="p-1 hover:bg-muted rounded"
                >
                  {rule.enabled ? (
                    <ToggleRight className="w-5 h-5 text-green-600" />
                  ) : (
                    <ToggleLeft className="w-5 h-5 text-muted-foreground" />
                  )}
                </button>
                <button
                  onClick={() => handleDeleteRule(rule.id)}
                  className="p-1 hover:bg-red-100 dark:hover:bg-red-900/30 rounded text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-4 text-muted-foreground text-sm">
          No delegation rules configured
        </div>
      )}

      {/* Add New Rule */}
      {isEditing ? (
        <div className="p-3 border border-dashed border-blue-300 dark:border-blue-700 rounded-lg bg-blue-50/50 dark:bg-blue-900/20 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Source AI</label>
              <select
                value={newRule.sourceAI}
                onChange={(e) => setNewRule({ ...newRule, sourceAI: e.target.value })}
                className="w-full px-2 py-1 text-sm border rounded bg-background"
              >
                {availableAIs.map(ai => (
                  <option key={ai} value={ai}>{AI_DISPLAY_NAMES[ai] || ai}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Target AI</label>
              <select
                value={newRule.targetAI}
                onChange={(e) => setNewRule({ ...newRule, targetAI: e.target.value })}
                className="w-full px-2 py-1 text-sm border rounded bg-background"
              >
                {availableAIs.filter(ai => ai !== newRule.sourceAI).map(ai => (
                  <option key={ai} value={ai}>{AI_DISPLAY_NAMES[ai] || ai}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Trigger Condition</label>
              <select
                value={newRule.triggerCondition}
                onChange={(e) => setNewRule({ ...newRule, triggerCondition: e.target.value as DelegationRule['triggerCondition'] })}
                className="w-full px-2 py-1 text-sm border rounded bg-background"
              >
                {Object.entries(CONDITION_LABELS).map(([key, { label }]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Max Retries</label>
              <input
                type="number"
                min={1}
                max={10}
                value={newRule.maxRetries}
                onChange={(e) => setNewRule({ ...newRule, maxRetries: parseInt(e.target.value) || 3 })}
                className="w-full px-2 py-1 text-sm border rounded bg-background"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              onClick={() => setIsEditing(false)}
              className="px-3 py-1 text-sm text-muted-foreground hover:bg-muted rounded"
            >
              Cancel
            </button>
            <button
              onClick={handleAddRule}
              className="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
            >
              Add Rule
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setIsEditing(true)}
          className="w-full flex items-center justify-center gap-2 py-2 border border-dashed border-border rounded-lg text-sm text-muted-foreground hover:border-blue-500 hover:text-blue-600 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Delegation Rule
        </button>
      )}
    </div>
  );
};

export default AutoDelegationSettings;
