-- Digital Recruitment: platform identity, app access, ORS links, launch tokens, audit log.
-- All tables have RLS on with no policies: browsers (anon/authenticated keys) cannot read or
-- write them. Every read/write goes through the Next.js server with the service-role key,
-- after the server has checked who the user is (see src/lib/auth.ts).

create extension if not exists citext;

-- ---------------------------------------------------------------------------
-- Users of the platform (one account for SLA Network + Productivity RO).
-- ORS keeps its own users; here we only store a link to an ORS account.
-- ---------------------------------------------------------------------------
create table public.platform_users (
  id                uuid primary key default gen_random_uuid(),
  email             citext not null unique check (email = lower(email::text)),
  full_name         text not null check (length(trim(full_name)) > 0),
  -- NIK is never stored in full: a SHA-256 hash for matching, last 4 digits for display.
  nik_hash          text,
  nik_last4         text check (nik_last4 ~ '^[0-9]{4}$'),
  auth_user_id      uuid unique references auth.users (id) on delete set null,
  is_platform_admin boolean not null default false,
  status            text not null default 'invited' check (status in ('invited', 'active', 'inactive')),
  invited_by        uuid references public.platform_users (id) on delete set null,
  invited_at        timestamptz not null default now(),
  activated_at      timestamptz,
  last_login_at     timestamptz,
  deactivated_at    timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create unique index platform_users_nik_hash_key on public.platform_users (nik_hash) where nik_hash is not null;

-- ---------------------------------------------------------------------------
-- Apps shown in the launcher.
--   launch_mode = 'token': /go/<slug> sends a short-lived signed token to launch_url.
--   launch_mode = 'link' : /go/<slug> only opens launch_url (the app still asks for its own login).
-- ---------------------------------------------------------------------------
create table public.apps (
  slug                 text primary key check (slug ~ '^[a-z0-9-]+$'),
  name                 text not null,
  launch_url           text not null check (launch_url ~ '^https?://'),
  launch_mode          text not null default 'token' check (launch_mode in ('token', 'link')),
  icon                 text not null check (icon in ('sla', 'productivity', 'ors')),
  separate_identity    boolean not null default false, -- true for ORS: has its own master user
  sort_order           int not null default 0,
  enabled              boolean not null default true,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create table public.user_app_access (
  user_id     uuid not null references public.platform_users (id) on delete cascade,
  app_slug    text not null references public.apps (slug) on update cascade on delete cascade,
  enabled     boolean not null default true,
  updated_by  uuid references public.platform_users (id) on delete set null,
  updated_at  timestamptz not null default now(),
  primary key (user_id, app_slug)
);

-- ---------------------------------------------------------------------------
-- Read-only copy of ORS accounts (imported from an ORS / Metabase export).
-- The platform never creates or edits ORS users.
-- ---------------------------------------------------------------------------
create table public.ors_accounts (
  ors_user_id  text primary key,
  username     text not null,
  full_name    text not null,
  email        citext,
  nik_hash     text,
  nik_last4    text,
  role_label   text,
  location     text,
  is_active    boolean not null default true,
  imported_at  timestamptz not null default now()
);
create index ors_accounts_search_idx on public.ors_accounts
  using gin (to_tsvector('simple', coalesce(username, '') || ' ' || coalesce(full_name, '') || ' ' || coalesce(email::text, '') || ' ' || ors_user_id));

-- One platform user ↔ at most one ORS account, and vice versa.
create table public.ors_links (
  user_id      uuid primary key references public.platform_users (id) on delete cascade,
  ors_user_id  text not null unique references public.ors_accounts (ors_user_id) on update cascade on delete restrict,
  linked_by    uuid references public.platform_users (id) on delete set null,
  linked_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Launch tokens: one row per redirect, so a token can be redeemed once only.
-- ---------------------------------------------------------------------------
create table public.launch_tokens (
  jti          uuid primary key,
  user_id      uuid not null references public.platform_users (id) on delete cascade,
  app_slug     text not null references public.apps (slug) on update cascade on delete cascade,
  issued_at    timestamptz not null default now(),
  expires_at   timestamptz not null,
  redeemed_at  timestamptz
);
create index launch_tokens_expires_idx on public.launch_tokens (expires_at);

-- ---------------------------------------------------------------------------
-- Audit log (Pengaturan → Log aktivitas).
-- ---------------------------------------------------------------------------
create table public.audit_log (
  id              bigint generated always as identity primary key,
  at              timestamptz not null default now(),
  actor_id        uuid references public.platform_users (id) on delete set null,
  actor_email     text,
  action          text not null,
  target_user_id  uuid references public.platform_users (id) on delete set null,
  detail          jsonb not null default '{}'::jsonb
);
create index audit_log_at_idx on public.audit_log (at desc);
create index audit_log_target_idx on public.audit_log (target_user_id, at desc);

-- ---------------------------------------------------------------------------
-- updated_at
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger platform_users_touch before update on public.platform_users
  for each row execute function public.touch_updated_at();
create trigger apps_touch before update on public.apps
  for each row execute function public.touch_updated_at();
create trigger user_app_access_touch before update on public.user_app_access
  for each row execute function public.touch_updated_at();

-- Atomically mark a launch token as used. Returns the row only the first time.
create or replace function public.redeem_launch_token(p_jti uuid, p_app_slug text)
returns setof public.launch_tokens
language sql security definer set search_path = '' as $$
  update public.launch_tokens
     set redeemed_at = now()
   where jti = p_jti
     and app_slug = p_app_slug
     and redeemed_at is null
     and expires_at > now()
  returning *;
$$;
revoke all on function public.redeem_launch_token(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- RLS: on everywhere, no policies → only the service role can touch these tables.
-- ---------------------------------------------------------------------------
alter table public.platform_users  enable row level security;
alter table public.apps            enable row level security;
alter table public.user_app_access enable row level security;
alter table public.ors_accounts    enable row level security;
alter table public.ors_links       enable row level security;
alter table public.launch_tokens   enable row level security;
alter table public.audit_log       enable row level security;

-- ---------------------------------------------------------------------------
-- Seed apps (change the URLs in Pengaturan → Aplikasi).
-- ---------------------------------------------------------------------------
insert into public.apps (slug, name, launch_url, launch_mode, icon, separate_identity, sort_order) values
  ('sla-network',     'SLA Network',     'https://sla.example.com/sso/callback',          'token', 'sla',          false, 10),
  ('productivity-ro', 'Productivity RO', 'https://productivity.example.com/sso/callback', 'token', 'productivity', false, 20),
  ('ors',             'ORS',             'https://ors.example.com/',                      'link',  'ors',          true,  30);

-- Ends every Supabase session of one user (used by "Paksa logout" and "Nonaktifkan").
-- Access tokens already issued stop working on the next server check, because the server
-- validates every request with supabase.auth.getUser(), which needs a live session.
create or replace function public.revoke_user_sessions(p_auth_user_id uuid)
returns void
language sql security definer set search_path = '' as $$
  delete from auth.sessions where user_id = p_auth_user_id;
$$;
revoke all on function public.revoke_user_sessions(uuid) from public, anon, authenticated;

-- Only the server (service role) may call these.
grant execute on function public.redeem_launch_token(uuid, text) to service_role;
grant execute on function public.revoke_user_sessions(uuid) to service_role;
