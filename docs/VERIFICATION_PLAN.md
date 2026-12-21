# ReelsNote — 검증 계획서 (Verification & QA Plan)

- **목적**: 기능 동작 여부뿐 아니라 **모바일 공유 경험, 데이터 격리 보안(RLS), AI 필기 품질(환각 방지), 크로스플랫폼 동기화**를 정량적 기준으로 검증해 완성도를 보장함.

## 1. 5계층 검증 매트릭스

| 검증 계층 | 대상 | 검증 도구 / 방법 | 통과 기준 (Exit Criteria) |
| --- | --- | --- | --- |
| **L1. 단위 테스트** | URL 파서, Zod 스키마, 상태 머신 전이, 환각 방지 가드, Idea Synthesizer 프롬프트 빌더 | Vitest (`npm run test`) | 핵심 로직 테스트 20개 이상, 통과율 100%, 타입 체크(`tsc --noEmit`) 오류 0건 |
| **L2. API 통합 테스트** | `/api/share`, `/api/notes`, `/api/folders`, `/api/ideas/synthesize`, Supabase RLS | Vitest + Supabase 테스트 계정 2개(User A / User B) | User A의 노트를 User B 토큰으로 조회·수정·삭제 시도 시 **100% 차단(0건 반환/403)** |
| **L3. E2E 사용자 시나리오** | 로그인 → 공유 수신 → 큐 처리 → 폴더 이동 → 검색 → 아이디어 조합 → 삭제 | Playwright (모바일 390×844 & PC 1440×900 뷰포트) | 핵심 시나리오 5종 자동화 통과, 모바일/PC 레이아웃 깨짐 0건 |
| **L4. AI 품질·환각 평가 하네스** | 유튜브 쇼츠 10건 + 인스타 릴스(성공/차단) 10건 골든 데이터셋 | 평가 스크립트(`scripts/eval-ai.ts`) | JSON 스키마 준수율 100%, 차단된 릴스 환각률 **0%**(`needs_input` 정확 전환), 카테고리 분류 일치율 ≥ 85% |
| **L5. 실기기 & MCP 연동 검증** | Android PWA 공유 시트 / iOS 단축어 + PC 웹 동기화 + 로컬 IDE MCP 호출 | 실기기 체크리스트 + MCP Inspector | 모바일 공유 후 15초 내 PC 웹에 노트 반영, MCP `search_notes` / `list_app_ideas` 정상 응답 |

## 2. 핵심 리스크별 집중 검증 시나리오
1. **인스타 릴스 차단 시나리오**: 로그인 벽에 막힌 릴스 URL을 공유했을 때 엉뚱한 노트를 만들지 않고 `needs_input` 인박스에 들어가며, 사용자가 스크린샷 1장을 추가하면 정상 노트로 전환되는지 확인.
2. **비동기 큐 안정성**: 네트워크 지연이나 Gemini API 일시 오류 발생 시 `failed` 상태와 재시도(Retry) 버튼이 정상 동작하는지 확인.
3. **시크릿·보안 점검**: `.gitignore` 검증, 클라이언트 번들 내 `SERVICE_ROLE_KEY`·`GEMINI_API_KEY` 미노출 확인(`next build` 번들 스캔).

## 3. 단계별 게이트(Gate) 승인 절차
- **Gate 1 (설계 승인)**: PRD + 디자인 시안(A/B/C 중 택 1) + 구현·검증 계획 보고 및 승인 ← **현재 단계**
- **Gate 2 (알파 검증)**: Phase 1~2 완료 후 L1·L2 테스트 통과 및 실기기 공유 시연
- **Gate 3 (최종 배포 판정)**: Phase 3~4 완료 후 L1~L5 전체 통과 리포트 제출 → 승인 시에만 배포 진행
