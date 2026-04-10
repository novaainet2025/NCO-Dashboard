import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();

await page.goto('http://localhost:6260/n8n', { waitUntil: 'networkidle' });
await page.waitForTimeout(2000);

// Click on Editor tab directly
await page.click('text=편집기');
await page.waitForTimeout(2000);

// Take screenshot
await page.screenshot({ path: './temp-ing/flow-editor-test.png', fullPage: true });

// Check nodes
const nodes = await page.locator('.react-flow__node').count();
console.log('Found nodes:', nodes);

// Check React Flow wrapper
const wrapper = await page.locator('.react-flow__renderer').first();
const wrapperBox = await wrapper.boundingBox();
console.log('Wrapper box:', wrapperBox);

// Check individual node styles
if (nodes > 0) {
  const nodeEl = page.locator('.react-flow__node').first();
  const styles = await nodeEl.evaluate(el => {
    const computed = window.getComputedStyle(el);
    return {
      cursor: computed.cursor,
      pointerEvents: computed.pointerEvents,
      position: computed.position,
      transform: computed.transform
    };
  });
  console.log('Node styles:', styles);
}

await browser.close();
