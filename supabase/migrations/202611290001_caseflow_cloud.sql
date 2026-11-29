-- Case Flow cloud sync and web-push storage.
-- Run this migration in the Supabase SQL editor for the project.
create table if not exists public.caseflow_cloud (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{"version":1,"records":{"clients":[],"notes":[],"reminders":[]},"deleted":{}}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.caseflow_cloud enable row level security;
create policy "Users can read their Case Flow data" on public.caseflow_cloud
  for select to authenticated using (auth.uid() = user_id);
create policy "Users can create their Case Flow data" on public.caseflow_cloud
  for insert to authenticated with check (auth.uid() = user_id);
create policy "Users can update their Case Flow data" on public.caseflow_cloud
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  updated_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_id_idx on public.push_subscriptions(user_id);
alter table public.push_subscriptions enable row level security;
create policy "Users can read their push subscriptions" on public.push_subscriptions
  for select to authenticated using (auth.uid() = user_id);
create policy "Users can add their push subscriptions" on public.push_subscriptions
  for insert to authenticated with check (auth.uid() = user_id);
create policy "Users can update their push subscriptions" on public.push_subscriptions
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can remove their push subscriptions" on public.push_subscriptions
  for delete to authenticated using (auth.uid() = user_id);

create table if not exists public.reminder_deliveries (
  user_id uuid not null references auth.users(id) on delete cascade,
  reminder_sync_id text not null,
  occurrence_ms bigint not null,
  endpoint text not null,
  claimed_at timestamptz not null default now(),
  primary key (user_id, reminder_sync_id, occurrence_ms, endpoint)
);
alter table public.reminder_deliveries enable row level security;
-- No client policies: only the Edge Function's service-role client may access delivery claims.
