#!/usr/bin/env node
/**
 * NCO Web Downloader - 14개 사이트 순차 테스트 스크립트
 * 각 사이트를 다운로드하고 시각적 비교를 수행합니다.
 */

const http = require('http');
const path = require('path');
const fs = require('fs');

// 테스트할 사이트 목록
const SITES = [
  // Webflow (8)
  { name: 'congra-temlis', url: 'https://congra-temlis.webflow.io', type: 'webflow' },
  { name: 'oxbridge-template', url: 'https://oxbridge-template.webflow.io', type: 'webflow' },
  { name: 'vrtxs', url: 'https://vrtxs.webflow.io', type: 'webflow' },
  { name: 'awakeagency', url: 'https://awakeagency.webflow.io', type: 'webflow' },
  { name: 'vistraa', url: 'https://vistraa.webflow.io', type: 'webflow' },
  { name: 'unusually', url: 'https://unusually.webflow.io', type: 'webflow' },
  { name: 'kitpro-audrey', url: 'https://kitpro-audrey.webflow.io', type: 'webflow' },
  { name: 'ritovex', url: 'https://ritovex.webflow.io', type: 'webflow' },
  // Framer (6)
  { name: 'wallettemplate', url: 'https://wallettemplate.framer.website', type: 'framer' },
  { name: 'fitflow-template', url: 'https://fitflow-template.framer.website', type: 'framer' },
  { name: 'cryptix', url: 'https://cryptix.framer.website', type: 'framer' },
  { name: 'fizens', url: 'https://fizens.framer.website', type: 'framer' },
  { name: 'viral-sma', url: 'https://viral-sma.framer.website', type: 'framer' },
  { name: 'pearl', url: 'https://pearl.framer.website', type: 'framer' },
];

const API_BASE = 'http://localhost:6260';
const RESULTS_DIR = path.join(__dirname, '..', 'downloads', 'test-results');

// HTTP 요청 헬퍼
function httpRequest(method, urlPath, data = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(urlPath, API_BASE);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method,
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: 300000, // 5분 타임아웃
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(body) });
        } catch {
          resolve({ status: res.statusCode, data: body });
        }
      });
    });

    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });

    if (data) {
      req.write(JSON.stringify(data));
    }
    req.end();
  });
}

// 다운로드 상태 폴링
async function waitForDownload(taskId, maxWaitMs = 600000) {
  const startTime = Date.now();
  const pollInterval = 5000;

  while (Date.now() - startTime < maxWaitMs) {
    try {
      const { data } = await httpRequest('GET', `/api/web-downloader/tasks/${taskId}`);

      if (data.status === 'completed') {
        return { success: true, task: data };
      } else if (data.status === 'failed') {
        return { success: false, error: data.error || 'Download failed', task: data };
      }

      console.log(`  [${taskId}] 진행률: ${data.progress || 0}% - ${data.phase || 'processing'}`);
    } catch (e) {
      console.log(`  [${taskId}] 상태 확인 실패: ${e.message}`);
    }

    await new Promise(r => setTimeout(r, pollInterval));
  }

  return { success: false, error: 'Timeout waiting for download' };
}

