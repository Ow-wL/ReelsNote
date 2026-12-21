# ReelsNote — 개발 및 구현 계획서 (Implementation Plan)

- **연계 문서**: `docs/PRD.md` (v2.0), `docs/VERIFICATION_PLAN.md`
- **원칙**: 디자인 시안 확정 및 핵심 기능 검증 완료 전까지 프로덕션 배포를 보류하고, 단계별 마일스톤 승인 후 진행

## 1. 시스템 아키텍처 개요
- **Frontend (Web + Mobile PWA)**: Next.js (App Router, TypeScript, Tailwind CSS)
  - 모바일: PWA Manifest (`share_target`) + iOS 단축어 공유 엔드포인트(`/share`) + 반응형 하단 탭 UI
  - PC 웹: 좌측 폴더/장르 사이드바 + 중앙 노트 아카이브 + 우측 아이디어 조합 패널
- **Auth & Database**: Supabase (Auth + PostgreSQL + `pgvector` + Storage + RLS)
- **Async Ingestion & AI Pipeline**:
  - `POST /api/share` 또는 `POST /api/notes/ingest` → `ingestion_jobs` 테이블에 `pending` 등록
  - 비동기 워커(Next.js `after()` / Supabase Edge Function)가 URL 메타·쇼츠 영상 추출 → Gemini 멀티모달 분석 → Zod 스키마 검증 → `notes` 저장 + 임베딩 생성
- **Developer Ecosystem**: `mcp/server.ts` (사용자 토큰 기반 MCP 서버로 로컬 IDE·AI 에이전트 연동)

## 2. 데이터베이스 스키마 확장 설계 (Migration `0002_v2_auth_folders_queue.sql`)

| 테이블 | 주요 컬럼 | 역할 |
| --- | --- | --- |
| `profiles` | `id (auth.users FK)`, `display_name`, `avatar_url`, `created_at` | 로그인 사용자 프로필 |
| `folders` | `id`, `user_id`, `name`, `icon`, `color`, `sort_order` | 사용자 커스텀 장르·프로젝트 폴더 |
| `ingestion_jobs` | `id`, `user_id`, `source_url`, `raw_text`, `media_path`, `status (pending/processing/ready/needs_input/failed)`, `error_reason`, `note_id` | 모바일 공유 수신 및 백그라운드 처리 상태 관리 |
| `notes` (확장) | 기존 컬럼 + `user_id`, `folder_id`, `status`, `is_pinned` | 사용자 격리(RLS) 및 폴더 매핑 |
| `idea_syntheses` | `id`, `user_id`, `title`, `source_note_ids uuid[]`, `prd_markdown`, `created_at` | 여러 노트를 조합해 생성한 앱 기획서 보관 |

> **보안 전환**: v0.1의 개발용 전체 허용 GRANT를 제거하고, 모든 테이블에 `auth.uid() = user_id` 기반 RLS 정책 적용.

## 3. 단계별 개발 로드맵 (4 Phases / 총 3주 기준)

### Phase 0: 디자인 시안 확정 (현재 보고 단계)
- 시안 A(클린 필기장), B(폴더형 모바일 아카이브), C(에디토리얼 라이브러리) 비교 보고 및 최종 UI 방향성 확정.

### Phase 1: 인증·폴더·DB 리팩터링 (Week 1 전반)
- Supabase Auth(Google/GitHub 로그인) 및 Next.js Middleware 세션 보호 구현.
- `0002_v2_auth_folders_queue.sql` 적용 및 RLS 정책 활성화.
- 커스텀 폴더 CRUD (`/api/folders`) 및 노트 폴더 이동/수정 기능 구현.

### Phase 2: 모바일 공유 수신 & 백그라운드 분석 큐 (Week 1 후반 ~ Week 2 전반)
- PWA `manifest.json` (`share_target`) + `/share` 수신 페이지 구현 (Android 1탭 공유).
- iOS 단축어(Shortcut)용 API 토큰 발급 및 1클릭 공유 가이드 제공.
- `ingestion_jobs` 비동기 처리 파이프라인 구축: 성공 시 자동 폴더링, 인스타 차단 등 실패 시 `needs_input` 인박스로 분류 + 원클릭 캡션/스크린샷 보완 UI.
- Gemini 임베딩(`text-embedding-004` 계열) 저장 및 `pgvector` 시맨틱 검색 연결.

### Phase 3: 확정 디자인 전면 적용 & 아이디어 조합기 (Week 2 후반)
- Phase 0에서 확정된 디자인 시안으로 모바일·PC 반응형 UI 전면 재구축.
- **Idea Synthesizer (`/api/ideas/synthesize`)**: 선택한 2~5개 노트를 조합해 "앱 컨셉 · 타깃 · 핵심 기능 · 추천 기술 스택" 기획서 자동 생성 및 저장.

### Phase 4: MCP 서버 고도화 · 전체 검증 · 최종 배포 판정 (Week 3)
- `mcp/server.ts`에 사용자 인증 토큰 및 `get_folder_notes`, `list_synthesized_ideas` 툴 추가.
- `VERIFICATION_PLAN.md` 기준 단위·통합·E2E·AI 품질·보안 검증 100% 통과 확인.
- 최종 검토 승인 후 Vercel 프로덕션 배포 및 GitHub 포트폴리오 패키징.
