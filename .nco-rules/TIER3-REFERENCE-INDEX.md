# TIER 3: REFERENCE INDEX (참조 규칙 색인)

**Priority: P2 - ON-DEMAND LOADING**
**Token Budget: Variable (load only when needed)**
**Loading: Manual or triggered by specific keywords**

---

## RULE INDEX

| 규칙 파일 | 트리거 키워드 | 용도 |
|----------|--------------|------|
| `MANDATORY-ANTI-FALSE-REPORTING-RULES.md` | `false report`, `거짓보고` | 거짓보고 상세 규칙 |
| `MANDATORY-UNIFIED-AI-HIVE-RULES.md` | `hive`, `통합`, `협업` | 9개 AI 통합 운영 |
| `MANDATORY-COMMANDER-HIERARCHY-RULES.md` | `commander`, `지휘관` | 지휘 체계 |
| `MANDATORY-DEBUGGING-RULES.md` | `debug`, `error`, `버그` | 디버깅 프로토콜 |
| `KANBAN-BOARD-RULES.md` | `kanban`, `board` | 칸반 상세 규칙 |
| `PLAN-BOARD-RULES.md` | `plan`, `계획` | 계획 상세 규칙 |
| `AI-SELECTION-CRITERIA.md` | `provider`, `AI 선택` | AI 선택 기준 |
| `MODEL-SELECTION-GUIDELINES.md` | `model`, `모델` | 모델 선택 가이드 |
| `NCO-AI-ROLES-SPECIFICATION.md` | `role`, `역할` | AI 역할 정의 |
| `REALTIME-FIRST-RULES.md` | `realtime`, `websocket` | 실시간 통신 규칙 |
| `MANDATORY-MESH-NETWORK-RULES.md` | `mesh`, `team`, `cognitive`, `delegation`, `agent team`, `역할`, `계층` | 메시 네트워크 & 인지 에이전트 팀 |
| `MANDATORY-HMR-RULES.md` | `hmr`, `hot reload`, `재시작`, `restart` | HMR 설정 및 규칙 |
| `MANDATORY-DATA-CENTRALIZATION-RULES.md` | `db`, `database`, `sqlite`, `중앙화`, `close` | DB 중앙화 규칙 |

---

## QUICK LOOKUP COMMANDS

```bash
# 특정 규칙 빠른 조회
cat .nco-rules/TIER1-ABSOLUTE-RULES.md   # 절대 규칙 (항상)
cat .nco-rules/TIER2-SESSION-RULES.md    # 세션 규칙 (자동)
cat .nco-rules/[SPECIFIC-RULE].md        # 참조 규칙 (필요시)

# 규칙 검색
grep -r "키워드" .nco-rules/

# 전체 규칙 목록
ls -la .nco-rules/
```

---

## LOADING PROTOCOL

```
1. 세션 시작 → TIER1 자동 로드 (항상)
2. 작업 시작 → TIER2 조건부 로드 (키워드 감지)
3. 특수 상황 → TIER3 수동 로드 (필요시)

토큰 사용량 최적화:
- TIER1: ~200 tokens (항상)
- TIER2: ~500 tokens (필요시)
- TIER3: 가변 (수동)

총 예상: 700 tokens (기존 5000+ 대비 85% 절감)
```

---

## SQLITE INTEGRATION (선택사항)

```sql
-- 규칙을 DB에 저장하여 빠른 조회
CREATE TABLE IF NOT EXISTS nco_rules (
  id INTEGER PRIMARY KEY,
  tier INTEGER NOT NULL,      -- 1, 2, 3
  name TEXT NOT NULL,
  content TEXT NOT NULL,
  keywords TEXT,              -- JSON array
  token_count INTEGER,
  last_accessed DATETIME,
  access_count INTEGER DEFAULT 0
);

-- 자주 조회되는 규칙 캐싱
CREATE INDEX idx_rules_tier ON nco_rules(tier);
CREATE INDEX idx_rules_keywords ON nco_rules(keywords);
```

---

## VECTOR DB INTEGRATION (미래 확장)

```python
# 규칙을 벡터로 임베딩하여 의미 기반 검색
# 구현 예정 - 현재는 키워드 기반으로 충분

from sentence_transformers import SentenceTransformer

model = SentenceTransformer('all-MiniLM-L6-v2')
rule_embeddings = model.encode(rule_contents)

# 질문과 유사한 규칙 자동 검색
query = "거짓보고를 어떻게 방지하나요?"
similar_rules = find_similar(query, rule_embeddings)
```

---

**이 색인은 TIER3 규칙에 빠르게 접근하기 위한 가이드입니다.**
**필요한 규칙만 로드하여 토큰 효율을 극대화합니다.**
