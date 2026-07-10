# PhysicsGraph 힘 체계 재설계안 (설계 전용 · 구현 금지)

대상: `src/components/canvas/PhysicsGraph.tsx`
근본 원인: 킥마다 분리력이 경계회수를 압도(순팽창) + 킥 사이 복원력 0(동결) → 단조 팽창(래칫). 힘 균형으로는 해소 불가 — 구조(결정론적 팩 + 단일 홈 퍼텐셜)로 해소.

---

## 1) 힘 체계 목표 상태 (유지 / 삭제 / 통합)

| 현재 force | 조치 | 근거 |
|---|---|---|
| `link` (forceLink) | **유지** | 구조적 스프링. 안정 최소점 존재. |
| `charge` (forceManyBody, distanceMax 250) | **유지(약화 검토)** | 클러스터 내부 미세 간격만. collision+home이 대부분 커버하므로 강도 하향 가능. |
| `collision` (forceCollide str 0.7) | **유지** | 노드-노드 겹침. d3 collide는 위치기반(속도 적분 아님) → 래칫 없음. |
| `zz-drag-spring` (dragSpringForce) | **유지** | 요구 (d) 드래그 스프링. |
| `float` (floatForce) | **유지 + alpha 게이트 추가** | 현재 alpha 무관 상시 실행 → idle 완전정지 방해. `alpha<0.002`에서 주입 0으로. |
| `clusterSeparation` | **삭제 → 팩으로 통합** | 래칫의 근원. rest-length 상한이 없어 유일 평형점이 무한대. |
| `centerRingForce` | **삭제 → 팩으로 통합** | 링 각도배치 = 팩의 각도 슬롯으로 결정론화. |
| `localSessionSeparationForce` | **삭제 → 팩으로 통합** | 세션 슬롯 배치 = 팩의 홈 슬롯. |
| `boundaryForce` | **삭제 → 팩 박스로 보장** | 경계 회수는 팩 박스(≤2600px) 구조로 자동 보장. |
| `clusterGravity` | **삭제 → 홈스프링 + 드래그로 분해** | (1)세션→프로바이더 배치·(2)응집·(3)공유host 홈복귀 = 홈스프링이 흡수. (4)드래그 체인 팔로우만 `zz-drag-spring`으로 이동. |

**신규 2종:**
- `homeSpring` (force): `v += k·(home − pos)` — 유일 전역 최소점을 갖는 2차 퍼텐셜.
- `computeHomeLayout()` (force 아님, 순수 함수): 클러스터 헐을 경계 박스 안에 결정론적 원-패킹 → 각 노드의 `homeX/homeY` 설정. **매 틱이 아니라 구조 변경(kick) 시 1회** 호출. `homeX/homeY` 인프라는 이미 존재(185–186, 864–865, 1043–1044).

순 결과: 커스텀 러닝 force **5종(clusterSep/clusterGravity/centerRing/localSep/boundary) → 1종(homeSpring)** + 결정론적 팩 1회. 힘 개수 최소화 요구 충족.

---

## 2) 래칫 근절 메커니즘 (수식 포함)

### 왜 래칫이 생기는가 (형식화)
러닝 업데이트는 속도 주입형이며 유한 rest를 갖는 복원항이 없다.
분리력 `f_sep`는 `dist < minDist`일 때 항상 바깥을 향하고 상한 rest가 없으므로,
구성 전체의 에너지는 클러스터가 퍼질수록 단조 감소 → **평형점이 무한대**.
킥 사이에는 `alpha→0`이 모든 `f_i`를 게이트 → `v→0`, `x_{n+1}=x_n` (현 위치 동결).
따라서 킥은 사상(map)
```
x  ↦  x + Δ(kick),   Δ > 0,   완화 없음
⇒  x_N = x_0 + Σ_k Δ_k  → ∞   (래칫)
```

### 수정: 무한대 평형을 유한·고정 최소점으로 치환
분리 퍼텐셜(상한 없음)을 **홈 2차 퍼텐셜**로 교체:
```
U(x) = ½ k · ‖x − home‖²   ⇒   f_home = −k·(x − home)
```
유일 전역 최소점 `x = home`. `home`은 결정론적·멱등 팩이 계산:
```
home = computeHomeLayout(structKey)   // 순수 함수: 같은 노드집합 → 같은 home
```
그러므로 킥 사상이 바뀐다:
```
x  ↦  home        (누적 아님, 끌개 고정점)
```
누적이 사라지므로 래칫 소멸.

**수렴(래칫 없음 증명 스케치):** d3 적분은 `x_{n+1}=x_n+v_{n+1}`, `v_{n+1}=(1−velocityDecay)·(v_n+f_home)`.
γ≜(1−velocityDecay)=0.3. 감쇠 스프링이므로 `0<k<1`, `γ<1`에서 오차 `e_n=x_n−home`는
```
‖e_{n+1}‖ ≤ ρ·‖e_n‖,   ρ<1  (수축사상)  ⇒  e_n → 0  기하수렴, 오버슛/재점화 없음.
```

