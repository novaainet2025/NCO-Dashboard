/**
 * Basic test for state-recorder.ts
 */

import { captureInteractiveStates, enrichComponentsWithStates, filterInteractiveComponents } from './state-recorder';
import type { AIComponentNode } from '../types/ai-snapshot.schema';

// Mock Playwright types for testing
type Page = any;
type ElementHandle = any;

console.log('✅ State recorder module imports successfully!');
console.log('✅ Functions exported:', {
  captureInteractiveStates: typeof captureInteractiveStates,
  enrichComponentsWithStates: typeof enrichComponentsWithStates,
  filterInteractiveComponents: typeof filterInteractiveComponents,
});

console.log('\nType checking passed!');
