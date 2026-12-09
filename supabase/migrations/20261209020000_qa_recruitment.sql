-- QA Recruitment: new launcher app. The app itself does not exist yet, so it is added
-- with ready = false: the icon shows with a "Segera" label and cannot be opened.

alter table public.apps add column ready boolean not null default true;

alter table public.apps drop constraint apps_icon_check;
alter table public.apps add constraint apps_icon_check check (icon in ('sla', 'productivity', 'ors', 'qa'));

insert into public.apps (slug, name, launch_url, launch_mode, icon, separate_identity, sort_order, ready)
values ('qa-recruitment', 'QA Recruitment', 'https://qa-recruitment.example.com/sso/callback', 'token', 'qa', false, 40, false)
on conflict (slug) do nothing;

-- Platform admins see the new icon right away; other users get it from Pengaturan → User.
insert into public.user_app_access (user_id, app_slug, enabled)
select id, 'qa-recruitment', true from public.platform_users where is_platform_admin
on conflict (user_id, app_slug) do nothing;
