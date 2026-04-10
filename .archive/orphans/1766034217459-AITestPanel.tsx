import React, { useState, useEffect } from 'react';
import { Send, Users, Zap, MessageSquare, Radio, CheckCircle, XCircle, Clock, RefreshCw } from 'lucide-react';

interface AIStatus {
  name: string;
  status: 'online' | 'offline' | 'busy';
  lastActivity?: string;
}

interface TaskStatusData {
  taskId: string;
  ai: string;
  status: string;
  response?: string;
}

interface TestResult {
  id: string;
  type: 'single' | 'broadcast' | 'parallel' | 'discussion';
  ai?: string;
  ais?: string[];
  status: 'pending' | 'running' | 'completed' | 'failed';
  message: string;
  response?: string;
  startTime: number;
  endTime?: number;
  taskIds?: string[];
  taskStatuses?: TaskStatusData[];
}

export const AITestPanel: React.FC = () => {
  const [aiStatuses, setAiStatuses] = useState<AIStatus[]>([]);
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedAIs, setSelectedAIs] = useState<string[]>(['gemini']);
  const [testMessage, setTestMessage] = useState('');
  const [testType, setTestType] = useState<'single' | 'broadcast' | 'parallel' | 'discussion'>('single');

  const availableAIs = ['gemini', 'codex', 'ollama', 'claude-code', 'cursor-agent', 'copilot'];

  // Fetch AI statuses
  const fetchAIStatuses = async () => {
    try {
      const response = await fetch('/api/daemons/status');
      const data = await response.json();
      if (data.daemons) {
        const statuses = Object.entries(data.daemons).map(([name, info]: [string, any]) => ({
          name,
          status: info.status === 'running' ? 'online' : 'offline',
          lastActivity: info.lastHeartbeat
        }));
        setAiStatuses(statuses as AIStatus[]);
      }
    } catch (err) {
      console.error('Failed to fetch AI statuses:', err);
    }
  };

  useEffect(() => {
    fetchAIStatuses();
    const interval = setInterval(fetchAIStatuses, 10000);
    return () => clearInterval(interval);
  }, []);

  // Poll task statuses for running tests
  const pollTaskStatuses = async () => {
    const runningTests = testResults.filter(r => r.status === 'running' && r.taskIds && r.taskIds.length > 0);
    if (runningTests.length === 0) return;

    for (const test of runningTests) {
      const taskStatuses: TaskStatusData[] = [];
      let allCompleted = true;
      let anyFailed = false;

      for (const taskId of test.taskIds || []) {
        try {
          const response = await fetch(`/api/chat/tasks/${taskId}/status`);
          const data = await response.json();

          const status = data.status || 'unknown';
          taskStatuses.push({
            taskId,
            ai: data.ai || data.to || 'unknown',
            status,
            response: data.result || data.response
          });

          if (status !== 'completed' && status !== 'failed') {
            allCompleted = false;
          }
          if (status === 'failed') {
            anyFailed = true;
          }
        } catch (err) {
          console.error(`Failed to fetch status for task ${taskId}:`, err);
        }
      }

      // Update test result with task statuses
      setTestResults(prev => prev.map(r => {
        if (r.id !== test.id) return r;

        const newStatus = allCompleted ? (anyFailed ? 'failed' : 'completed') : 'running';
        return {
          ...r,
          status: newStatus,
          taskStatuses,
          endTime: allCompleted ? Date.now() : undefined
        };
      }));
    }
  };

  // Poll running tasks every 2 seconds
  useEffect(() => {
    const hasRunningTests = testResults.some(r => r.status === 'running');
    if (!hasRunningTests) return;

    const interval = setInterval(pollTaskStatuses, 2000);
    return () => clearInterval(interval);
  }, [testResults]);

  const toggleAI = (ai: string) => {
    if (testType === 'single') {
      setSelectedAIs([ai]);
    } else {
      setSelectedAIs(prev =>
        prev.includes(ai) ? prev.filter(a => a !== ai) : [...prev, ai]
      );
    }
  };

  // Send single AI test
  const sendSingleTest = async () => {
    if (!testMessage.trim() || selectedAIs.length === 0) return;

    const ai = selectedAIs[0];
    const testId = `test_${Date.now()}`;
    const newResult: TestResult = {
      id: testId,
      type: 'single',
      ai,
      status: 'running',
      message: testMessage,
      startTime: Date.now()
    };
    setTestResults(prev => [newResult, ...prev]);
    setLoading(true);

    try {
      const response = await fetch('/api/chat/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace: 'default',
          content: testMessage,
          ai
        })
      });
      const data = await response.json();

      setTestResults(prev => prev.map(r =>
        r.id === testId
          ? { ...r, status: 'completed', taskIds: [data.taskId], endTime: Date.now() }
          : r
      ));
    } catch (err: any) {
      setTestResults(prev => prev.map(r =>
        r.id === testId
          ? { ...r, status: 'failed', response: err.message, endTime: Date.now() }
          : r
      ));
    }
    setLoading(false);
  };

  // Send broadcast test
  const sendBroadcastTest = async () => {
    if (!testMessage.trim() || selectedAIs.length === 0) return;

    const testId = `broadcast_${Date.now()}`;
    const newResult: TestResult = {
      id: testId,
      type: 'broadcast',
      ais: selectedAIs,
      status: 'running',
      message: testMessage,
      startTime: Date.now()
    };
    setTestResults(prev => [newResult, ...prev]);
    setLoading(true);

    try {
      const response = await fetch('/api/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: testMessage,
          ais: selectedAIs,
          workspace: 'default'
        })
      });
      const data = await response.json();

      setTestResults(prev => prev.map(r =>
        r.id === testId
          ? { ...r, status: data.success ? 'completed' : 'failed', taskIds: data.taskIds, endTime: Date.now() }
          : r
      ));
    } catch (err: any) {
      setTestResults(prev => prev.map(r =>
        r.id === testId
          ? { ...r, status: 'failed', response: err.message, endTime: Date.now() }
          : r
      ));
    }
    setLoading(false);
  };

  // Send parallel test
  const sendParallelTest = async () => {
    if (!testMessage.trim() || selectedAIs.length < 2) return;

    const testId = `parallel_${Date.now()}`;
    const newResult: TestResult = {
      id: testId,
      type: 'parallel',
      ais: selectedAIs,
      status: 'running',
      message: testMessage,
      startTime: Date.now()
    };
    setTestResults(prev => [newResult, ...prev]);
    setLoading(true);

    try {
      // Send to all selected AIs in parallel
      const promises = selectedAIs.map(ai =>
        fetch('/api/chat/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            workspace: 'default',
            content: `[Parallel Task] ${testMessage}`,
            ai
          })
        }).then(r => r.json())
      );

      const results = await Promise.allSettled(promises);
      const taskIds = results
        .filter((r): r is PromiseFulfilledResult<any> => r.status === 'fulfilled')
        .map(r => r.value.taskId)
        .filter(Boolean);

      setTestResults(prev => prev.map(r =>
        r.id === testId
          ? { ...r, status: 'completed', taskIds, endTime: Date.now() }
          : r
      ));
    } catch (err: any) {
      setTestResults(prev => prev.map(r =>
        r.id === testId
          ? { ...r, status: 'failed', response: err.message, endTime: Date.now() }
          : r
      ));
    }
    setLoading(false);
  };

  // Send discussion test
  const sendDiscussionTest = async () => {
    if (!testMessage.trim() || selectedAIs.length < 2) return;

    const testId = `discussion_${Date.now()}`;
    const newResult: TestResult = {
      id: testId,
      type: 'discussion',
      ais: selectedAIs,
      status: 'running',
      message: testMessage,
      startTime: Date.now()
    };
    setTestResults(prev => [newResult, ...prev]);
    setLoading(true);

    try {
      const discussionPrompt = `[AI Discussion Request]
Topic: ${testMessage}

You are participating in a multi-AI discussion with: ${selectedAIs.join(', ')}

Please provide your perspective on this topic. Be concise but insightful.
After your analysis, suggest one follow-up question for the other AIs.`;

      const response = await fetch('/api/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: discussionPrompt,
          ais: selectedAIs,
          workspace: 'default',
          type: 'discussion'
        })
      });
      const data = await response.json();

      setTestResults(prev => prev.map(r =>
        r.id === testId
          ? { ...r, status: data.success ? 'completed' : 'failed', taskIds: data.taskIds, endTime: Date.now() }
          : r
      ));
    } catch (err: any) {
      setTestResults(prev => prev.map(r =>
        r.id === testId
          ? { ...r, status: 'failed', response: err.message, endTime: Date.now() }
          : r
      ));
    }
    setLoading(false);
  };

  const handleSend = () => {
    switch (testType) {
      case 'single':
        sendSingleTest();
        break;
      case 'broadcast':
        sendBroadcastTest();
        break;
      case 'parallel':
        sendParallelTest();
        break;
      case 'discussion':
        sendDiscussionTest();
        break;
    }
    setTestMessage('');
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'failed':
        return <XCircle className="w-4 h-4 text-red-500" />;
      case 'running':
        return <RefreshCw className="w-4 h-4 text-blue-500 animate-spin" />;
      default:
        return <Clock className="w-4 h-4 text-gray-400" />;
    }
  };

  const getTestTypeIcon = (type: string) => {
    switch (type) {
      case 'single':
        return <Send className="w-4 h-4" />;
      case 'broadcast':
        return <Radio className="w-4 h-4" />;
      case 'parallel':
        return <Zap className="w-4 h-4" />;
      case 'discussion':
        return <MessageSquare className="w-4 h-4" />;
      default:
        return <Send className="w-4 h-4" />;
    }
  };

  return (
    <div className="bg-card rounded-lg border dark:border-border p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-blue-600" />
          <h3 className="text-lg font-semibold dark:text-foreground">AI Communication Test Panel</h3>
        </div>
        <button
          onClick={fetchAIStatuses}
          className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-md"
          title="Refresh AI status"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* AI Status Grid */}
      <div>
        <p className="text-sm text-muted-foreground mb-2">Available AI Agents (click to select)</p>
        <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
          {availableAIs.map(ai => {
            const status = aiStatuses.find(s => s.name === ai);
            const isSelected = selectedAIs.includes(ai);
            const isOnline = status?.status === 'online';

            return (
              <button
                key={ai}
                onClick={() => toggleAI(ai)}
                className={`p-3 rounded-lg border transition-all ${
                  isSelected
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/30'
                    : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                } ${!isOnline ? 'opacity-50' : ''}`}
              >
                <div className="flex flex-col items-center gap-1">
                  <div className={`w-2 h-2 rounded-full ${isOnline ? 'bg-green-500' : 'bg-gray-400'}`} />
                  <span className="text-xs font-medium dark:text-foreground">{ai}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Test Type Selection */}
      <div>
        <p className="text-sm text-muted-foreground mb-2">Test Type</p>
        <div className="flex gap-2 flex-wrap">
          {[
            { type: 'single', label: 'Single AI', icon: Send, desc: 'Send to one AI' },
            { type: 'broadcast', label: 'Broadcast', icon: Radio, desc: 'Send to all selected' },
            { type: 'parallel', label: 'Parallel', icon: Zap, desc: 'Execute simultaneously' },
            { type: 'discussion', label: 'Discussion', icon: MessageSquare, desc: 'AI-to-AI debate' }
          ].map(({ type, label, icon: Icon, desc }) => (
            <button
              key={type}
              onClick={() => setTestType(type as typeof testType)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition-all ${
                testType === type
                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300'
                  : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
              }`}
              title={desc}
            >
              <Icon className="w-4 h-4" />
              <span className="text-sm font-medium">{label}</span>
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          {testType === 'single' && 'Send a message to a single AI agent'}
          {testType === 'broadcast' && 'Broadcast the same message to all selected AIs'}
          {testType === 'parallel' && 'Execute the same task on multiple AIs simultaneously'}
          {testType === 'discussion' && 'Start a discussion topic among multiple AIs'}
        </p>
      </div>

      {/* Message Input */}
      <div className="space-y-2">
        <textarea
          value={testMessage}
          onChange={(e) => setTestMessage(e.target.value)}
          placeholder={
            testType === 'discussion'
              ? "Enter a topic for AI discussion (e.g., 'What is the best approach to error handling in distributed systems?')"
              : "Enter your test message..."
          }
          className="w-full p-3 border rounded-lg dark:bg-gray-800 dark:border-gray-700 dark:text-foreground min-h-[100px]"
        />
        <div className="flex justify-between items-center">
          <span className="text-sm text-muted-foreground">
            {testType !== 'single' && `Selected: ${selectedAIs.join(', ')}`}
            {testType === 'single' && `Target: ${selectedAIs[0] || 'None selected'}`}
          </span>
          <button
            onClick={handleSend}
            disabled={loading || !testMessage.trim() || selectedAIs.length === 0 ||
              ((testType === 'parallel' || testType === 'discussion') && selectedAIs.length < 2)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              getTestTypeIcon(testType)
            )}
            <span>
              {testType === 'single' && 'Send'}
              {testType === 'broadcast' && 'Broadcast'}
              {testType === 'parallel' && 'Execute Parallel'}
              {testType === 'discussion' && 'Start Discussion'}
            </span>
          </button>
        </div>
      </div>

      {/* Test Results */}
      {testResults.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="font-medium dark:text-foreground">Test Results</h4>
            <button
              onClick={() => setTestResults([])}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              Clear all
            </button>
          </div>
          <div className="space-y-2 max-h-[300px] overflow-y-auto">
            {testResults.map(result => (
              <div
                key={result.id}
                className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg border dark:border-gray-700"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {getTestTypeIcon(result.type)}
                    <span className="text-sm font-medium dark:text-foreground capitalize">{result.type}</span>
                    {result.ai && <span className="text-xs text-muted-foreground">({result.ai})</span>}
                    {result.ais && <span className="text-xs text-muted-foreground">({result.ais.join(', ')})</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    {getStatusIcon(result.status)}
                    {result.endTime && (
                      <span className="text-xs text-muted-foreground">
                        {((result.endTime - result.startTime) / 1000).toFixed(1)}s
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-1 truncate">{result.message}</p>

                {/* Task Status Details */}
                {result.taskStatuses && result.taskStatuses.length > 0 && (
                  <div className="mt-2 space-y-2">
                    {result.taskStatuses.map(taskStatus => (
                      <div
                        key={taskStatus.taskId}
                        className="p-2 bg-white dark:bg-gray-900 rounded border dark:border-gray-600"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                            {taskStatus.ai}
                          </span>
                          <span className={`text-xs px-2 py-0.5 rounded ${
                            taskStatus.status === 'completed'
                              ? 'bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300'
                              : taskStatus.status === 'failed'
                              ? 'bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-300'
                              : 'bg-yellow-100 dark:bg-yellow-900 text-yellow-700 dark:text-yellow-300'
                          }`}>
                            {taskStatus.status}
                          </span>
                        </div>
                        {taskStatus.response && (
                          <pre className="mt-1 text-xs text-gray-600 dark:text-gray-400 whitespace-pre-wrap max-h-32 overflow-y-auto">
                            {taskStatus.response.substring(0, 500)}
                            {taskStatus.response.length > 500 && '...'}
                          </pre>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Task IDs (shown only if no detailed statuses yet) */}
                {(!result.taskStatuses || result.taskStatuses.length === 0) && result.taskIds && result.taskIds.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {result.taskIds.map(taskId => (
                      <span
                        key={taskId}
                        className="text-xs bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded"
                      >
                        {taskId}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default AITestPanel;
