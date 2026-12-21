# <img src="docs/design/logo/reelsnote-logo.svg" alt="" width="40" align="top"> ReelsNote

인스타 릴스와 유튜브 쇼츠 속 정보를 AI 필기 노트로 정리하고, 흩어진 요약을 서로 엮어 앱 아이디어로 발전시키는 개인 지식 아카이브입니다.

A personal knowledge archive that turns Instagram Reels and YouTube Shorts into structured study notes and weaves them into app ideas. (English summary at the bottom.)

> 지금은 **v0.2**입니다. **Clean Cream** 기반 PC·모바일 워크스페이스, 커스텀 폴더, 모바일 PWA 1탭 공유(`/share`)와 차단 항목 보완 인박스(`needs_input`), 2단 마지널리아 리더(클릭 형광펜·여백 메모·관련 릴스 연결), 여러 노트를 엮는 **실시간 내용 엮기 보드 + AI 심층 기획서 생성**, 그리고 IDE 연동용 **MCP 서버**가 동작합니다. Supabase Auth 로그인 기반 다중 기기 계정 격리(RLS)와 `pgvector` 자동 임베딩 워커는 다음 단계에 추가할 예정입니다.

## 할 수 있는 일

- **릴스·쇼츠 필기화**: 유튜브 쇼츠 링크, 릴스 캡션, 또는 화면 캡처·짧은 영상을 넣으면 Gemini(`gemini-3.5-flash-lite`)가 제목·장르·요약·구조화 마크다운 필기·앱 아이디어 훅·태그로 정리합니다.
- **실시간 내용 엮기 & AI 기획서 조합**: 저장된 노트 2~5개를 체크하면 상단 보드에서 연결 체인과 통합 요약이 즉시 재조합됩니다. **AI 심층 기획서 생성**을 누르면 출처 노트를 근거로 PRD 초안과 추천 기술 스택을 생성합니다.
- **자동 관련 릴스 연결**: 각 카드와 리더 우측 패널에서 공통 태그·맥락·이종 장르 조합을 계산해 연결된 릴스를 띄우고, 버튼 한 번으로 두 노트를 바로 엮어볼 수 있습니다.
- **2단 마지널리아 리더**: 좌측에서 에디토리얼 필기 본문을 읽으며 문장을 클릭해 형광펜으로 표시하고 체크리스트를 관리합니다. 우측에서는 폴더 이동, 여백 메모 저장, 관련 릴스 점프를 처리합니다.
- **커스텀 폴더 & 뷰 밀도 전환**: 프로젝트·관심사별 폴더를 자유롭게 만들고, 장르·플랫폼(Reels / Shorts) 필터, 대형 카드 뷰 / 리스트 뷰 전환, `⌘K` 커맨드 팔레트로 빠르게 탐색합니다.
- **모바일 1탭 공유 & 인박스 보완**: PWA `share_target`(`/share`)으로 모바일 공유 시트에서 링크를 바로 보낼 수 있습니다.
- **MCP 서버 연동**: 로컬 IDE나 AI 코딩 에이전트에서 저장된 릴스 필기를 직접 검색하고 참고할 수 있습니다(`mcp/server.ts`).

## 환각 방지와 안전 원칙

짧은 영상 플랫폼은 링크만으로 본문을 읽기 어려운 경우가 많습니다. ReelsNote는 없는 내용을 그럴듯하게 지어내지 않도록 다음 원칙을 지킵니다.

- **근거 없는 요약 차단**: 인스타그램 릴스처럼 로그인 제한으로 메타데이터를 가져오지 못하면 임의의 템플릿 필기를 만들지 않고 **수집 인박스(`needs_input`)**로 안전하게 분기합니다. 나중에 캡션이나 스크린샷 1장을 보완할 때만 실제 노트로 변환합니다.
- **엄격한 출력 검증**: AI가 반환하는 노트와 조합 기획서는 모두 Zod 스키마(`StructuredNoteSchema`, `SynthesizedIdeaSchema`)로 검증한 뒤 저장합니다.
- **키와 권한 분리**: `GEMINI_API_KEY`와 Supabase 키는 서버 라우트와 로컬 `.env.local`에서만 읽고 클라이언트 번들에 노출하지 않습니다.

## 구조

