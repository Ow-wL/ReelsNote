# ReelsNote — Agent & Vibe Coding Harness (`AGENTS.md`)

이 문서는 AI 에이전트(Gemini 등)와 개발자가 `reelsnote` 저장소에서 일관된 품질로 협업하기 위한 규칙과 검증 하네스를 정의합니다.

## 1. 프로젝트 구조
- `src/core/`: 공통 Zod 스키마, URL 파서, Gemini 분석 파이프라인, Vitest 단위 테스트
- `src/app/`: Next.js (App Router, TypeScript, Tailwind CSS) 웹 UI 및 API Routes
- `src/lib/`: Supabase 서버 클라이언트 등 인프라 어댑터
- `mcp/server.ts`: 저장된 노트를 AI 코딩 에이전트가 조회할 수 있게 노출하는 MCP 서버
- `supabase/migrations/`: PostgreSQL + `pgvector` 스키마 및 RPC 함수

## 2. 개발 및 보안 원칙
- **시크릿 보호**: `.env`, `.env.local` 파일은 절대 커밋하지 않는다.
- **스키마 우선(Schema-First)**: AI 응답과 API 입출력은 반드시 `src/core/types.ts`의 Zod 스키마로 검증한다.
- **우아한 폴백(Graceful Fallback)**:
  - 인스타 릴스 URL 직접 수집이 차단될 경우, 사용자가 캡션/텍스트를 붙여넣어 분석할 수 있도록 항상 폴백 경로를 유지한다.
  - 로컬 개발 시 환경 변수가 비어 있으면 크래시 대신 Mock 분석기 또는 인메모리 저장소로 안전하게 동작하게 한다.
- **변경 후 검증 필수**: 코드를 수정한 뒤에는 아래 검증 명령어가 모두 통과하는지 확인한다.

## 3. 검증 커맨드
```bash
npm run test        # Vitest 단위 테스트
npm run typecheck   # TypeScript 전체 타입 체크
npm run build       # Next.js 프로덕션 빌드 검증
```
