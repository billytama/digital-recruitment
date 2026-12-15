-- One user list for every app:
--   1. A Google sign-in by someone who was not invited is saved as 'pending' (still blocked)
--      so an Admin can approve or reject it in Pengaturan → User.
--   2. Each app can declare roles; the role (and optional scope, e.g. a regional) per user
--      is stored on the platform and sent to the app on launch.
-- Only additions: no data is removed.

alter table public.platform_users drop constraint if exists platform_users_status_check;
alter table public.platform_users add constraint platform_users_status_check
  check (status in ('invited', 'active', 'inactive', 'pending'));
alter table public.platform_users add column if not exists requested_at timestamptz;

alter table public.user_app_access add column if not exists role text;
alter table public.user_app_access add column if not exists scope text;

-- roles: [{ "value": "admin", "label": "Admin" }, ...]; empty = the app manages roles itself.
-- scope_source: URL returning ["REGIONAL 1", ...] for the scope dropdown.
alter table public.apps add column if not exists roles jsonb not null default '[]'::jsonb;
alter table public.apps add column if not exists scope_label text;
alter table public.apps add column if not exists scope_source text;

update public.apps
   set roles = '[{"value":"admin","label":"Admin"},{"value":"manager","label":"Manager"},{"value":"viewer","label":"Viewer"}]'::jsonb,
       scope_label = 'Regional (untuk Manager)',
       scope_source = 'https://productivity-ro.digitalrecruitment-simgroup.workers.dev/api/public/regionals'
 where slug = 'productivity-ro';

-- Platform admins are Admin in Productivity RO. Others keep the role they already have there
-- until an Admin sets one here (role null = the app keeps its own value).
update public.user_app_access a
   set role = 'admin'
  from public.platform_users u
 where u.id = a.user_id and a.app_slug = 'productivity-ro' and u.is_platform_admin and a.role is null;
