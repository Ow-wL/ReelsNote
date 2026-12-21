-- ReelsNote v2 Schema Extension: Custom Folders, Share Queue (Inbox), Idea Syntheses
-- Supabase SQL Editor에서 실행하세요. (0001_init_reelsnote.sql 실행 이후 적용)

-- 1. 사용자 커스텀 폴더
create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  name text not null,
  color text not null default '#1F4A3F',
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists folders_sort_order_idx on public.folders (sort_order asc, created_at asc);

-- 2. notes 테이블 확장 (폴더 연결, 사용자 여백 메모, 추후 Auth user_id)
alter table public.notes
  add column if not exists user_id uuid,
  add column if not exists folder_id uuid references public.folders(id) on delete set null,
  add column if not exists user_memo text not null default '';

create index if not exists notes_folder_id_idx on public.notes (folder_id);

-- 3. 모바일 공유 수신 및 백그라운드 분석 대기열 (인박스)
create table if not exists public.ingestion_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  source_url text,
  source_platform text not null default 'other' check (
    source_platform in ('instagram_reels', 'youtube_shorts', 'other')
  ),
  raw_text text not null default '',
  status text not null default 'pending' check (
    status in ('pending', 'processing', 'ready', 'needs_input', 'failed')
  ),
  error_reason text not null default '',
  note_id uuid references public.notes(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ingestion_jobs_status_idx on public.ingestion_jobs (status, created_at desc);

drop trigger if exists ingestion_jobs_set_updated_at on public.ingestion_jobs;
create trigger ingestion_jobs_set_updated_at
before update on public.ingestion_jobs
for each row execute function public.set_updated_at();

-- 4. 여러 릴스를 엮어 만든 통합 요약 / 앱 기획서
create table if not exists public.idea_syntheses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  title text not null,
  source_note_ids uuid[] not null default '{}',
  bridge_summary text not null default '',
  synthesized_bullets text[] not null default '{}',
  mvp_pitch text not null default '',
  prd_markdown text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idea_syntheses_created_at_idx on public.idea_syntheses (created_at desc);

-- 5. 기본 폴더 시드 (비어 있을 때만 생성)
insert into public.folders (name, color, sort_order)
select v.name, v.color, v.sort_order
from (
  values
    ('캡스톤 기획', '#1F4A3F', 1),
    ('Next.js 공부', '#356684', 2),
    ('UI 레퍼런스', '#B35A1B', 3),
    ('AI 에이전트', '#6E4E82', 4)
) as v(name, color, sort_order)
where not exists (select 1 from public.folders);

-- 6. 개발 단계 권한 부여 (Phase 4 Auth 적용 시 RLS 정책으로 전환)
grant all privileges on table public.folders to anon, authenticated, service_role;
grant all privileges on table public.ingestion_jobs to anon, authenticated, service_role;
grant all privileges on table public.idea_syntheses to anon, authenticated, service_role;
