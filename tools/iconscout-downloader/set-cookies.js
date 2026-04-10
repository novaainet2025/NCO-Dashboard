#!/usr/bin/env node
/**
 * 수동 쿠키 설정 스크립트
 *
 * Chrome DevTools에서 쿠키를 복사하여 입력합니다.
 *
 * 사용법:
 *   1. Chrome에서 iconscout.com 로그인
 *   2. F12 → Application → Cookies → iconscout.com
 *   3. 이 스크립트 실행 후 쿠키 값 입력
 */

import fs from 'fs-extra';
import readline from 'readline';
import chalk from 'chalk';

const AUTH_FILE = './auth-state.json';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function question(prompt) {
  return new Promise(resolve => rl.question(prompt, resolve));
}

async function main() {
  console.log(chalk.bold.yellow('\n=== Iconscout 쿠키 설정 ===\n'));

  console.log(chalk.cyan('Chrome에서 쿠키 복사 방법:'));
  console.log(chalk.white('1. Chrome에서 https://iconscout.com 로그인'));
  console.log(chalk.white('2. F12 (개발자 도구) 열기'));
  console.log(chalk.white('3. Application 탭 → Cookies → iconscout.com'));
  console.log(chalk.white('4. 아래 쿠키의 Value를 복사\n'));

  console.log(chalk.gray('─'.repeat(50)));
  console.log(chalk.gray('(빈 값은 Enter로 건너뜀)\n'));

  const cookies = [];

  // 주요 쿠키 목록
  const cookieConfigs = [
    { name: '_iconscout_session', required: true },
    { name: 'connect.sid', required: false },
    { name: 'auth_token', required: false },
    { name: 'user_id', required: false },
    { name: 'remember_user_token', required: false },
    { name: '_csrf_token', required: false },
    { name: 'iconscout_session', required: false },
    { name: 'session', required: false },
  ];

  for (const { name, required } of cookieConfigs) {
    const label = required ? chalk.red('*') + chalk.cyan(name) : chalk.cyan(name);
    const value = await question(`${label}: `);

    if (value.trim()) {
      cookies.push({
        name,
        value: value.trim(),
        domain: '.iconscout.com',
        path: '/',
        httpOnly: true,
        secure: true,
        sameSite: 'Lax',
        expires: Date.now() / 1000 + 86400 * 30, // 30 days
      });
    }
  }

  // 추가 쿠키 입력 옵션
  console.log(chalk.gray('\n다른 쿠키를 추가하려면 "이름=값" 형식으로 입력'));
  console.log(chalk.gray('(완료하려면 Enter)\n'));

  while (true) {
    const extra = await question(chalk.gray('추가 쿠키: '));
    if (!extra.trim()) break;

    const [name, ...valueParts] = extra.split('=');
    const value = valueParts.join('=');

    if (name && value) {
      cookies.push({
        name: name.trim(),
        value: value.trim(),
        domain: '.iconscout.com',
        path: '/',
        httpOnly: true,
        secure: true,
        sameSite: 'Lax',
        expires: Date.now() / 1000 + 86400 * 30,
      });
      console.log(chalk.green(`  ✓ ${name.trim()} 추가됨`));
    }
  }

  rl.close();

  if (cookies.length === 0) {
    console.log(chalk.red('\n❌ 쿠키가 입력되지 않았습니다.\n'));
    return;
  }

  // Playwright storageState 형식으로 저장
  const storageState = {
    cookies,
    origins: [{
      origin: 'https://iconscout.com',
      localStorage: [],
    }],
  };

  await fs.writeJSON(AUTH_FILE, storageState, { spaces: 2 });

  console.log(chalk.green(`\n✓ ${cookies.length}개 쿠키가 저장되었습니다!`));
  console.log(chalk.gray(`  파일: ${AUTH_FILE}\n`));

  console.log(chalk.bold.white('이제 다운로드를 시작할 수 있습니다:\n'));
  console.log(chalk.cyan('  # 테스트 (20개)'));
  console.log(chalk.white('  node playwright-downloader.js --category ui --limit 20\n'));
  console.log(chalk.cyan('  # 전체 배치 다운로드'));
  console.log(chalk.white('  node batch-playwright.js\n'));
}

main().catch(console.error);
