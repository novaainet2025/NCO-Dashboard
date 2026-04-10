import { test } from '@playwright/test';

test('wallettemplate 애니메이션 동작 검증', async ({ page }) => {
  const localUrl = 'http://localhost:6260/api/downloader/preview?taskId=dl-1766645024572-7vnxg3n';

  console.log('=== 애니메이션 동작 검증 ===\n');

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(localUrl, { timeout: 30000 });
  await page.waitForTimeout(2000);

  // 1. 초기 상태 스크린샷
  await page.screenshot({ path: 'temp-ing/anim-t0-initial.png', fullPage: false });
  console.log('T+0s: 초기 상태 캡처');

  // 2. 1초 후
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'temp-ing/anim-t1-1sec.png', fullPage: false });
  console.log('T+1s: 1초 후 캡처');

  // 3. 2초 후
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'temp-ing/anim-t2-2sec.png', fullPage: false });
  console.log('T+2s: 2초 후 캡처');

  // 4. 3초 후
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'temp-ing/anim-t3-3sec.png', fullPage: false });
  console.log('T+3s: 3초 후 캡처');

  // 5. CSS 애니메이션 상태 확인
  const animationInfo = await page.evaluate(() => {
    const results: any[] = [];
    const allElements = document.querySelectorAll('*');

    allElements.forEach((el) => {
      const style = getComputedStyle(el);
      if (style.animationName && style.animationName !== 'none') {
        results.push({
          tag: el.tagName,
          class: el.className?.toString().substring(0, 50),
          animation: style.animationName,
          duration: style.animationDuration,
          state: style.animationPlayState,
        });
      }
    });

    return results.slice(0, 10);
  });

  console.log('\n애니메이션 요소:');
  if (animationInfo.length === 0) {
    console.log('   ⚠️ 활성 CSS 애니메이션 없음');
  } else {
    animationInfo.forEach((info, i) => {
      console.log(
        `   ${i + 1}. ${info.tag} - ${info.animation} (${info.duration}) [${info.state}]`
      );
    });
  }

  // 6. transform/opacity 변화 감지
  const transformElements = await page.evaluate(() => {
    const results: any[] = [];
    const allElements = document.querySelectorAll('*');

    allElements.forEach((el) => {
      const style = getComputedStyle(el);
      if (style.transform && style.transform !== 'none') {
        results.push({
          tag: el.tagName,
          class: el.className?.toString().substring(0, 30),
          transform: style.transform.substring(0, 50),
          transition: style.transition?.substring(0, 30),
        });
      }
    });

    return results.slice(0, 5);
  });

  console.log('\nTransform 적용 요소:');
  transformElements.forEach((info, i) => {
    console.log(`   ${i + 1}. ${info.tag}: ${info.transform}`);
  });

  // 7. Framer Motion 확인
  const hasFramerMotion = await page.evaluate(() => {
    return (
      !!(window as any).__framer_importFromPackage ||
      document.querySelector('[data-framer-appear-id]') !== null ||
      document.querySelector('[style*="will-change"]') !== null
    );
  });
  console.log('\nFramer Motion 런타임:', hasFramerMotion ? '✅ 감지됨' : '❌ 없음');

  // 8. JS 에러 확인
  const jsErrors: string[] = [];
  page.on('pageerror', (err) => jsErrors.push(err.message));

  await page.waitForTimeout(500);
  if (jsErrors.length > 0) {
    console.log('\nJS 에러:', jsErrors.slice(0, 3));
  }

  console.log('\n=== 스크린샷 저장됨 ===');
  console.log('temp-ing/anim-t0-initial.png');
  console.log('temp-ing/anim-t1-1sec.png');
  console.log('temp-ing/anim-t2-2sec.png');
  console.log('temp-ing/anim-t3-3sec.png');
});
