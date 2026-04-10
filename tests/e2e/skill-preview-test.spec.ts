import { test, expect } from '@playwright/test';

test('Skill Library Preview Test', async ({ page }) => {
  await page.goto('http://localhost:6260/web-downloader');
  await page.waitForLoadState('networkidle');
  
  // Skills 탭 찾기 및 클릭
  const skillsTab = page.getByRole('tab', { name: /skills/i }).or(page.locator('button:has-text("Skills")'));
  if (await skillsTab.count() > 0) {
    await skillsTab.first().click();
    await page.waitForTimeout(2000);
  }
  
  // 스크린샷 - 스킬 탭
  await page.screenshot({ path: 'temp-ing/skill-tab-test.png', fullPage: true });
  
  // 스킬 그룹 확장
  const skillGroup = page.locator('.bg-card button:has-text("color"), .bg-card button:has-text("ui")').first();
  if (await skillGroup.count() > 0) {
    await skillGroup.click();
    await page.waitForTimeout(500);
  }
  
  // 스킬 항목 찾기 - 더 구체적인 선택자 사용
  const skillItem = page.locator('[class*="hover:bg-background cursor-pointer"]').first();
  console.log('Found clickable skill items:', await page.locator('[class*="cursor-pointer"]').count());
  
  if (await skillItem.count() > 0) {
    await skillItem.click();
    await page.waitForTimeout(1000);
  }
  
  // 상세 패널 스크린샷
  await page.screenshot({ path: 'temp-ing/skill-detail-test.png', fullPage: true });
  
  // IsolatedPreview iframe 확인
  const iframe = page.locator('iframe[title="Isolated Preview"]');
  console.log('Preview iframe exists:', await iframe.count() > 0);
  
  // 미리보기 버튼 클릭 (있다면)
  const previewBtn = page.locator('button:has(svg[class*="Eye"])').first();
  if (await previewBtn.count() > 0) {
    await previewBtn.click();
    await page.waitForTimeout(500);
  }
  
  await page.screenshot({ path: 'temp-ing/skill-preview-final.png', fullPage: true });
  console.log('Test completed - check screenshots in temp-ing/');
});
