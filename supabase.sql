create table if not exists race_entries (
  id uuid primary key default gen_random_uuid(),
  event_id text not null,
  device_id text not null,
  guest_name text not null,
  prediction text not null check (prediction in ('Boy', 'Girl')),
  baby_name text not null,
  created_at timestamptz not null default now(),
  unique (event_id, device_id)
);

alter table race_entries enable row level security;

drop policy if exists "Public can join events" on race_entries;
create policy "Public can join events" on race_entries
  for insert to anon, authenticated
  with check (true);

drop policy if exists "Public can view event entries" on race_entries;
create policy "Public can view event entries" on race_entries
  for select to anon, authenticated
  using (true);

alter publication supabase_realtime add table race_entries;

create table if not exists race_settings (
  event_id text primary key,
  encrypted_gender text not null,
  revealed boolean not null default false,
  organizer_code text,
  updated_at timestamptz not null default now()
);

alter table race_settings enable row level security;

drop policy if exists "Public can view race settings" on race_settings;
create policy "Public can view race settings" on race_settings
  for select to anon, authenticated using (true);

drop policy if exists "Public can update race settings" on race_settings;
create policy "Public can update race settings" on race_settings
  for insert to anon, authenticated with check (true);

drop policy if exists "Public can change race settings" on race_settings;
create policy "Public can change race settings" on race_settings
  for update to anon, authenticated using (true) with check (true);

alter publication supabase_realtime add table race_settings;

-- Run once when upgrading an existing race_entries table:
alter table race_entries add column if not exists device_id text;
update race_entries set device_id = gen_random_uuid()::text where device_id is null;
alter table race_entries alter column device_id set not null;
create unique index if not exists race_entries_event_device_unique on race_entries (event_id, device_id);

-- Grant table permissions to anon and authenticated roles:
grant usage on schema public to anon, authenticated;
grant select, insert on public.race_entries to anon, authenticated;
grant select, insert, update on public.race_settings to anon, authenticated;

-- Run once when upgrading an existing race_settings table:
alter table race_settings add column if not exists organizer_code text;
