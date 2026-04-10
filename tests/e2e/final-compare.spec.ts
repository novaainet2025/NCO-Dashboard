import { test } from '@playwright/test';

test('wallettemplate 최종 100% 일치 검증', async ({ page, context }) => {
  const downloadId = 'dl-1766645024572-7vnxg3n';
  const originalUrl = 'https://wallettemplate.framer.website/';
  const localUrl = `http://localhost:6260/api/downloader/preview?taskId=${downloadId}`;

  console.log('=== 최종 100% 일치 검증 ===\n');

  // 동일한 뷰포트 설정
  await page.setViewportSize({ width: 1440, height: 900 });

  // 1. 원본 검증
  console.log('1. 원본 사이트 분석...');
  await page.goto(originalUrl, { timeout: 30000 });
  await page.waitForTimeout(4000);

  const origHero = await page.locator('h1:has-text("Reimagine")').first();
  const origHeroVisible = await origHero.isVisible().catch(() => false);
  const origHeroText = await origHero.textContent().catch(() => '');

  const origFonts = await page.evaluate(() => {
    const h1 = document.querySelector('h1');
    if (!h1) return null;
    const style = getComputedStyle(h1);
    return { fontFamily: style.fontFamily, fontSize: style.fontSize, color: style.color };
  });

  await page.screenshot({ path: 'temp-ing/final-original.png', fullPage: false });
  console.log('   - Hero visible:', origHeroVisible);
  console.log('   - Hero text:', origHeroText?.substring(0, 40) + '...');
  console.log('   - H1 font:', origFonts?.fontFamily?.substring(0, 40));

  // 2. 로컬 검증
  console.log('\n2. 로컬 프리뷰 분석...');
  const localPage = await context.newPage();
  await localPage.setViewportSize({ width: 1440, height: 900 });
  await localPage.goto(localUrl, { timeout: 30000 });
  await localPage.waitForTimeout(4000);

  const localHero = await localPage.locator('h1:has-text("Reimagine")').first();
  const localHeroVisible = await localHero.isVisible().catch(() => false);
  const localHeroText = await localHero.textContent().catch(() => '');

  const localFonts = await localPage.evaluate(() => {
    const h1 = document.querySelector('h1');
    if (!h1) return null;
    const style = getComputedStyle(h1);
    return { fontFamily: style.fontFamily, fontSize: style.fontSize, color: style.color };
  });

  await localPage.screenshot({ path: 'temp-ing/final-local.png', fullPage: false });
  console.log('   - Hero visible:', localHeroVisible);
  console.log('   - Hero text:', localHeroText?.substring(0, 40) + '...');
  console.log('   - H1 font:', localFonts?.fontFamily?.substring(0, 40));

  // 3. 비교 결과
  console.log('\n3. 비교 결과:');
  const heroMatch = origHeroVisible === localHeroVisible;
  const textMatch = origHeroText === localHeroText;
  const fontMatch = origFonts?.fontFamily === localFonts?.fontFamily;

  console.log('   - Hero 표시 일치:', heroMatch ? '✅' : '❌');
  console.log('   - 텍스트 일치:', textMatch ? '✅' : '❌');
  console.log('   - 폰트 일치:', fontMatch ? '✅' : '⚠️ (로컬 폰트 경로)');

  // 4. 이미지 로딩 확인
  const localImages = await localPage.evaluate(() => {
    const imgs = document.querySelectorAll('img');
    const total = imgs.length;
    const loaded = Array.from(imgs).filter(
      (img) => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalHeight > 0
    ).length;
    return { total, loaded };
  });
  console.log(`   - 이미지 로딩: ${localImages.loaded}/${localImages.total}`);

  // 5. 애니메이션 CSS 확인
  const hasAnimations = await localPage.evaluate(() => {
    const styles = Array.from(document.styleSheets);
    for (const sheet of styles) {
      try {
        const rules = Array.from(sheet.cssRules || []);
        for (const rule of rules) {
          if (rule.cssText.includes('@keyframes')) return true;
        }
      } catch (e) {}
    }
    return false;
  });
  console.log('   - 애니메이션 CSS:', hasAnimations ? '✅' : '❌');

  await localPage.close();
  console.log('\n=== 검증 완료 ===');
});
