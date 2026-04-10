import { test, expect } from '@playwright/test';
import * as fs from 'fs/promises';
import * as path from 'path';

const SITES = [
  {
    dir: 'dl-1766615144181-52mmmyp',
    name: 'congra-temlis',
    url: 'https://congra-temlis.webflow.io/',
  },
  {
    dir: 'dl-1766615144181-c1ult1y',
    name: 'wallettemplate',
    url: 'https://wallettemplate.framer.website/',
  },
  {
    dir: 'dl-1766615144180-f1qo8d3',
    name: 'oxbridge',
    url: 'https://oxbridge-template.webflow.io/',
  },
  { dir: 'dl-1766615144181-45k7n8w', name: 'vrtxs', url: 'https://vrtxs.webflow.io/' },
  {
    dir: 'dl-1766615144192-07qio2w',
    name: 'fitflow',
    url: 'https://fitflow-template.framer.website/',
  },
  { dir: 'dl-1766615144181-8kkmnju', name: 'awakeagency', url: 'https://awakeagency.webflow.io/' },
  { dir: 'dl-1766615144182-xz2drtr', name: 'vistraa', url: 'https://vistraa.webflow.io/' },
];

const OUT = 'temp-ing';

test.describe('Visual Comparison - 7 Sites', () => {
  test.beforeAll(async () => {
    await fs.mkdir(OUT, { recursive: true });
  });

  for (const site of SITES) {
    test(`${site.name} - visual comparison`, async ({ page }) => {
      test.setTimeout(60000);

      // Capture original
      console.log(`${site.name}: Capturing original...`);
      await page.goto(site.url, { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForTimeout(2000);
      await page.screenshot({ path: `${OUT}/${site.name}-original.png`, fullPage: false });

      // Capture local preview
      console.log(`${site.name}: Capturing local preview...`);
      const localUrl = `http://localhost:6260/api/downloader/preview/${site.dir}/index.html`;
      await page.goto(localUrl, { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForTimeout(2000);
      await page.screenshot({ path: `${OUT}/${site.name}-local.png`, fullPage: false });

      console.log(`${site.name}: Screenshots saved`);
    });
  }
});