**겹침 0(구조적 보장):** 팩이 헐 중심간 거리를
```
‖c_a − c_b‖ ≥ r_a + r_b + pad   ∀ a,b
```
로 배치 → `x=home`에서 헐 겹침 0(구성상). 잔여 노드단위 겹침은 `collision`이 흡수.
분리와 수용이 **같은 결정론 연산**(팩)에서 해결되므로 "분리 ≫ 회수" 경쟁 자체가 소멸.

**폭 상한(구조적 보장):** 모든 `home`은 폭 `W_pack ≤ 2600px`로 사이즈된 팩 박스 내부 → `x→home`이므로 렌더 폭도 그 상한 내로 수렴. 회수력의 세기 튜닝에 의존하지 않음.

---

## 검증기준 — (a)(b) 정량 재서술

**(a) idle = 물리 완전정지 (0.014px 유지)**
- `alphaTarget = 0` 설정 → `alpha < alphaMin(0.001)`에서 d3가 tick 중단.
- `float`를 `alpha<0.002`에서 주입 0으로 게이트 → 영구 속도원 제거.
- 판정: 무입력 3초 후 60틱 창에서 `max_node ‖x_{n+1}−x_n‖ ≤ 0.014px` **그리고** `sim.alpha() < 0.001`(정지).

**(b) 킥 수렴 후: 헐 겹침 0 + 폭 ≤ 2600px**
- 수렴 정의: 킥 후 t=2s(=alpha<0.005), `max_node speed < 0.05px/tick`.
- 헐 겹침: 모든 (세션 가이드원 / 디바이스 헐 / org 헐) 쌍에 대해 중심거리·SAT 테스트 → **겹침 쌍 수 = 0**.
- 레이아웃 폭: 렌더된 전 노드 중심의 `max_x − min_x ≤ 2600px`.
- 래칫 부재: 노드 추가/제거 킥 **10회 연속** 후 폭 변동 `≤ ±3%` (단조 증가 없음).

---

## 3) 구현 단계 (≤3, 각 수용 기준 포함)

### 단계 1 — 결정론 팩 + 홈스프링 추가 (기존 force는 플래그로 OFF, A/B)
- `computeHomeLayout(nodes) → {id: {homeX,homeY}}`: 클러스터 헐(반경은 기존 clusterSeparation 1178–1197 로직 재사용) 원-패킹을 폭≤2600 박스에 배치.
- `homeSpring` force 추가. clusterSep/centerRing/localSep/boundary/clusterGravity는 플래그로 비활성.
- **수용 기준:**
  - 멱등성: 동일 `nodeIdKey`로 `computeHomeLayout` 2회 호출 결과 diff = 0 (순수 함수).
  - 정적 그래프에서 homeSpring 단독으로 2s 내 `max speed < 0.05px/tick` 수렴.
  - idle 3s: `max|Δx| ≤ 0.014px` 且 `alpha<0.001`.

### 단계 2 — 팩을 구조 킥에 연결 + 래칫 force 삭제
- 기존 리빌드 트리거(`nodeIdKey`/`dims`/`collapsedGroups`, deps 3088)에서 warm-start(1706 `sim.alpha(0.025)`) **직전** `computeHomeLayout` 호출.
- `clusterSeparation`·`centerRingForce`·`localSessionSeparationForce`·`boundaryForce` **삭제**; `clusterGravity`의 드래그 체인 팔로우(1524–1562)만 `zz-drag-spring`으로 이관 후 `clusterGravity` 삭제.
- `alphaTarget = 0` (1704).
- **수용 기준 (b 정량):**
  - 킥 수렴 후 헐 겹침 쌍 = 0 且 폭 ≤ 2600px.
  - 노드 add/remove 킥 10회 연속 → 폭 변동 ≤ ±3% (래칫 근절 확인).

### 단계 3 — float/collision/drag 상호작용 재튜닝 + idle 정지 확정
- `float`에 `alpha<0.002` 게이트 추가. `collision` str 0.7 유지. `charge` 필요 시 하향.
- 드래그 스프링(depth1/2) 및 체인 팔로우가 홈스프링과 경합하지 않도록: 드래그 중 홈스프링 계수 감쇠(리더 그룹 노드).
- **수용 기준:**
  - idle 3s: `max|Δx| ≤ 0.014px` 且 정지 (a 재확인).
  - 드래그: 리더 이동 시 depth-1 자식이 rest+cap 내 추종, 릴리즈 2s 내 home 복귀.
  - 세션 가이드원·디바이스 헐·org 헐 분리 유지 (겹침 쌍 = 0, 요구 c).
  - 드래그 스프링 정상 (요구 d).

---

## 대안 (참고) — 단일 통합 제약 솔버 (Option B)
clusterSep+boundary+localSep+centerRing을 틱당 위치기반(PBD) 1패스로 통합:
클러스터 중심 겹침 제약(정확히 minDist로 대칭 push) + 박스 포함 제약을 고정 반복수로 투영.
래칫 없음(제약 다양체로 투영, 운동량 주입 아님). 단 코드량이 많고 d3 속도모델과 결합이 껄끄러움.
힘 개수 최소화·기존 `homeX/homeY` 재사용 관점에서 **Option A(홈스프링+팩) 권장**.
