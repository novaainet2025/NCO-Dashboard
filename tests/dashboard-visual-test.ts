/**
 * NCO Dashboard 시각 검증 스크립트
 * Playwright로 대시보드 스크린샷 캡쳐 + IS 작업 전송 후 변화 확인
 */
import { chromium } from 'playwright';
import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

const DASHBOARD_URL = 'http://localhost:5173';
const SCREENSHOT_DIR = '/tmp/nco-dashboard-test';
const IS_BIN = path.join(
  process.env.HOME ?? '/Users/nova-ai',
  '.claude/plugins/cache/inter-session/inter-session/0.1.2/skills/inter-session'
);

async function sendIS(to: string, text: string) {
  try {
    execSync(
      `cd "${IS_BIN}" && PYTHONPATH=. python3 bin/send.py --to "${to}" --text "${text}"`,
      { timeout: 5000, stdio: 'pipe' }
    );
  } catch {}
}

async function sendNCOTask(provider: string, prompt: string) {
  try {
    execSync(
      `curl -s -X POST http://localhost:6200/api/task -H "Content-Type: application/json" -d '${JSON.stringify({ provider, prompt })}'`,
      { timeout: 5000, stdio: 'pipe' }
    );
  } catch {}
}

async function main() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  console.log('=== NCO Dashboard 시각 검증 시작 ===');

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });

  // 1. 초기 로드
  console.log('\n[1] 대시보드 로드...');
  await page.goto(DASHBOARD_URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000); // 물리 시뮬레이션 안정화
  await page.screenshot({ path: `${SCREENSHOT_DIR}/01-initial.png`, fullPage: false });
  console.log('  스크린샷: 01-initial.png');

  // 2. 노드 수 확인
  const nodeCount = await page.evaluate(() => {
    return document.querySelectorAll('.nodes g').length;
  });
  console.log(`  그래프 노드: ${nodeCount}개`);

  // 3. IS 작업 전송
  console.log('\n[2] IS 작업 전송...');
  sendIS('kangnote-claude-2', 'task: 대시보드 시각 검증 테스트 — PhysicsGraph 분석 요청');
  sendIS('subnote-claude-2', 'task: 대시보드 시각 검증 테스트 — useNCOGraph 분석 요청');
  console.log('  kangnote-claude-2, subnote-claude-2에 작업 전송');

  // 4. NCO 태스크 전송 (에이전트 working 상태 유발)
  console.log('\n[3] NCO 태스크 전송...');
  sendNCOTask('codex', '시각 검증: PhysicsGraph v3 코드 분석');
  sendNCOTask('cursor-agent', '시각 검증: App.tsx IS 통신 로직 리뷰');
  console.log('  codex, cursor-agent에 태스크 전송');

  // 5. 5초 대기 후 스크린샷
  console.log('\n[4] 5초 대기 후 스크린샷...');
  await page.waitForTimeout(5000);
  await page.screenshot({ path: `${SCREENSHOT_DIR}/02-after-tasks.png`, fullPage: false });
  console.log('  스크린샷: 02-after-tasks.png');

  // 6. 프로바이더 클릭 테스트 (claude-code 노드)
  console.log('\n[5] 프로바이더 클릭 테스트...');
  const claudeNode = await page.$('[data-node-id="claude-code"]');
  if (claudeNode) {
    await claudeNode.click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/03-claude-selected.png`, fullPage: false });
    console.log('  스크린샷: 03-claude-selected.png (claude-code 선택)');
  } else {
    console.log('  ⚠ claude-code 노드 못 찾음');
  }

  // 7. 빈 공간 클릭 → 선택 해제
  await page.click('.graph-wrap', { position: { x: 50, y: 50 }, force: true });
  await page.waitForTimeout(500);

  // 8. 10초 후 최종 스크린샷 (IS 응답 반영)
  console.log('\n[6] 10초 대기 후 최종 스크린샷...');
  await page.waitForTimeout(10000);
  await page.screenshot({ path: `${SCREENSHOT_DIR}/04-final.png`, fullPage: false });
  console.log('  스크린샷: 04-final.png');

  // 9. 검증 항목 체크
  console.log('\n=== 검증 결과 ===');

  // TopBar 텍스트 확인
  const topBarText = await page.textContent('.top-bar') ?? '';
  console.log(`  TopBar: ${topBarText.slice(0, 80)}...`);

  // 에이전트 수 표시 확인
  const hasAgentCount = topBarText.includes('에이전트');
  console.log(`  에이전트 카운터: ${hasAgentCount ? '✅' : '❌'}`);

  // 세션 수 표시 확인
  const hasSessionCount = topBarText.includes('세션');
  console.log(`  세션 카운터: ${hasSessionCount ? '✅' : '❌'}`);

  // WS 연결 dot 확인
  const wsDot = await page.$('.ws-dot.on');
  console.log(`  WebSocket 연결: ${wsDot ? '✅' : '❌ (폴링 모드)'}`);

  // 노드 렌더링 확인
  const providerNodes = await page.$$('[data-node-id]');
  console.log(`  렌더된 노드: ${providerNodes.length}개`);

  // 스크린샷 파일 크기 확인
  for (const f of ['01-initial.png', '02-after-tasks.png', '03-claude-selected.png', '04-final.png']) {
    const fp = `${SCREENSHOT_DIR}/${f}`;
    if (fs.existsSync(fp)) {
      const size = fs.statSync(fp).size;
      const sizeKB = Math.round(size / 1024);
      console.log(`  ${f}: ${sizeKB}KB ${sizeKB > 10 ? '✅' : '⚠ 너무 작음'}`);
    }
  }

  await browser.close();
  console.log(`\n스크린샷 저장: ${SCREENSHOT_DIR}/`);
  console.log('=== 시각 검증 완료 ===');
}

main().catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});
