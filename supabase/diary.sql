-- Diaries: one row per diary year, its activities and achievements, and members' submissions.
-- Run once in Supabase → SQL Editor. Only the website's server can read or change these tables.

create table diary_years (
  year int primary key,
  tiers text[] not null default array['Medium', 'Hard', 'Elite', 'Master'],
  active boolean not null default false
);

create table diary_activities (
  id bigint generated always as identity primary key,
  year int not null references diary_years on delete cascade,
  boss text not null,
  size text not null default '',
  solo boolean not null default false,
  times text[] not null default array[]::text[],
  sort int not null default 0
);

create table diary_achievements (
  id bigint generated always as identity primary key,
  year int not null references diary_years on delete cascade,
  name text not null,
  activities bigint[] not null default array[]::bigint[]
);

create table diary_submissions (
  id bigint generated always as identity primary key,
  activity bigint not null references diary_activities on delete cascade,
  discord_user_id text not null,
  rsn text not null,
  time text not null,
  tier text not null,
  image text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  note text,
  decided_by text,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index diary_submissions_member on diary_submissions (discord_user_id);
create index diary_submissions_status on diary_submissions (status, created_at);

alter table diary_years enable row level security;
alter table diary_activities enable row level security;
alter table diary_achievements enable row level security;
alter table diary_submissions enable row level security;

-- Private storage for screenshots
insert into storage.buckets (id, name, public) values ('diary', 'diary', false);

-- This year's diary activities; staff fill in the times on the Diary setup page
insert into diary_years (year, active) values (2026, true);
insert into diary_activities (year, boss, size, solo, times, sort) values
  (2026, 'ToB', 'Duo', false, array['', '', '', ''], 1),
  (2026, 'ToB', 'Trio', false, array['', '', '', ''], 2),
  (2026, 'ToB', '4s', false, array['', '', '', ''], 3),
  (2026, 'ToB', '5s', false, array['', '', '', ''], 4),
  (2026, 'CM', 'Solo', true, array['', '', '', ''], 5),
  (2026, 'CM', 'Trio', false, array['', '', '', ''], 6),
  (2026, 'CM', '5s', false, array['', '', '', ''], 7),
  (2026, 'ToA', '300 Solo', true, array['', '', '', ''], 8),
  (2026, 'TFA', 'Duo', false, array['', '', '', ''], 9),
  (2026, 'TFA', 'Trio', false, array['', '', '', ''], 10),
  (2026, 'Fight Caves', '', true, array['', '', '', ''], 11),
  (2026, 'Inferno', '', true, array['', '', '', ''], 12),
  (2026, 'Colosseum', '', true, array['', '', '', ''], 13);
insert into diary_achievements (year, name, activities)
  select 2026, 'ToB Master', array_agg(id order by sort) from diary_activities where boss = 'ToB'
  union all
  select 2026, 'CM Master', array_agg(id order by sort) from diary_activities where boss = 'CM';
