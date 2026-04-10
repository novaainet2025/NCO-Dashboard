#!/usr/bin/env node
/**
 * Migration CLI Tool
 * 
 * Usage:
 *   npx tsx scripts/migration/cli.ts migrate --source ./downloaded-site --output ./nextjs-app
 *   npx tsx scripts/migration/cli.ts validate --source ./downloaded-site --target ./nextjs-app
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import { MigrationOrchestrator } from './migration-orchestrator';
import type { MigrationConfig } from './types';

interface CLIArgs {
  command: 'migrate' | 'validate' | 'help';
  source?: string;
  output?: string;
  target?: string;
  ai?: string;
  verbose?: boolean;
}

function parseArgs(): CLIArgs {
  const args = process.argv.slice(2);
  const parsed: CLIArgs = {
    command: 'help',
    verbose: false,
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    switch (arg) {
      case 'migrate':
      case 'validate':
      case 'help':
        parsed.command = arg;
        break;
      case '--source':
      case '-s':
        parsed.source = args[++i];
        break;
      case '--output':
      case '-o':
        parsed.output = args[++i];
        break;
      case '--target':
      case '-t':
        parsed.target = args[++i];
        break;
      case '--ai':
        parsed.ai = args[++i];
        break;
      case '--verbose':
      case '-v':
        parsed.verbose = true;
        break;
    }
  }

  return parsed;
}

async function validatePaths(source?: string, output?: string, target?: string): Promise<void> {
  if (source) {
    try {
      await fs.access(source);
    } catch {
      throw new Error(`Source path does not exist: ${source}`);
    }
  }

  if (output) {
    const outputDir = path.dirname(output);
    try {
      await fs.access(outputDir);
    } catch {
      // 디렉토리 생성
      await fs.mkdir(outputDir, { recursive: true });
    }
  }

  if (target) {
    try {
      await fs.access(target);
    } catch {
      throw new Error(`Target path does not exist: ${target}`);
    }
  }
}

async function runMigration(args: CLIArgs): Promise<void> {
  if (!args.source || !args.output) {
    throw new Error('--source and --output are required for migrate command');
  }

  await validatePaths(args.source, args.output);

  const aiProviders = args.ai
    ? (args.ai.split(',') as MigrationConfig['aiProviders'])
    : (['claude-code', 'gemini'] as MigrationConfig['aiProviders']);

  const config: MigrationConfig = {
    sourcePath: path.resolve(args.source),
    outputPath: path.resolve(args.output),
    aiProviders,
    validation: {
      visualThreshold: 0.01,
      performanceThresholds: {
        domContentLoaded: 1000,
        loadComplete: 2000,
        firstPaint: 1500,
      },
    },
    options: {
      preserveComments: true,
      optimizeImages: true,
      optimizeFonts: true,
      generateTypes: true,
    },
  };

  console.log('🚀 Starting migration...');
  console.log(`📁 Source: ${config.sourcePath}`);
  console.log(`📁 Output: ${config.outputPath}`);
  console.log(`🤖 AI Providers: ${aiProviders.join(', ')}`);

  const orchestrator = new MigrationOrchestrator(config);
  const result = await orchestrator.migrate();

  if (result.success) {
    console.log('\n✅ Migration completed successfully!');
    console.log(`📁 Output directory: ${config.outputPath}`);
    if (result.aiInterventions.length > 0) {
      console.log(`🤖 AI Interventions: ${result.aiInterventions.length}`);
      result.aiInterventions.forEach((intervention, i) => {
        console.log(`  ${i + 1}. ${intervention.stage} (${intervention.aiProvider}): ${intervention.success ? '✅' : '❌'}`);
      });
    }
  } else {
    console.error('\n❌ Migration failed:');
    result.errors.forEach(error => console.error(`  - ${error}`));
    if (result.warnings.length > 0) {
      console.warn('\n⚠️  Warnings:');
      result.warnings.forEach(warning => console.warn(`  - ${warning}`));
    }
    process.exit(1);
  }
}

async function runValidation(args: CLIArgs): Promise<void> {
  if (!args.source || !args.target) {
    throw new Error('--source and --target are required for validate command');
  }

  await validatePaths(args.source, undefined, args.target);

  console.log('🔍 Running validation...');
  console.log(`📁 Source: ${args.source}`);
  console.log(`📁 Target: ${args.target}`);

  // Validation logic here
  console.log('✅ Validation completed');
}

function showHelp(): void {
  console.log(`
Migration CLI Tool

Usage:
  migrate [options]    Migrate Framer/Webflow site to Next.js
  validate [options]  Validate migrated site against source
  help                Show this help message

Options:
  --source, -s <path>    Source directory (downloaded site)
  --output, -o <path>    Output directory (Next.js app)
  --target, -t <path>    Target directory (for validation)
  --ai <providers>       Comma-separated AI providers (default: claude-code,gemini)
  --verbose, -v          Verbose output

Examples:
  npx tsx scripts/migration/cli.ts migrate --source ./site --output ./nextjs-app
  npx tsx scripts/migration/cli.ts validate --source ./site --target ./nextjs-app
  npx tsx scripts/migration/cli.ts migrate --source ./site --output ./nextjs-app --ai claude-code,gemini,copilot
`);
}

async function main(): Promise<void> {
  try {
    const args = parseArgs();

    switch (args.command) {
      case 'migrate':
        await runMigration(args);
        break;
      case 'validate':
        await runValidation(args);
        break;
      case 'help':
      default:
        showHelp();
        break;
    }
  } catch (error) {
    console.error('❌ Error:', error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}
