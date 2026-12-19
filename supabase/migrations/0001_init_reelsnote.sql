-- ReelsNote Initial Schema for Supabase (PostgreSQL + pgvector)
-- Supabase SQL Editor에서 그대로 실행하세요.

create extension if not exists vector;

create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null check (
    category in ('dev_tip', 'app_idea', 'ui_ux', 'study', 'productivity', 'other')
  ),
  summary text not null,
  markdown_content text not null,
  app_idea_hook text not null default '',
  tags text[] not null default '{}',
  source_url text,
  source_platform text not null default 'other' check (
    source_platform in ('instagram_reels', 'youtube_shorts', 'other')
  ),
  raw_input text not null default '',
  embedding vector(768),
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists notes_category_idx on public.notes (category);
create index if not exists notes_created_at_idx on public.notes (created_at desc);
create index if not exists notes_tags_gin_idx on public.notes using gin (tags);

-- updated_at 자동 갱신 트리거
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists notes_set_updated_at on public.notes;
create trigger notes_set_updated_at
before update on public.notes
for each row execute function public.set_updated_at();

-- 시맨틱 검색용 RPC 함수 (pgvector)
create or replace function public.match_notes(
  query_embedding vector(768),
  match_threshold float default 0.5,
  match_count int default 10
)
returns table (
  id uuid,
  title text,
  category text,
  summary text,
  app_idea_hook text,
  tags text[],
  source_url text,
  similarity float
)
language sql stable
as $$
  select
    n.id,
    n.title,
    n.category,
    n.summary,
    n.app_idea_hook,
    n.tags,
    n.source_url,
    1 - (n.embedding <=> query_embedding) as similarity
  from public.notes n
  where n.embedding is not null
    and 1 - (n.embedding <=> query_embedding) > match_threshold
  order by n.embedding <=> query_embedding
  limit match_count;
$$;

-- MVP 개발용 기본 권한 부여 (추후 Auth/RLS 도입 시 정책으로 대체)
grant usage on schema public to anon, authenticated, service_role;
grant all privileges on table public.notes to anon, authenticated, service_role;
grant execute on function public.match_notes(vector(768), float, int) to anon, authenticated, service_role;
