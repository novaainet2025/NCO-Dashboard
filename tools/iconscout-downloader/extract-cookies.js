#!/usr/bin/env node
/**
 * Chrome Cookie Extractor for Iconscout
 *
 * 실제 Chrome 브라우저에서 Iconscout 쿠키를 추출하여 Playwright에서 사용합니다.
 *
 * 사용법:
 *   1. Chrome에서 iconscout.com에 로그인
 *   2. 이 스크립트 실행
 */

import fs from 'fs-extra';
import path from 'path';
import chalk from 'chalk';
import { execSync } from 'child_process';
import os from 'os';

const AUTH_FILE = './auth-state.json';

// Windows 사용자 이름 찾기
function getWindowsUsername() {
  try {
    // WSL에서 Windows 사용자명 가져오기
    const result = execSync('cmd.exe /c "echo %USERNAME%"', { encoding: 'utf-8' }).trim();
    return result;
  } catch {
    return null;
  }
}

async function main() {
  console.log(chalk.yellow('\n=== Chrome 쿠키 추출 도구 ===\n'));

  const winUser = getWindowsUsername();

  if (!winUser) {
    console.log(chalk.red('Windows 사용자명을 찾을 수 없습니다.'));
    return;
  }

  console.log(chalk.gray(`Windows 사용자: ${winUser}\n`));

  // Chrome 쿠키 DB 경로
  const cookieDbPath = `/mnt/c/Users/${winUser}/AppData/Local/Google/Chrome/User Data/Default/Network/Cookies`;

  if (!await fs.pathExists(cookieDbPath)) {
    console.log(chalk.red('Chrome 쿠키 파일을 찾을 수 없습니다.'));
    console.log(chalk.gray(`경로: ${cookieDbPath}`));
    console.log(chalk.yellow('\n대안: 수동 쿠키 복사 방법을 사용하세요.'));
    showManualMethod();
    return;
  }

  console.log(chalk.cyan('Chrome 쿠키 파일 발견!'));
  console.log(chalk.yellow('\n⚠️ Chrome이 실행 중이면 쿠키를 읽을 수 없습니다.'));
  console.log(chalk.white('   Chrome을 종료하고 다시 시도하세요.\n'));

  // Chrome 쿠키는 암호화되어 있어서 직접 읽기 어려움
  // 대신 수동 방법 안내
  showManualMethod();
}

function showManualMethod() {
  console.log(chalk.bold.cyan('\n📋 수동 쿠키 복사 방법:\n'));

  console.log(chalk.white('1. Chrome에서 https://iconscout.com 접속 & 로그인'));
  console.log(chalk.white('2. F12 (개발자 도구) → Application 탭 → Cookies'));
  console.log(chalk.white('3. iconscout.com 선택'));
  console.log(chalk.white('4. 아래 쿠키들의 값을 복사:\n'));

  console.log(chalk.yellow('   필수 쿠키:'));
  console.log(chalk.gray('   - _iconscout_session'));
  console.log(chalk.gray('   - connect.sid (있으면)'));
  console.log(chalk.gray('   - auth_token (있으면)'));
  console.log(chalk.gray('   - user_id (있으면)\n'));

  console.log(chalk.white('5. 아래 명령어로 쿠키 입력:\n'));
  console.log(chalk.green('   node set-cookies.js\n'));

  // set-cookies.js 파일 생성
  createSetCookiesScript();
}

async function createSetCookiesScript() {
  const script = `#!/usr/bin/env node
/**
 * 수동 쿠키 설정 스크립트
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
  console.log(chalk.yellow('\\n=== Iconscout 쿠키 설정 ===\\n'));
  console.log(chalk.gray('Chrome DevTools에서 복사한 쿠키 값을 입력하세요.'));
  console.log(chalk.gray('(빈 값은 Enter로 건너뜀)\\n'));

  const cookies = [];

  // 주요 쿠키 입력
  const cookieNames = [
    '_iconscout_session',
    'connect.sid',
    'auth_token',
    'user_id',
    'remember_user_token',
    '_csrf_token',
  ];

  for (const name of cookieNames) {
    const value = await question(chalk.cyan(\`\${name}: \`));
    if (value.trim()) {
      cookies.push({
        name,
        value: value.trim(),
        domain: '.iconscout.com',
        path: '/',
        httpOnly: true,
        secure: true,
        sameSite: 'Lax',
      });
    }
  }

  if (cookies.length === 0) {
    console.log(chalk.red('\\n쿠키가 입력되지 않았습니다.'));
    rl.close();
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

  console.log(chalk.green(\`\\n✓ \${cookies.length}개 쿠키가 저장되었습니다!\`));
  console.log(chalk.gray(\`  파일: \${AUTH_FILE}\\n\`));
  console.log(chalk.white('이제 다운로드를 시작할 수 있습니다:'));
  console.log(chalk.cyan('  node playwright-downloader.js --category ui --limit 50\\n'));

  rl.close();
}

main().catch(console.error);
`;

  await fs.writeFile('./set-cookies.js', script);
  console.log(chalk.green('✓ set-cookies.js 파일이 생성되었습니다.\n'));
}

main().catch(console.error);
