-- ReelsNote v2.1 Security & Multi-Device Auth Migration (Supabase Auth + RLS)
-- 주의: 이 SQL은 Supabase Authentication(Google/GitHub 로그인)을 활성화한 뒤
--       멀티유저/프로덕션 배포 직전에 실행하세요.

-- 1. 사용자 프로필 테이블
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  avatar_url text not null default '',
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- 2. 사용자별 격리 인덱스
create index if not exists folders_user_id_idx on public.folders (user_id);
create index if not exists notes_user_id_idx on public.notes (user_id);
create index if not exists ingestion_jobs_user_id_idx on public.ingestion_jobs (user_id);
create index if not exists idea_syntheses_user_id_idx on public.idea_syntheses (user_id);

-- 3. Row Level Security (RLS) 활성화
alter table public.profiles enable row level security;
alter table public.folders enable row level security;
alter table public.notes enable row level security;
alter table public.ingestion_jobs enable row level security;
alter table public.idea_syntheses enable row level security;

-- 4. 본인 데이터만 접근 가능한 정책 (auth.uid() = user_id)
drop policy if exists "profiles_own_all" on public.profiles;
create policy "profiles_own_all" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "folders_own_all" on public.folders;
create policy "folders_own_all" on public.folders
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "notes_own_all" on public.notes;
create policy "notes_own_all" on public.notes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "ingestion_jobs_own_all" on public.ingestion_jobs;
create policy "ingestion_jobs_own_all" on public.ingestion_jobs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "idea_syntheses_own_all" on public.idea_syntheses;
create policy "idea_syntheses_own_all" on public.idea_syntheses
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 5. 시맨틱 검색 RPC에도 auth.uid() 격리 강제
create or replace function public.match_notes(
  query_embedding vector(768),
  match_threshold float default 0.45,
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
    and (auth.uid() is null or n.user_id = auth.uid())
    and 1 - (n.embedding <=> query_embedding) > match_threshold
  order by n.embedding <=> query_embedding
  limit match_count;
$$;
