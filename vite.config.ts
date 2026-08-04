import { defineConfig, loadEnv, type UserConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { execSync } from 'node:child_process';
import type { Plugin } from 'vite';

// 이 Mac의 통합 메모리(Unified Memory) 사용량을 반환하는 로컬 개발 미들웨어.
// 브라우저는 OS 메모리를 못 읽으므로 dev 서버(Node)에서 vm_stat/sysctl/memory_pressure를 읽어 제공.
// NCO 백엔드(:6200)를 건드리지 않고 /local/mac-memory 로만 노출 (프록시 /api 와 분리).
function macMemoryPlugin(): Plugin {
  return {
    name: 'mac-unified-memory-endpoint',
    configureServer(server) {
      server.middlewares.use('/local/mac-memory', (_req, res) => {
        try {
          const sh = (cmd: string) => execSync(cmd, { encoding: 'utf8', timeout: 4000 });
          const totalBytes = Number(sh('sysctl -n hw.memsize').trim());
          const pageSize = Number(sh('sysctl -n vm.pagesize').trim());
          let chip = '';
          try { chip = sh('sysctl -n machdep.cpu.brand_string').trim(); } catch { chip = 'Apple Silicon'; }

          // vm_stat 파싱
          const vm = sh('vm_stat');
          const pg = (label: string): number => {
            const m = vm.match(new RegExp(`${label}:\\s+(\\d+)\\.`));
            return m ? Number(m[1]) : 0;
          };
          const free = pg('Pages free') * pageSize;
          const active = pg('Pages active') * pageSize;
          const inactive = pg('Pages inactive') * pageSize;
          const speculative = pg('Pages speculative') * pageSize;
          const wired = pg('Pages wired down') * pageSize;
          const compressed = pg('Pages occupied by compressor') * pageSize;

          // memory_pressure 로 신뢰도 높은 free% 확보 (reclaimable 포함)
          let freePercent = NaN;
          try {
            const mp = sh('memory_pressure');
            const m = mp.match(/free percentage:\s*(\d+)%/i);
            if (m) freePercent = Number(m[1]);
          } catch { /* ignore */ }
          if (!Number.isFinite(freePercent)) {
            // 폴백: (free+inactive+speculative)/total
            freePercent = Math.round(((free + inactive + speculative) / totalBytes) * 100);
          }
          const usedPercent = Math.max(0, Math.min(100, 100 - freePercent));
          const usedBytes = Math.round((totalBytes * usedPercent) / 100);
          const freeBytes = totalBytes - usedBytes;

          const pressure = freePercent >= 25 ? 'normal' : freePercent >= 10 ? 'warn' : 'critical';

          // 누가/어디서 메모리를 잡고 있는지 — 프로세스 RSS 상위.
          // python/node 등 런타임으로 뜬 서비스(예: MLX)는 comm이 "Python"이라 묶이므로
          // args의 스크립트명으로 라벨링해서 mlx_lm.server 같은 서비스가 개별로 보이게 한다.
          let topProcesses: Array<{ name: string; rssBytes: number }> = [];
          try {
            // pid 키로 comm/rss 와 args 를 병합 (pid는 깔끔한 정수 prefix라 공백 이름도 안전)
            const commOut = sh('ps -axo pid=,rss=,comm=');
            const argsOut = sh('ps -axo pid=,args=');
            const argsByPid = new Map<string, string>();
            for (const line of argsOut.split('\n')) {
              const m = line.trim().match(/^(\d+)\s+(.*)$/);
              if (m) argsByPid.set(m[1], m[2]);
            }
            const RUNTIME = /^(python[\d.]*|Python|node|ruby|deno|bun|java|Electron)$/i;
            const friendly = (comm: string, args: string): string => {
              if (!RUNTIME.test(comm)) return comm;
              // 알려진 서비스 우선 매핑
              if (/mlx_lm\.server/.test(args)) return 'mlx_lm.server';
              if (/anthropic-mlx-proxy/.test(args)) return 'mlx-proxy';
              if (/ollama/.test(args)) return 'ollama';
              // 첫 스크립트 파일명(.py/.js/.ts/.mjs) → basename
              const s = args.match(/([^\s/]+\.(?:py|js|mjs|cjs|ts))\b/);
              if (s) return s[1];
              // 모듈 실행(-m pkg.mod)
              const mod = args.match(/-m\s+([\w.]+)/);
              if (mod) return mod[1];
              return comm; // 못 찾으면 런타임명 유지
            };
            const agg = new Map<string, number>();
            for (const line of commOut.split('\n')) {
              const m = line.trim().match(/^(\d+)\s+(\d+)\s+(.*)$/);
              if (!m) continue;
              const pid = m[1];
              const rssKb = Number(m[2]);
              const comm = m[3].replace(/.*\//, '').trim(); // basename
              if (!comm || !Number.isFinite(rssKb)) continue;
              const name = friendly(comm, argsByPid.get(pid) ?? '');
              agg.set(name, (agg.get(name) ?? 0) + rssKb * 1024);
            }
            topProcesses = [...agg.entries()]
              .map(([name, rssBytes]) => ({ name, rssBytes }))
              .sort((a, b) => b.rssBytes - a.rssBytes)
              .slice(0, 8);
          } catch { /* ignore */ }

          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Cache-Control', 'no-store');
          res.end(JSON.stringify({
            ok: true,
            chip,
            totalBytes,
            usedBytes,
            freeBytes,
            usedPercent,
            freePercent,
            pressure,
            breakdown: { wired, active, inactive, speculative, compressed, free },
            topProcesses,
            ts: Date.now(),
          }));
        } catch (e: any) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: String(e?.message ?? e) }));
        }
      });
    },
  };
}

export function createViteConfig(env: Record<string, string | undefined> = process.env): UserConfig {
  const apiTarget = env.NCO_DEV_API_URL || 'http://127.0.0.1:6200';
  const wsTarget = env.NCO_DEV_WS_URL || 'ws://127.0.0.1:6201';
  const host = env.NCO_DASHBOARD_HOST || '127.0.0.1';

  return {
    plugins: [react(), macMemoryPlugin()],
  // Graph는 D3를 첫 화면에서 즉시 쓰므로 lazy로 미루지 않는다. 대신 거의 변하지 않는
  // React/D3 런타임을 앱 코드와 분리해 병렬 다운로드·브라우저 캐시 재사용을 가능하게 한다.
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom', 'react-router-dom'],
            'vendor-d3': ['d3'],
          },
        },
      },
    },
    server: {
      host,
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': {
          target: apiTarget,
          changeOrigin: true,
        },
        '/ws': {
          target: wsTarget,
          ws: true,
          changeOrigin: true,
        },
        // useNCOGraph의 fetch('/health')가 index.html을 받아 null로 떨어지는 버그 수정
        '/health': {
          target: apiTarget,
          changeOrigin: true,
        },
      },
    },
  };
}

export default defineConfig(({ mode }) => createViteConfig({
  ...loadEnv(mode, process.cwd(), ''),
  ...process.env,
}));
