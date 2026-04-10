import { AIWebReconstructor } from './ai-web-reconstructor';
import fs from 'fs';
import path from 'path';

import { systemLogger } from '../logger';
async function runTest() {
  const reconstructor = new AIWebReconstructor();
  
  const url = 'https://pearl.framer.website';
  
  systemLogger.info(`Testing snapshot extraction for: ${url}`);
  
  try {
    const result = await reconstructor.snapshot(url, {
      headless: true,
      captureInteractions: true, 
      extractDesignSystem: true, 
    });
    
    systemLogger.info('\n--- Extraction Result ---');
    systemLogger.info(`URL: ${result.snapshot.metadata.url}`);
    systemLogger.info(`Title: ${result.snapshot.metadata.title}`);
    systemLogger.info(`Components: ${result.statistics.nodeCount}`);
    systemLogger.info(`Max Depth: ${result.statistics.depth}`);
    systemLogger.info(`Tokens (Approx): ${result.statistics.tokenCountApprox}`);
    systemLogger.info(`Time: ${result.statistics.extractionTimeMs}ms`);
    
    systemLogger.info('\n--- Design Tokens ---');
    systemLogger.info('Colors:', Object.keys(result.snapshot.designTokens.colors).length);
    systemLogger.info('Typography:', Object.keys(result.snapshot.designTokens.typography).length);
    systemLogger.info('Spacing Scale:', result.snapshot.designTokens.spacing);
    
    const interactiveNodes = result.snapshot.components.filter(n => 
      (n.states.hover && n.states.hover.hasChanges) || 
      (n.states.focus && n.states.focus.hasChanges)
    );
    systemLogger.info('\n--- Interactive Elements ---');
    systemLogger.info(`Found ${interactiveNodes.length} elements with states`);
    
    if (interactiveNodes.length > 0) {
      const sample = interactiveNodes[0];
      systemLogger.info(`Sample (${sample.type}):`, sample.states.hover?.changes);
    }

    const outDir = path.resolve(process.cwd(), 'output');
    if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);
    
    fs.writeFileSync(path.join(outDir, 'snapshot.json'), JSON.stringify(result.snapshot, null, 2));
    fs.writeFileSync(path.join(outDir, 'fullpage.jpg'), Buffer.from(result.screenshots.fullPage, 'base64'));
    
    systemLogger.info(`\nSaved snapshot to ${outDir}/snapshot.json`);
    
  } catch (error) {
    systemLogger.error('Test failed:', error);
    process.exit(1);
  }
}

runTest();
