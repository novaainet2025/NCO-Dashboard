#!/usr/bin/env node
/**
 * Chrome Profile Login
 *
 * 실제 Chrome 브라우저 프로필을 사용하여 Google 로그인 문제를 우회합니다.
 */

import { chromium } from 'playwright';
import fs from 'fs-extra';
import path from 'path';
import chalk from 'chalk';
import { execSync } from 'child_process';

const AUTH_FILE = './auth-state.json';

async function findChromeExecutable() {
  // Windows Chrome paths
  const paths = [
    '/mnt/c/Program Files/Google/Chrome/Application/chrome.exe',
    '/mnt/c/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    process.env.LOCALAPPDATA && `/mnt/c/Users/${process.env.USER}/AppData/Local/Google/Chrome/Application/chrome.exe`,
  ].filter(Boolean);

  for (const p of paths) {
    if (await fs.pathExists(p)) {
      return p;
    }
  }
  return null;
}

async function main() {
  console.log(chalk.yellow('\n=== Iconscout Chrome Login ===\n'));
  console.log(chalk.cyan('방법 1: Chrome에서 직접 로그인 후 쿠키 복사\n'));

  console.log(chalk.white('1. Chrome 브라우저에서 https://iconscout.com 접속'));
  console.log(chalk.white('2. Google 계정으로 로그인'));
  console.log(chalk.white('3. 로그인 완료 후 아래 단계 진행\n'));

  console.log(chalk.gray('─'.repeat(50)));
  console.log(chalk.cyan('\n방법 2: Playwright를 일반 브라우저처럼 실행\n'));

  // Launch with more realistic settings
  const browser = await chromium.launch({
    headless: false,
    args: [
      '--disable-blink-features=AutomationControlled',
      '--disable-features=IsolateOrigins,site-per-process',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--start-maximized',
    ],
  });

  const context = await browser.newContext({
    viewport: null, // Full screen
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });

  // Remove automation indicators
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3, 4, 5] });
    Object.defineProperty(navigator, 'languages', { get: () => ['ko-KR', 'ko', 'en-US', 'en'] });
    window.chrome = { runtime: {} };
  });

  const page = await context.newPage();

  console.log(chalk.green('브라우저가 열렸습니다.'));
  console.log(chalk.yellow('\n📌 중요: Google 로그인이 차단되면 이렇게 하세요:'));
  console.log(chalk.white('   1. 이메일/비밀번호 로그인 사용 (Google 버튼 대신)'));
  console.log(chalk.white('   2. 또는 "Sign up" → 이메일로 계정 연결\n'));

  await page.goto('https://iconscout.com/login');

  console.log(chalk.cyan('로그인 완료 후 메인 페이지로 이동하면 자동 감지됩니다...'));
  console.log(chalk.gray('(최대 5분 대기)\n'));

  try {
    // Wait for successful login
    await page.waitForURL(url => {
      const pathname = new URL(url).pathname;
      return pathname === '/' ||
             pathname.includes('/dashboard') ||
             pathname.includes('/icons') ||
             pathname.includes('/search');
    }, { timeout: 300000 });

    // Additional wait to ensure cookies are set
    await page.waitForTimeout(2000);

    // Save session
    await context.storageState({ path: AUTH_FILE });

    console.log(chalk.green('\n✓ 로그인 성공! 세션이 저장되었습니다.'));
    console.log(chalk.gray(`  저장 위치: ${AUTH_FILE}`));

  } catch (error) {
    console.error(chalk.red('\n로그인 시간 초과 또는 취소됨'));
  }

  await browser.close();
}

main().catch(console.error);
