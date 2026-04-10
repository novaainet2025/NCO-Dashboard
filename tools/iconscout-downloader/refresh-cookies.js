#!/usr/bin/env node
/**
 * Iconscout 쿠키 새로고침
 *
 * 브라우저를 열어 수동 로그인 후 쿠키를 저장합니다.
 *
 * Usage:
 *   node refresh-cookies.js
 */

import { chromium } from 'playwright';
import fs from 'fs-extra';
import readline from 'readline';

const AUTH_FILE = './auth-state.json';

async function refreshCookies() {
  console.log('\n🔐 Iconscout 쿠키 새로고침\n');
  console.log('브라우저가 열립니다. 다음 단계를 따라주세요:');
  console.log('1. Google 또는 이메일로 로그인');
  console.log('2. 로그인 완료 후 이 터미널에서 Enter 키를 누르세요\n');

  const browser = await chromium.launch({
    headless: false,
    args: ['--start-maximized']
  });

  const context = await browser.newContext({
    viewport: null
  });

  const page = await context.newPage();

  // Iconscout 로그인 페이지로 이동
  await page.goto('https://iconscout.com/login', {
    waitUntil: 'domcontentloaded',
    timeout: 60000
  });

  console.log('브라우저에서 로그인을 완료하세요...\n');

  // 사용자 입력 대기
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  await new Promise(resolve => {
    rl.question('로그인 완료 후 Enter 키를 누르세요: ', () => {
      rl.close();
      resolve();
    });
  });

  // 쿠키 추출
  const cookies = await context.cookies();
  const iconscoutCookies = cookies.filter(c =>
    c.domain.includes('iconscout.com')
  );

  console.log(`\n✓ ${iconscoutCookies.length}개 쿠키 발견`);

  // 쿠키 저장
  const authState = {
    cookies: iconscoutCookies.map(c => ({
      name: c.name,
      value: c.value,
      domain: c.domain,
      path: c.path
    })),
    origins: []
  };

  await fs.writeJSON(AUTH_FILE, authState, { spaces: 2 });
  console.log(`✓ 쿠키 저장됨: ${AUTH_FILE}`);

  // 중요 쿠키 확인
  const hasSession = iconscoutCookies.some(c => c.name === 'iconscout_session');
  const hasToken = iconscoutCookies.some(c => c.name === 'iconscout_token');

  console.log('\n쿠키 상태:');
  console.log(`  iconscout_session: ${hasSession ? '✓' : '✗'}`);
  console.log(`  iconscout_token: ${hasToken ? '✓' : '✗'}`);

  if (hasSession && hasToken) {
    console.log('\n✅ 준비 완료! 이제 다운로더를 실행할 수 있습니다.\n');
  } else {
    console.log('\n⚠️ 필수 쿠키가 없습니다. 로그인이 제대로 되었는지 확인하세요.\n');
  }

  await browser.close();
}

refreshCookies().catch(console.error);
