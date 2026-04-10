/**
 * NCO Web Downloader - Phase 7-8 Integration Example
 *
 * This file demonstrates how to integrate Build Pipeline and AI Learning System
 * into the Web Downloader workflow.
 *
 * Integration Points:
 * - MigrationPanel.tsx: Add build and deploy functionality
 * - WebDownloaderPage.tsx: Add learning system for recommendations
 */

import { useState } from 'react';
import { BuildPipeline, type BuildResult, type DeploymentResult, formatBuildError, formatBuildStats } from '@/lib/web-downloader/build-pipeline';
import { AILearningSystem, type Recommendation, type AnalysisReport, formatAnalysisReport } from '@/lib/web-downloader/ai-learning-system';

// Example 1: Integration in MigrationPanel.tsx
export function MigrationPanelWithBuild() {
  const [buildResult, setBuildResult] = useState<BuildResult | null>(null);
  const [deploymentResult, setDeploymentResult] = useState<DeploymentResult | null>(null);
  const [buildProgress, setBuildProgress] = useState({ step: '', progress: 0 });

  const handleBuildAndDeploy = async (projectPath: string) => {
    try {
      // Initialize build pipeline
      const pipeline = new BuildPipeline({
        projectPath,
        buildCommand: 'npm run build',
        deploymentPlatform: 'vercel',
        env: {
          NODE_ENV: 'production',
          NEXT_PUBLIC_API_URL: 'https://api.example.com'
        }
      });

      // Option 1: Monitor build in real-time
      for await (const progress of pipeline.monitorBuild()) {
        setBuildProgress({
          step: progress.step,
          progress: progress.progress
        });
        console.log(`${progress.step}: ${progress.progress}%`);
      }

      // Option 2: Execute build directly
      const result = await pipeline.executeBuild();
      setBuildResult(result);

      if (result.success) {
        // Display success message
        console.log('Build successful!');
        console.log(formatBuildStats(result.stats!));

        // Deploy to Vercel
        const deployment = await pipeline.deploy();
        setDeploymentResult(deployment);

        if (deployment.success) {
          console.log(`Deployed to: ${deployment.url}`);
        } else {
          console.error('Deployment failed:', deployment.errors);
        }
      } else {
        // Display errors
        console.error('Build failed:');
        result.errors.forEach(err => {
          console.error(formatBuildError(err));
        });
      }
    } catch (error) {
      console.error('Build pipeline error:', error);
    }
  };

  return (
    <div className="migration-panel">
      {/* Build Progress UI */}
      {buildProgress.progress > 0 && (
        <div className="build-progress">
          <p>{buildProgress.step}</p>
          <div className="progress-bar">
            <div
              className="progress-fill"
              style={{ width: `${buildProgress.progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Build Result UI */}
      {buildResult && (
        <div className="build-result">
          {buildResult.success ? (
            <div className="success">
              <h3>Build Successful!</h3>
              {buildResult.stats && (
                <pre>{formatBuildStats(buildResult.stats)}</pre>
              )}
            </div>
          ) : (
            <div className="error">
              <h3>Build Failed</h3>
              {buildResult.errors.map((err, i) => (
                <pre key={i}>{formatBuildError(err)}</pre>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Deployment Result UI */}
      {deploymentResult && deploymentResult.success && (
        <div className="deployment-result">
          <h3>Deployed Successfully!</h3>
          <a href={deploymentResult.url} target="_blank" rel="noopener noreferrer">
            {deploymentResult.url}
          </a>
        </div>
      )}

      {/* Action Button */}
      <button onClick={() => handleBuildAndDeploy('/path/to/project')}>
        Build & Deploy
      </button>
    </div>
  );
}

// Example 2: Integration in Download Workflow
export function DownloadWorkflowWithLearning() {
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [analysisReport, setAnalysisReport] = useState<AnalysisReport | null>(null);

  // Initialize learning system (do this once at app startup)
  const initializeLearningSystem = async () => {
    const learningSystem = new AILearningSystem();
    await learningSystem.initialize();
    return learningSystem;
  };

  const handleDownloadWithLearning = async (url: string) => {
    try {
      const learningSystem = await initializeLearningSystem();

      // 1. Get recommendations before download
      const recs = await learningSystem.getRecommendations(url);
      setRecommendations(recs);

      console.log('Recommendations:');
      recs.forEach(rec => {
        console.log(`[${rec.type}] ${rec.suggestion}`);
        console.log(`  Confidence: ${(rec.confidence * 100).toFixed(0)}%`);
        console.log(`  Reason: ${rec.reason}`);
      });

      // 2. Apply recommended settings
      const config = applyRecommendations(recs);

      // 3. Execute download
      const downloadResult = await executeDownload(url, config);

      // 4. Record download for future learning
      await learningSystem.recordDownload({
        id: `download-${Date.now()}`,
        url,
        timestamp: new Date(),
        success: downloadResult.success,
        duration: downloadResult.duration,
        fileSize: downloadResult.fileSize,
        errorType: downloadResult.error?.type,
        errorMessage: downloadResult.error?.message,
        config,
        metrics: {
          totalRequests: downloadResult.totalRequests,
          failedRequests: downloadResult.failedRequests,
          totalBytes: downloadResult.totalBytes,
          renderTime: downloadResult.renderTime,
          domContentLoaded: downloadResult.domContentLoaded
        }
      });

      // 5. User provides feedback (optional)
      if (downloadResult.success) {
        await learningSystem.recordFeedback({
          id: `feedback-${Date.now()}`,
          downloadId: downloadResult.id,
          timestamp: new Date(),
          rating: 4, // User rating 1-5
          issues: [],
          improvements: ['Faster download speed'],
          command: learningSystem.parseNaturalLanguageCommand('remove the badge')
        });
      }

      return downloadResult;
    } catch (error) {
      console.error('Download with learning error:', error);
    }
  };

  const showAnalysis = async () => {
    const learningSystem = await initializeLearningSystem();
    const report = await learningSystem.analyzePatterns();
    setAnalysisReport(report);
    console.log(formatAnalysisReport(report));
  };

  return (
    <div className="download-workflow">
      {/* Recommendations Display */}
      {recommendations.length > 0 && (
        <div className="recommendations">
          <h3>AI Recommendations</h3>
          {recommendations.map((rec, i) => (
            <div key={i} className="recommendation">
              <span className="badge">{rec.type}</span>
              <p>{rec.suggestion}</p>
              <small>Confidence: {(rec.confidence * 100).toFixed(0)}%</small>
            </div>
          ))}
        </div>
      )}

      {/* Analysis Report Display */}
      {analysisReport && (
        <div className="analysis-report">
          <h3>Learning System Analysis</h3>
          <pre>{formatAnalysisReport(analysisReport)}</pre>
        </div>
      )}

      {/* Action Buttons */}
      <button onClick={() => handleDownloadWithLearning('https://example.com')}>
        Download with AI
      </button>
      <button onClick={showAnalysis}>
        Show Analysis
      </button>
    </div>
  );
}

// Example 3: Natural Language Command Processing
export function NaturalLanguageCommandDemo() {
  const processCommand = async (userInput: string) => {
    const learningSystem = await new AILearningSystem().initialize().then(() => new AILearningSystem());
    const command = learningSystem.parseNaturalLanguageCommand(userInput);

    console.log('Parsed Command:', command);

    switch (command.intent) {
      case 'remove':
        console.log(`Removing: ${command.target}`);
        // Execute removal logic
        break;
      case 'replace':
        console.log(`Replacing: ${command.target} with ${command.parameters?.newValue}`);
        // Execute replacement logic
        break;
      case 'modify':
        console.log(`Modifying: ${command.target} - ${command.parameters?.modification}`);
        // Execute modification logic
        break;
      case 'extract':
        console.log(`Extracting: ${command.target}`);
        // Execute extraction logic
        break;
      default:
        console.log('Unknown command');
    }
  };

  return (
    <div className="nlp-command-demo">
      <input
        type="text"
        placeholder="Enter command (e.g., 'remove the badge')"
        onKeyPress={(e) => {
          if (e.key === 'Enter') {
            processCommand(e.currentTarget.value);
          }
        }}
      />
      <p className="examples">
        Examples:
        <br />- "remove the badge from navigation"
        <br />- "replace logo with my-logo.png"
        <br />- "make the header sticky"
        <br />- "extract the pricing table"
      </p>
    </div>
  );
}

// Helper functions
function applyRecommendations(recommendations: Recommendation[]) {
  const config: any = {
    timeout: 30000,
    blockResources: ['image'],
    captureScreenshots: true,
    downloadAssets: true
  };

  for (const rec of recommendations) {
    if (rec.type === 'timeout' && rec.confidence > 0.8) {
      // Extract timeout value from suggestion
      const match = rec.suggestion.match(/(\d+) seconds/);
      if (match) {
        config.timeout = parseInt(match[1]) * 1000;
      }
    }
    if (rec.type === 'config' && rec.confidence > 0.8) {
      // Apply recommended config
      // This would be more complex in real implementation
    }
  }

  return config;
}

async function executeDownload(url: string, config: any) {
  // Mock download execution
  // In real implementation, this would call the actual download function
  return {
    id: `download-${Date.now()}`,
    success: true,
    duration: 5000,
    fileSize: 1024000,
    totalRequests: 50,
    failedRequests: 2,
    totalBytes: 1024000,
    renderTime: 2000,
    domContentLoaded: 1500
  };
}

// Example 4: Complete Integration Flow
export async function completeIntegrationFlow(url: string, outputPath: string) {
  // 1. Initialize AI Learning System
  const learningSystem = new AILearningSystem();
  await learningSystem.initialize();

  // 2. Get recommendations
  const recommendations = await learningSystem.getRecommendations(url);
  console.log(`Found ${recommendations.length} recommendations`);

  // 3. Apply recommendations and download
  const config = applyRecommendations(recommendations);
  const downloadResult = await executeDownload(url, config);

  // 4. Record download
  await learningSystem.recordDownload({
    id: downloadResult.id,
    url,
    timestamp: new Date(),
    success: downloadResult.success,
    duration: downloadResult.duration,
    fileSize: downloadResult.fileSize,
    config,
    metrics: {
      totalRequests: downloadResult.totalRequests,
      failedRequests: downloadResult.failedRequests,
      totalBytes: downloadResult.totalBytes,
      renderTime: downloadResult.renderTime,
      domContentLoaded: downloadResult.domContentLoaded
    }
  });

  if (!downloadResult.success) {
    console.error('Download failed');
    return;
  }

  // 5. Build downloaded project
  const pipeline = new BuildPipeline({
    projectPath: outputPath,
    deploymentPlatform: 'vercel'
  });

  const buildResult = await pipeline.executeBuild();

  if (!buildResult.success) {
    console.error('Build failed:');
    buildResult.errors.forEach(err => console.error(formatBuildError(err)));
    return;
  }

  console.log('Build succeeded!');
  console.log(formatBuildStats(buildResult.stats!));

  // 6. Deploy
  const deployment = await pipeline.deploy();

  if (deployment.success) {
    console.log(`Deployed to: ${deployment.url}`);
  } else {
    console.error('Deployment failed:', deployment.errors);
  }

  // 7. Show learning analysis
  const report = await learningSystem.analyzePatterns();
  console.log(formatAnalysisReport(report));
}
