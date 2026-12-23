-- Open API: keys for other systems to read data from the platform and its modules (/api/v1).
-- Only a SHA-256 hash of each key is stored; the key itself is shown once when it is made.
create table public.api_keys (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (length(trim(name)) between 2 and 80),
  key_prefix    text not null,
  key_hash      text not null unique,
  scopes        text[] not null check (cardinality(scopes) > 0),
  expires_at    timestamptz,
  revoked_at    timestamptz,
  created_by    uuid references public.platform_users (id) on delete set null,
  created_at    timestamptz not null default now(),
  last_used_at  timestamptz,
  total_calls   bigint not null default 0,
  window_start  timestamptz,
  window_calls  int not null default 0
);
alter table public.api_keys enable row level security;
revoke all on public.api_keys from anon, authenticated;
grant select, insert, update, delete on public.api_keys to service_role;

-- Finds an active key and counts the call, in one atomic step (used for the per-minute limit).
create or replace function public.use_api_key(p_hash text)
returns table (id uuid, name text, scopes text[], calls_this_minute int)
language sql security definer set search_path = '' as $$
  update public.api_keys k
     set last_used_at = now(),
         total_calls  = k.total_calls + 1,
         window_calls = case when k.window_start = date_trunc('minute', now()) then k.window_calls + 1 else 1 end,
         window_start = date_trunc('minute', now())
   where k.key_hash = p_hash
     and k.revoked_at is null
     and (k.expires_at is null or k.expires_at > now())
  returning k.id, k.name, k.scopes, k.window_calls;
$$;
revoke all on function public.use_api_key(text) from public, anon, authenticated;
grant execute on function public.use_api_key(text) to service_role;
