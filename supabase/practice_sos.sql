create table if not exists public.practice_sos (
  id integer primary key check (id = 1),
  category text not null check (category in ('general', 'injury', 'breathing', 'other')),
  stage text not null check (stage in ('waiting', 'accepted', 'ready', 'complete')),
  events jsonb not null default '[]'::jsonb
);

alter table public.practice_sos enable row level security;
revoke all on public.practice_sos from anon, authenticated;
