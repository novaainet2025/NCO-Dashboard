import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const source = async (path) => readFile(resolve(root, path), 'utf8');

const [app, hook, panel, rightPanel, graph] = await Promise.all([
  source('src/App.tsx'),
  source('src/hooks/useNCOGraph.ts'),
  source('src/components/panels/CommunicationPanel.tsx'),
  source('src/components/panels/RightPanel.tsx'),
  source('src/components/canvas/PhysicsGraph.tsx'),
]);

assert.match(hook, /\/api\/mesh\/sessions/, 'mesh sessions must use the real dashboard API');
assert.match(hook, /fetchInFlightRef/, 'poll and WS refreshes must not overlap');
assert.match(hook, /fetchQueuedRef/, 'a refresh arriving mid-flight must be retained once');
assert.match(hook, /const commitGraph/, 'semantic graph updates must be committed outside a StrictMode-replayed updater');
assert.match(hook, /WS_RECONNECT_MAX_MS/, 'WebSocket reconnect must be capped, not permanently abandoned');
assert.match(hook, /addEventListener\('visibilitychange'/, 'visibility recovery is required');
assert.match(hook, /addEventListener\('online'/, 'network recovery is required');
assert.match(hook, /fetchAbortRef\.current\?\.abort\(\)/, 'unmount must cancel pending dashboard fetches');
assert.match(hook, /fetchOptionalJson/, 'optional dashboard metrics must not repeatedly retry unsupported endpoints');
assert.match(hook, /mlxEndpointUnsupportedRef/, 'missing MLX endpoint must be suppressed after its first 404');
assert.match(hook, /const hasMlxProvider = graphRes\.nodes\.some/, 'MLX latency must be gated on a visible MLX provider');
assert.match(hook, /hasMlxProvider\s*\?\s*fetchOptionalJson/, 'MLX latency must not be fetched when the provider is absent');
assert.match(hook, /DashboardDataState/, 'the UI must distinguish a missing graph response from an empty snapshot');
assert.match(hook, /fetchGraphSnapshot/, 'critical graph fetches must retain transport outcome for the UI');
assert.match(hook, /graphSnapshotUnavailable/, 'a failed critical snapshot must suppress immediate retry storms');
assert.match(app, /INTER_SESSION_GRAPH_HISTORY_MS = 24 \* 60 \* 60 \* 1000/, 'graph must preserve a full-day message observation window');
assert.match(app, /graph-communication-status/, 'the graph must state its observed inter-session message flow');
assert.match(app, /fitAfterGroupLayout/, 'both group actions must use the same post-layout fit path');
assert.match(app, /그래프 노드 간격/, 'operators must be able to tune graph spacing');
assert.match(app, /그래프 움직임 세기/, 'operators must be able to tune graph motion');
assert.match(app, /그래프 크기/, 'operators must be able to tune graph size');
assert.match(app, /GRAPH_OVERLAY_PANELS_KEY/, 'graph overlay expansion state must persist independently');
assert.match(app, /GRAPH_DETAIL_MODE_KEY/, 'graph detail mode persistence key is missing');
assert.match(app, /showInactiveDetailNodes=\{showInactiveDetailNodes\}/, 'graph detail mode is not forwarded to the graph');
assert.match(app, /NCO 그래프 응답을 아직 받지 못했습니다/, 'a stalled backend must not leave an indefinite generic loading screen');
assert.match(app, /지금 다시 시도/, 'the stalled graph state must expose an explicit operator retry');
assert.match(app, /▸ HUD/, 'the graph HUD must be explicitly collapsible');
assert.match(app, /graphOverlayPanels\.activity/, 'live activity must only render when its overlay is expanded');
assert.match(app, /graph-hud-stack/, 'expanded graph HUD controls must share a collision-free stack');
assert.match(panel, /ACTIVE SUBAGENT LINEAGE/, 'subagent lineage must be visible');
assert.match(panel, /RECENT INTER-SESSION MESSAGES/, 'message routes must be visible');
assert.match(panel, /MESH HEARTBEATS/, 'mesh heartbeats must be visible');
assert.match(panel, /isBroadcast/, 'broadcast must be distinguished from direct messages');
assert.match(panel, /events live · graph delayed/, 'event-stream health and graph-snapshot health must be shown separately');
assert.match(rightPanel, /<CommunicationPanel/, 'the communication panel must be mounted in the dashboard');
assert.match(rightPanel, /dataState=\{dataState\}/, 'the communication panel must receive graph snapshot health');
assert.match(rightPanel, /FONT_SCALE_DEFAULT = 1\.3/, 'the panel must open at a readable default text scale');
assert.match(rightPanel, /Number\.isFinite\(saved\) && saved > 0 \? saved : FONT_SCALE_DEFAULT/, 'an existing operator font-scale setting must be preserved verbatim');
assert.match(rightPanel, /setFontScale\(FONT_SCALE_DEFAULT\)/, 'reset must restore the readable default, not the old 1x scale');
assert.match(rightPanel, /FONT_SCALE_MAX = 2/, 'the scale range must leave headroom above the new default');
assert.match(rightPanel, /Math\.min\(FONT_SCALE_MAX, prev \+ delta\)/, 'zoom-in must be bounded by the widened range, not a hardcoded cap');
assert.match(rightPanel, /minHeight: 24/, 'panel toolbar controls must keep a 24px minimum pointer target');
assert.match(rightPanel, /읽기 \{Math\.round\(fontScale \* 100\)\}%/, 'the current scale readout must state what it scales');
assert.match(rightPanel, /aria-label="패널 텍스트 축소"/, 'the shrink control must expose an accessible name');
assert.match(rightPanel, /aria-label="패널 텍스트 확대"/, 'the enlarge control must expose an accessible name');
assert.match(rightPanel, /aria-label=\{`읽기 배율 기본값/, 'the reset control must expose an accessible name');
assert.match(rightPanel, /aria-expanded=\{!allCollapsed\}/, 'the collapse-all control must expose its expansion state');
assert.match(graph, /broadcast/, 'graph rendering must preserve a broadcast edge distinction');
assert.match(graph, /initialFitPassRef/, 'the initial graph viewport must receive a bounded stabilization fit');
assert.match(graph, /initialFitTopologyRef/, 'a completed graph snapshot must receive its own stabilization fit');
assert.match(graph, /userViewportChangedRef/, 'automatic fit must not override a user pan or zoom');
assert.match(graph, /ringR = Math\.min\(w, h\) \* 0\.22 \* spacing/, 'initial host layout must use the compact overview ring');
assert.match(graph, /getBoundingClientRect\(\)/, 'fit must use the actual SVG viewport instead of a stale initial size');
assert.match(graph, /layoutControlsRef/, 'layout controls must update the simulation without rebuilding the graph');
assert.match(graph, /layoutSpacingScale/, 'spacing must use a stronger nonlinear layout scale');
assert.match(graph, /layoutMotionScale/, 'motion must use a stronger nonlinear simulation scale');
assert.match(graph, /\.alphaTarget\(0\)\s*\/\/ 유휴 시 tick 종료/, 'the graph simulation must stop ticking once it becomes idle');
assert.match(graph, /sim\.alphaTarget\(0\);\s*\/\/ 드래그 종료/, 'drag completion must return the simulation to its idle target');
assert.doesNotMatch(graph, /alphaTarget\(0\.003\)/, 'the graph must not retain a permanent idle physics tick');
// 유휴 정지의 대가로 상호작용이 죽지 않아야 한다 — 재가열 3경로는 계약이다.
assert.match(graph, /sim\.alphaTarget\(0\.12\)\.restart\(\)/, 'an actual drag move must reheat the idled simulation');
assert.match(graph, /sim\.alpha\(Math\.max\(sim\.alpha\(\), 0\.11 \* motion\)\)\.restart\(\)/, 'layout slider changes must reheat the idled simulation');
assert.match(graph, /hasReusedNodePositions\) \{\s*sim\.alpha\(0\.06\)/, 'a graph rebuild that reuses node positions must still reheat the simulation');
assert.match(graph, /sourcePositionBounds/, 'large server-coordinate layouts must be normalized for their first viewport');
assert.match(graph, /compactInitialSourcePosition/, 'initial graph seeds must be compacted before the simulation starts');
assert.match(graph, /refreshLayoutForcesRef/, 'spacing changes must refresh d3 force caches');
assert.match(graph, /nodeCollisionRadius/, 'spacing must update collision separation as well as link length');
assert.match(graph, /teamDensityRadius/, 'large team sets must receive a collision-safe overview radius');
assert.match(graph, /GRAPH_OVERVIEW_VERSION_KEY/, 'first-load overview grouping must be persisted once per user');
assert.match(graph, /showLiveActivityFeed/, 'the in-graph activity feed must obey the collapsed overlay state');
assert.match(graph, /showInactiveDetailNodes/, 'inactive detail graph contract is missing');
assert.match(graph, /isHistoricalDetailNode/, 'historical subagent filtering is missing');
assert.match(app, /messageTarget = msg\.to\?\.trim\(\)\.toLowerCase\(\)/, 'graph broadcast classification must normalize message targets');

console.log('dashboard communication contracts: ok');
