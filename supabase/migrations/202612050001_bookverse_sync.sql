-- Apply in the Supabase SQL editor for the project configured in .env.local.
-- Every row and file is private to its authenticated owner.
create table if not exists public.bookverse_sync (
  user_id uuid primary key references auth.users (id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.bookverse_sync enable row level security;
revoke all on public.bookverse_sync from anon;
grant select, insert, update on public.bookverse_sync to authenticated;

drop policy if exists "Users read their BOOKVERSE sync" on public.bookverse_sync;
create policy "Users read their BOOKVERSE sync" on public.bookverse_sync
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Users write their BOOKVERSE sync" on public.bookverse_sync;
create policy "Users write their BOOKVERSE sync" on public.bookverse_sync
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Users update their BOOKVERSE sync" on public.bookverse_sync;
create policy "Users update their BOOKVERSE sync" on public.bookverse_sync
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bookverse-files', 'bookverse-files', false, 104857600, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 104857600,
  allowed_mime_types = array['application/pdf'];

drop policy if exists "Users read their BOOKVERSE PDFs" on storage.objects;
create policy "Users read their BOOKVERSE PDFs" on storage.objects
  for select to authenticated using (bucket_id = 'bookverse-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Users upload their BOOKVERSE PDFs" on storage.objects;
create policy "Users upload their BOOKVERSE PDFs" on storage.objects
  for insert to authenticated with check (bucket_id = 'bookverse-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Users update their BOOKVERSE PDFs" on storage.objects;
create policy "Users update their BOOKVERSE PDFs" on storage.objects
  for update to authenticated using (bucket_id = 'bookverse-files' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'bookverse-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