```text
reelsnote/
├─ docs/
│  ├─ PRD.md                 # 제품 요구사항 정의서 (v2.1)
│  ├─ IMPLEMENTATION_PLAN.md # 단계별 구현 계획서
│  ├─ VERIFICATION_PLAN.md   # 검증 매트릭스 및 게이트 기준
│  └─ design/logo/           # ReelsNote SVG 브랜드 로고
├─ public/
│  ├─ logo.svg               # 앱·PWA 브랜드 아이콘
│  └─ manifest.json          # Android PWA share_target 매니페스트
├─ src/
│  ├─ core/                  # URL 파서, 메타 추출기, Gemini 분석·엮기 엔진, 관계 매칭 + Vitest
│  ├─ lib/                   # Supabase 어댑터 및 공용 스토어 헬퍼
│  ├─ components/            # Clean Cream v4 UI (엮기 보드, 2단 리더, 공유 모달, ⌘K 팔레트)
│  └─ app/                   # Next.js App Router 페이지(/, /share) 및 API Routes
├─ mcp/server.ts             # AI 에이전트 연동용 MCP 서버
├─ supabase/migrations/      # 0001 초기 스키마 + 0002 폴더·인박스·기획서 확장 SQL
└─ AGENTS.md                 # 개발·검증 하네스 규칙
```

세부 요구사항과 검증 계획은 [docs/PRD.md](docs/PRD.md), [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md), [docs/VERIFICATION_PLAN.md](docs/VERIFICATION_PLAN.md)에 정리했습니다.

## 기술 구성

- **Next.js 15 (App Router) + React 19 + TypeScript**: 웹·모바일 반응형 UI 및 서버 API 라우트
- **Tailwind CSS v4**: Clean Cream(`#F9F7F3` / `#F2EEE6` / `#1F4A3F` / `#A85316`) 디자인 시스템
- **Google GenAI SDK (`@google/genai`)**: `gemini-3.5-flash-lite` 기반 멀티모달 필기 분석 및 아이디어 조합
- **Supabase (PostgreSQL + `pgvector`)**: 노트·폴더·인박스·조합 기획서 저장 및 벡터 검색 확장 기반
- **Zod + Vitest**: 입출력 스키마 검증 및 핵심 파이프라인 단위 테스트
- **Model Context Protocol SDK**: `mcp/server.ts` 로컬 AI 코딩 도구 연동

## 로컬 실행과 검증

필요한 것: Node.js 22+ (LTS), npm.

1. **의존성 설치**
   ```powershell
   npm install
   ```

2. **환경 변수 설정** (프로젝트 루트에 `.env.local` 생성)
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   GEMINI_MODEL=gemini-3.5-flash-lite
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key_here
   SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key_here
   ```
   > 환경 변수가 비어 있어도 로컬에서 폴백 분석기와 인메모리 저장소로 전체 UI와 내용 엮기 흐름을 체험할 수 있습니다.

3. **Supabase 스키마 적용**
   - Supabase 대시보드 → SQL Editor에서 `supabase/migrations/0001_init_reelsnote.sql` 실행 후 `0002_v2_auth_folders_queue.sql`을 순서대로 실행합니다.

4. **개발 서버 실행 및 검증**
   ```powershell
   npm run dev         # http://localhost:3000
   npm run typecheck   # TypeScript 정적 검사
   npm test            # Vitest 단위 테스트 (4개 파일, 10개 케이스)
   npm run build       # Next.js 프로덕션 빌드 검증
   npm run mcp:dev     # MCP 서버 실행
   ```

## English summary

ReelsNote is a personal knowledge archive built with Next.js 15, TypeScript, Supabase, and Gemini (`gemini-3.5-flash-lite`). **v0.2 delivers the Clean Cream workspace, custom folders, PWA share-target intake (`/share`), a `needs_input` inbox for blocked Instagram Reels, a two-column marginalia reader with clickable highlights and auto-matched related reels, a live cross-note weaving board with AI PRD synthesis, and an MCP server (`mcp/server.ts`).** Supabase Auth with per-user RLS and automated `pgvector` embedding workers are scheduled for the next milestone.

- **Zero-hallucination intake**: When a platform blocks URL scraping (such as login-walled Instagram Reels), ReelsNote refuses to fabricate generic notes and routes the link to the `needs_input` inbox until a caption or screenshot is added.
- **Live weaving & idea synthesis**: Checking 2–5 notes updates a live synthesis board showing how the reels connect and can invoke Gemini to generate a structured MVP concept and PRD draft grounded in the selected notes.
- **Run locally**: Install dependencies with `npm install`, configure `.env.local` (optional — falls back cleanly to local memory and fallback synthesis), apply `supabase/migrations/0001_init_reelsnote.sql` and `0002_v2_auth_folders_queue.sql`, then run `npm run dev`.
