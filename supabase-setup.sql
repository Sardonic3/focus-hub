-- ===== Focus Hub: run this once in Supabase SQL Editor =====

-- 1) One row of app state per user
create table if not exists public.hub_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz default now()
);
alter table public.hub_state enable row level security;

create policy "own row select" on public.hub_state
  for select using (auth.uid() = user_id);
create policy "own row insert" on public.hub_state
  for insert with check (auth.uid() = user_id);
create policy "own row update" on public.hub_state
  for update using (auth.uid() = user_id);

-- 2) Private media bucket (photos + voice memos)
insert into storage.buckets (id, name, public)
values ('media', 'media', false)
on conflict (id) do nothing;

create policy "own media read" on storage.objects
  for select using (bucket_id = 'media' and auth.uid()::text = (storage.foldername(name))[1]);
create policy "own media write" on storage.objects
  for insert with check (bucket_id = 'media' and auth.uid()::text = (storage.foldername(name))[1]);
create policy "own media delete" on storage.objects
  for delete using (bucket_id = 'media' and auth.uid()::text = (storage.foldername(name))[1]);