// 단일 사이트 테스트
async function testSite(site, index) {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`[${index + 1}/14] ${site.name} (${site.type})`);
  console.log(`URL: ${site.url}`);
  console.log('='.repeat(60));

  const result = {
    name: site.name,
    url: site.url,
    type: site.type,
    downloadSuccess: false,
    resourceCount: 0,
    failedResources: 0,
    comparison: null,
    duration: 0,
    error: null,
  };

  const startTime = Date.now();

  try {
    // 1. 다운로드 시작
    console.log('1. 다운로드 시작...');
    const { status, data } = await httpRequest('POST', '/api/web-downloader/download', {
      url: site.url,
      options: {
        crawlSubpages: true,
        maxDepth: 2,
        maxPages: 10,
        visualComparison: true,
        comparisonThreshold: 0.05,
      }
    });

    if (status !== 200 || !data.taskId) {
      throw new Error(`다운로드 시작 실패: ${JSON.stringify(data)}`);
    }

    console.log(`   Task ID: ${data.taskId}`);

    // 2. 다운로드 완료 대기
    console.log('2. 다운로드 완료 대기 중...');
    const downloadResult = await waitForDownload(data.taskId);

    if (!downloadResult.success) {
      throw new Error(downloadResult.error);
    }

    result.downloadSuccess = true;
    result.resourceCount = downloadResult.task.downloadedResources || 0;
    result.failedResources = downloadResult.task.failedResources || 0;

    console.log(`   ✅ 다운로드 완료: ${result.resourceCount}개 리소스`);
    if (result.failedResources > 0) {
      console.log(`   ⚠️ 실패한 리소스: ${result.failedResources}개`);
    }

    // 3. 시각적 비교 결과
    if (downloadResult.task.comparison) {
      result.comparison = {
        similarity: downloadResult.task.comparison.similarity,
        passed: downloadResult.task.comparison.passed,
        viewportResults: downloadResult.task.comparison.viewportResults,
      };
      console.log(`3. 시각적 비교: ${result.comparison.similarity}% 유사도 - ${result.comparison.passed ? '✅ PASS' : '❌ FAIL'}`);

      if (result.comparison.viewportResults) {
        result.comparison.viewportResults.forEach(vp => {
          console.log(`   - ${vp.viewport}: ${vp.similarity}% ${vp.passed ? '✅' : '❌'}`);
        });
      }
    }

  } catch (error) {
    result.error = error.message;
    console.log(`❌ 에러: ${error.message}`);
  }

  result.duration = Date.now() - startTime;
  console.log(`소요 시간: ${(result.duration / 1000).toFixed(1)}초`);

  return result;
}

// 메인 실행
async function main() {
  console.log('\n' + '█'.repeat(60));
  console.log('  NCO Web Downloader - 14개 사이트 순차 테스트');
  console.log('  ' + new Date().toISOString());
  console.log('█'.repeat(60));

  // 결과 디렉토리 생성
  if (!fs.existsSync(RESULTS_DIR)) {
    fs.mkdirSync(RESULTS_DIR, { recursive: true });
  }

  const results = [];
  const startTime = Date.now();

  // 순차 테스트 실행
  for (let i = 0; i < SITES.length; i++) {
    const result = await testSite(SITES[i], i);
    results.push(result);

    // 결과 중간 저장
    fs.writeFileSync(
      path.join(RESULTS_DIR, 'sequential-test-results.json'),
      JSON.stringify({
        testDate: new Date().toISOString(),
        completed: i + 1,
        total: SITES.length,
        results,
      }, null, 2)
    );
  }

  // 최종 요약
  const totalDuration = Date.now() - startTime;
  const successCount = results.filter(r => r.downloadSuccess).length;
  const comparisonPassed = results.filter(r => r.comparison?.passed).length;
  const avgSimilarity = results
    .filter(r => r.comparison?.similarity)
    .reduce((sum, r) => sum + r.comparison.similarity, 0) /
    results.filter(r => r.comparison?.similarity).length || 0;

  console.log('\n' + '█'.repeat(60));
  console.log('  최종 결과 요약');
  console.log('█'.repeat(60));
  console.log(`다운로드 성공: ${successCount}/14`);
  console.log(`시각적 비교 통과: ${comparisonPassed}/14`);
  console.log(`평균 유사도: ${avgSimilarity.toFixed(2)}%`);
  console.log(`총 소요 시간: ${(totalDuration / 1000 / 60).toFixed(1)}분`);

  // 실패한 사이트 목록
  const failed = results.filter(r => !r.downloadSuccess || !r.comparison?.passed);
  if (failed.length > 0) {
    console.log('\n⚠️ 문제가 있는 사이트:');
    failed.forEach(r => {
      console.log(`  - ${r.name}: ${r.error || (r.comparison?.passed === false ? `유사도 ${r.comparison.similarity}%` : '알 수 없음')}`);
    });
  }

  // 최종 결과 저장
  const finalResults = {
    testDate: new Date().toISOString(),
    summary: {
      total: 14,
      downloadSuccess: successCount,
      comparisonPassed,
      averageSimilarity: avgSimilarity.toFixed(2),
      totalDurationMs: totalDuration,
    },
    results,
  };

  fs.writeFileSync(
    path.join(RESULTS_DIR, 'sequential-test-final.json'),
    JSON.stringify(finalResults, null, 2)
  );

  console.log(`\n결과 저장: ${path.join(RESULTS_DIR, 'sequential-test-final.json')}`);

  return finalResults;
}

main().catch(console.error);
