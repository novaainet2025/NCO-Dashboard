#!/usr/bin/env node
/**
 * Connect to Real Chrome Browser
 *
 * 실제 Chrome 브라우저에 연결하여 로그인 세션을 가져옵니다.
 *
 * 사용법:
 *   1. Chrome을 디버그 모드로 실행 (자동 실행됨)
 *   2. Chrome에서 iconscout.com 로그인
 *   3. 스크립트가 자동으로 세션 저장
 */

import { chromium } from 'playwright';
import fs from 'fs-extra';
import chalk from 'chalk';
import { exec, spawn } from 'child_process';

const AUTH_FILE = './auth-state.json';
const DEBUG_PORT = 9222;

async function launchChromeDebug() {
  console.log(chalk.cyan('\n🚀 Chrome을 디버그 모드로 실행합니다...\n'));

  // Kill existing Chrome debug instances
  try {
    exec('taskkill /F /IM chrome.exe 2>nul', () => {});
  } catch {}

  await new Promise(resolve => setTimeout(resolve, 1000));

  // Launch Chrome with remote debugging on Windows
  const chromePath = 'C:\\\\Program Files\\\\Google\\\\Chrome\\\\Application\\\\chrome.exe';

  const chromeProcess = spawn('cmd.exe', [
    '/c',
    `start "" "${chromePath}" --remote-debugging-port=${DEBUG_PORT} --user-data-dir="C:\\\\temp\\\\chrome-debug" https://iconscout.com/login`
  ], {
    stdio: 'ignore',
    detached: true,
    shell: true,
  });

  chromeProcess.unref();

  console.log(chalk.green('✓ Chrome이 실행되었습니다.'));
  console.log(chalk.yellow('\n📌 Chrome에서 Google 계정으로 로그인하세요.'));
  console.log(chalk.gray('   (일반 Chrome이므로 Google 로그인이 차단되지 않습니다)\n'));

  // Wait for Chrome to start
  await new Promise(resolve => setTimeout(resolve, 3000));

  return true;
}

async function connectToChrome() {
  console.log(chalk.cyan('Chrome에 연결 중...'));

  let browser;
  let retries = 10;

  while (retries > 0) {
    try {
      browser = await chromium.connectOverCDP(`http://127.0.0.1:${DEBUG_PORT}`);
      break;
    } catch (e) {
      retries--;
      if (retries === 0) {
        throw new Error('Chrome에 연결할 수 없습니다. Chrome이 디버그 모드로 실행 중인지 확인하세요.');
      }
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }

  console.log(chalk.green('✓ Chrome에 연결됨\n'));
  return browser;
}

async function waitForLogin(browser) {
  const contexts = browser.contexts();
  if (contexts.length === 0) {
    throw new Error('브라우저 컨텍스트를 찾을 수 없습니다.');
  }

  const context = contexts[0];
  const pages = context.pages();

  console.log(chalk.yellow('로그인을 기다리는 중... (최대 5분)'));
  console.log(chalk.gray('로그인 완료 후 메인 페이지로 이동하면 자동 감지됩니다.\n'));

  // Poll for login success
  const startTime = Date.now();
  const timeout = 5 * 60 * 1000; // 5 minutes

  while (Date.now() - startTime < timeout) {
    for (const page of context.pages()) {
      try {
        const url = page.url();
        if (url.includes('iconscout.com') &&
            !url.includes('/login') &&
            !url.includes('/signup')) {

          // Check if actually logged in
          const isLoggedIn = await page.evaluate(() => {
            return document.querySelector('[class*="avatar"]') !== null ||
                   document.querySelector('[class*="user-menu"]') !== null ||
                   document.querySelector('[data-testid="user"]') !== null ||
                   document.querySelector('.user-dropdown') !== null;
          }).catch(() => false);

          if (isLoggedIn) {
            console.log(chalk.green('\n✓ 로그인 감지됨!'));

            // Save cookies
            const cookies = await context.cookies();
            const iconscoutCookies = cookies.filter(c =>
              c.domain.includes('iconscout')
            );

            const storageState = {
              cookies: iconscoutCookies,
              origins: [{
                origin: 'https://iconscout.com',
                localStorage: [],
              }],
            };

            await fs.writeJSON(AUTH_FILE, storageState, { spaces: 2 });

            console.log(chalk.green(`✓ ${iconscoutCookies.length}개 쿠키가 저장되었습니다.`));
            console.log(chalk.gray(`  파일: ${AUTH_FILE}\n`));

            return true;
          }
        }
      } catch {}
    }

    await new Promise(resolve => setTimeout(resolve, 2000));
    process.stdout.write('.');
  }

  return false;
}

async function main() {
  console.log(chalk.bold.yellow('\n=== Chrome 연결 로그인 ==='));
  console.log(chalk.gray('실제 Chrome 브라우저를 사용하여 Google 로그인 차단을 우회합니다.\n'));

  try {
    await launchChromeDebug();
    const browser = await connectToChrome();
    const success = await waitForLogin(browser);

    if (success) {
      console.log(chalk.green('이제 다운로드를 시작할 수 있습니다:'));
      console.log(chalk.cyan('  node playwright-downloader.js --category ui --limit 50\n'));
    } else {
      console.log(chalk.red('\n로그인 시간 초과'));
    }

    // Don't close the browser, let user close it manually
    await browser.close();

  } catch (error) {
    console.error(chalk.red('\n오류:'), error.message);

    console.log(chalk.yellow('\n수동 방법을 시도하세요:'));
    console.log(chalk.gray('1. Chrome에서 iconscout.com 로그인'));
    console.log(chalk.gray('2. node set-cookies.js 실행하여 쿠키 입력\n'));
  }
}

main().catch(console.error);
