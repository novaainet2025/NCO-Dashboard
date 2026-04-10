/**
 * Quality Dashboard Page
 *
 * Demo page showcasing the Quality Indicator component
 */

import { useState } from 'react';
import { Activity, AlertTriangle, Badge as BadgeIcon, Info, Monitor, TrendingUp } from 'lucide-react';
import { QualityIndicator } from '@/components/quality';
import { qualityStore } from '@/stores/quality-store';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export default function QualityDashboardPage() {
  const [simulationActive, setSimulationActive] = useState(false);

  const handleAddSampleIssue = () => {
    const severities: Array<'critical' | 'high' | 'medium' | 'low'> = [
      'critical',
      'high',
      'medium',
      'low',
    ];
    const categories: Array<'performance' | 'reliability' | 'maintainability' | 'security'> = [
      'performance',
      'reliability',
      'maintainability',
      'security',
    ];

    const messages = [
      'High memory usage detected',
      'Slow API response time',
      'Deprecated dependency found',
      'Security vulnerability in package',
      'Database connection timeout',
      'Code complexity threshold exceeded',
      'Test coverage below threshold',
      'SSL certificate expiring soon',
    ];

    const randomSeverity = severities[Math.floor(Math.random() * severities.length)];
    const randomCategory = categories[Math.floor(Math.random() * categories.length)];
    const randomMessage = messages[Math.floor(Math.random() * messages.length)];

    qualityStore.addIssue({
      severity: randomSeverity,
      category: randomCategory,
      message: randomMessage,
    });
  };

  const handleToggleSimulation = () => {
    setSimulationActive(!simulationActive);
  };

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Quality Dashboard</h1>
            <p className="text-muted-foreground mt-2">
              Monitor code quality metrics and system health in real-time
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="outline" className="text-sm">
              <Activity className="h-4 w-4 mr-1" />
              Live Monitoring
            </Badge>
          </div>
        </div>

        {/* Demo Controls */}
        <Card className="p-4 bg-blue-500/5 border-blue-500/20">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-blue-500/10 rounded-lg">
              <TrendingUp className="h-5 w-5 text-blue-500" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold mb-2">Demo Controls</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Test the quality indicator component with simulated data and issues
              </p>
              <div className="flex gap-3">
                <button
                  onClick={handleAddSampleIssue}
                  className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors text-sm font-medium"
                >
                  Add Sample Issue
                </button>
                <button
                  onClick={() => qualityStore.simulateUpdates()}
                  className="px-4 py-2 bg-secondary text-secondary-foreground rounded-md hover:bg-secondary/90 transition-colors text-sm font-medium"
                >
                  Simulate Metric Update
                </button>
                <button
                  onClick={handleToggleSimulation}
                  className={`px-4 py-2 rounded-md transition-colors text-sm font-medium ${
                    simulationActive
                      ? 'bg-red-500 text-white hover:bg-red-600'
                      : 'bg-green-500 text-white hover:bg-green-600'
                  }`}
                >
                  {simulationActive ? 'Stop Auto-Update' : 'Start Auto-Update'}
                </button>
              </div>
            </div>
          </div>
        </Card>

        {/* Quality Indicator - Full View */}
        <div>
          <div className="mb-4">
            <h2 className="text-xl font-semibold">Full Quality Indicator</h2>
            <p className="text-sm text-muted-foreground">
              Complete view with all metrics, trends, and issues
            </p>
          </div>
          <QualityIndicator
            autoRefresh={simulationActive}
            refreshInterval={3000}
            showTrends={true}
            showIssues={true}
            compact={false}
          />
        </div>

        {/* Quality Indicator - Compact View */}
        <div>
          <div className="mb-4">
            <h2 className="text-xl font-semibold">Compact Quality Indicator</h2>
            <p className="text-sm text-muted-foreground">
              Minimal view showing only the summary
            </p>
          </div>
          <QualityIndicator
            autoRefresh={false}
            showTrends={false}
            showIssues={false}
            compact={true}
          />
        </div>

        {/* Info Card */}
        <Card className="p-4 bg-muted/50">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-yellow-500 mt-0.5" />
            <div>
              <h3 className="font-semibold mb-2">About Quality Metrics</h3>
              <p className="text-sm text-muted-foreground mb-3">
                This component tracks various quality indicators across four main categories:
              </p>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="text-blue-500 font-semibold mt-0.5">Performance:</span>
                  <span>Response times, build times, and system performance metrics</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-green-500 font-semibold mt-0.5">Reliability:</span>
                  <span>Uptime, error rates, and system stability indicators</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-purple-500 font-semibold mt-0.5">Maintainability:</span>
                  <span>Code coverage, complexity, and maintainability scores</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-red-500 font-semibold mt-0.5">Security:</span>
                  <span>Security scores, vulnerability detection, and compliance metrics</span>
                </li>
              </ul>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
