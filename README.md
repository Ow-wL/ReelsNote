# ReelsNote

인스타 릴스·유튜브 쇼츠 등 짧은 정보성 영상을 **AI 필기 노트**로 자동 정리하고, 장르·주제별로 꺼내 보며 추후 앱 개발 아이디어로 연결하는 지식 아카이브 + MCP 서버입니다.

## 아키텍처

```text
reelsnote/
├─ src/core/            # Zod 스키마, URL 파서, Gemini 분석 파이프라인 + Vitest
├─ src/app/             # Next.js (App Router) 웹 UI & API Routes
├─ src/lib/             # Supabase 클라이언트 어댑터
├─ mcp/server.ts        # AI 코딩 에이전트 연동용 MCP 서버
├─ supabase/migrations/ # PostgreSQL + pgvector 스키마 & RPC
├─ docs/SPEC.md         # MVP 기획서
└─ AGENTS.md            # 바이브 코딩 하네스 규칙
```

## 빠른 시작

1. **의존성 설치**
   ```bash
   npm install
   ```

2. **환경 변수 설정** (루트에 `.env.local` 생성)
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key_here
   SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key_here
   ```
   > 환경 변수가 비어 있어도 로컬에서 Mock 분석기 + 인메모리 저장소로 바로 UI를 체험할 수 있습니다.

3. **Supabase 스키마 적용**
   - Supabase 대시보드 → SQL Editor에서 `supabase/migrations/0001_init_reelsnote.sql` 내용을 실행합니다.

4. **개발 서버 실행 & 검증**
   ```bash
   npm run dev         # http://localhost:3000
   npm run test        # 핵심 로직 단위 테스트
   npm run typecheck   # TypeScript 타입 체크
   npm run mcp:dev     # MCP 서버 실행
   ```
