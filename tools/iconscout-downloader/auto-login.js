#!/usr/bin/env node
/**
 * Iconscout 자동 로그인 감지
 *
 * 브라우저를 열어 로그인을 감지하고 쿠키를 자동 저장합니다.
 *
 * Usage:
 *   node auto-login.js
 */

import { chromium } from 'playwright';
import fs from 'fs-extra';

const AUTH_FILE = './auth-state.json';

async function autoLogin() {
  console.log('\n🔐 Iconscout 자동 로그인 감지\n');
  console.log('브라우저가 열립니다. Google 또는 이메일로 로그인하세요.');
  console.log('로그인이 완료되면 자동으로 쿠키가 저장됩니다.\n');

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

  console.log('⏳ 로그인 대기 중... (최대 5분)');

  // 로그인 완료 감지 (최대 5분)
  let loggedIn = false;
  const startTime = Date.now();
  const maxWait = 5 * 60 * 1000; // 5 minutes

  while (!loggedIn && (Date.now() - startTime) < maxWait) {
    await new Promise(r => setTimeout(r, 2000));

    // 쿠키 확인
    const cookies = await context.cookies();
    const hasToken = cookies.some(c =>
      c.name === 'iconscout_token' && c.domain.includes('iconscout.com')
    );

    // URL 확인 (로그인 후 다른 페이지로 리다이렉트)
    const currentUrl = page.url();
    const notOnLoginPage = !currentUrl.includes('/login') && !currentUrl.includes('/signup');

    if (hasToken && notOnLoginPage) {
      loggedIn = true;
      console.log('\n✓ 로그인 감지됨!');
    } else {
      process.stdout.write('.');
    }
  }

  if (!loggedIn) {
    console.log('\n\n⚠️ 로그인 시간 초과. 브라우저를 닫습니다.');
    await browser.close();
    return;
  }

  // 잠시 대기 (세션 안정화)
  await new Promise(r => setTimeout(r, 2000));

  // 쿠키 추출
  const cookies = await context.cookies();
  const iconscoutCookies = cookies.filter(c =>
    c.domain.includes('iconscout.com')
  );

  console.log(`✓ ${iconscoutCookies.length}개 쿠키 발견`);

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
  const sessionCookie = iconscoutCookies.find(c => c.name === 'iconscout_session');
  const tokenCookie = iconscoutCookies.find(c => c.name === 'iconscout_token');

  console.log('\n쿠키 상태:');
  console.log(`  iconscout_session: ${sessionCookie ? '✓' : '✗'}`);
  console.log(`  iconscout_token: ${tokenCookie ? '✓' : '✗'}`);

  if (sessionCookie && tokenCookie) {
    console.log('\n✅ 준비 완료! 이제 다운로더를 실행할 수 있습니다.');
    console.log('   node download-v5.js "arrow" 50\n');
  }

  await browser.close();
}

autoLogin().catch(console.error);
