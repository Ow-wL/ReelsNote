# ReelsNote MVP Specification

## 1. 핵심 문제와 목표
- **문제**: 인스타 릴스·유튜브 쇼츠에서 유용한 개발 팁, 공부 자료, 앱 아이디어를 봐도 저장만 해두고 다시 꺼내 보지 못함.
- **해결**: 링크나 내용을 공유하면 AI가 **장르별 필기 노트 + 추후 앱 개발 아이디어 훅(Idea Hook)**으로 자동 구조화하고, 웹과 **MCP 서버**를 통해 언제든 검색·활용할 수 있게 함.

## 2. MVP 핵심 유저 플로우
1. **입력**: 사용자가 웹 앱(모바일 PWA 지원)에서 유튜브 쇼츠/인스타 릴스 URL 또는 캡션·메모를 입력.
2. **수집 & 분석 (`packages/core`)**:
   - URL 플랫폼 판별 (`youtube_shorts`, `instagram_reels`, `other`)
   - 유튜브 쇼츠 메타데이터/자막 수집 시도, 인스타 릴스 제한 시 사용자 입력 텍스트/메모로 매끄럽게 폴백
   - Gemini API(`@google/genai`)로 구조화된 JSON 출력 생성:
     - `title`: 노트 제목
     - `category`: `dev_tip` | `app_idea` | `ui_ux` | `study` | `productivity` | `other`
     - `summary`: 3줄 이내 핵심 요약
     - `markdownContent`: 목차·핵심 포인트·체크리스트가 정리된 필기 노트
     - `appIdeaHook`: 추후 앱 개발 시 활용할 수 있는 1~2문장 아이디어 포인트
     - `tags`: 최대 5개 키워드 태그
3. **저장 & 검색 (Supabase)**:
   - PostgreSQL `notes` 테이블에 저장 + `pgvector` 임베딩 저장(2단계 고도화)
   - 웹에서 카테고리 필터, 검색, 노트 수정/삭제, 공유 카드 보기 지원
4. **AI 에이전트 연동 (`packages/mcp-server`)**:
   - `search_notes`: 키워드/카테고리로 노트 검색
   - `list_app_ideas`: 앱 개발 아이디어 훅이 담긴 노트 모아보기
   - `get_note`: 특정 노트 전문 조회

## 3. 2주 마일스톤
- **Day 1~2 (기반 구축)**: 모노레포 스캐폴딩, `AGENTS.md`, Supabase SQL 마이그레이션, `packages/core` 스키마·파서·분석기 + Vitest 테스트
- **Day 3~5 (웹 MVP)**: Next.js 입력 폼, 노트 보관함 UI, `/api/notes` 연동, Supabase 실연동
- **Day 6~8 (수집 고도화 & 검색)**: 유튜브 쇼츠 자막/메타 추출기, PWA Share Target 설정, `pgvector` 시맨틱 검색
- **Day 9~11 (MCP 서버 & 검증)**: `packages/mcp-server` 완성 및 로컬 테스트, 핵심 경로 테스트 보강
- **Day 12~14 (배포 & 패키징)**: Vercel 프로덕션 배포, 데모 GIF·아키텍처가 담긴 README 완성
