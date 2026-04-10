#!/usr/bin/env node
/**
 * Chrome Remote Debugging 연결
 *
 * 사전 조건: Chrome을 디버그 모드로 실행
 * "C:\Program Files\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9222 --user-data-dir="C:\temp\chrome-debug"
 */

import { chromium } from 'playwright';
import fs from 'fs-extra';
import readline from 'readline';

const AUTH_FILE = './auth-state.json';

function waitForEnter(prompt) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise(resolve => {
    rl.question(prompt, () => {
      rl.close();
      resolve();
    });
  });
}

async function main() {
  console.log('\n🔗 Chrome에 연결 중...\n');

  let browser;
  try {
    browser = await chromium.connectOverCDP('http://localhost:9222');
  } catch (e) {
    console.log('❌ Chrome에 연결할 수 없습니다.');
    console.log('   Chrome을 디버그 모드로 실행했는지 확인하세요:\n');
    console.log('   "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" --remote-debugging-port=9222 --user-data-dir="C:\\temp\\chrome-debug"\n');
    return;
  }

  console.log('✓ Chrome 연결됨!\n');

  const contexts = browser.contexts();
  const context = contexts[0];

  if (!context) {
    console.log('❌ 브라우저 컨텍스트를 찾을 수 없습니다.');
    return;
  }

  let page = context.pages()[0];
  if (!page) {
    page = await context.newPage();
  }

  // iconscout 로그인 페이지로 이동
  console.log('📄 Iconscout 로그인 페이지로 이동...\n');
  await page.goto('https://iconscout.com/login');

  console.log('═══════════════════════════════════════════════════');
  console.log('  📌 Chrome에서 Google 계정으로 로그인하세요!');
  console.log('═══════════════════════════════════════════════════\n');

  await waitForEnter('로그인 완료 후 Enter 키를 누르세요... ');

  // 쿠키 저장
  console.log('\n쿠키 저장 중...');
  const cookies = await context.cookies();
  const iconscoutCookies = cookies.filter(c => c.domain.includes('iconscout'));

  if (iconscoutCookies.length === 0) {
    console.log('⚠️  Iconscout 쿠키를 찾을 수 없습니다. 로그인이 완료되었는지 확인하세요.');
  } else {
    const authState = {
      cookies: iconscoutCookies,
      origins: [{
        origin: 'https://iconscout.com',
        localStorage: [],
      }],
    };

    await fs.writeJSON(AUTH_FILE, authState, { spaces: 2 });

    console.log(`\n✅ 성공! ${iconscoutCookies.length}개 쿠키가 저장되었습니다.`);
    console.log(`   파일: ${AUTH_FILE}\n`);
    console.log('이제 다운로드를 시작할 수 있습니다:');
    console.log('  node playwright-downloader.js --search "arrow" --limit 50\n');
  }

  // 브라우저는 닫지 않음 (사용자가 계속 사용 가능)
  await browser.close();
}

main().catch(console.error);
