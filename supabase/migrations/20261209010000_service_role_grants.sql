-- New Supabase projects no longer grant table access to API roles automatically.
-- The app reaches every table through the server with the secret key (service_role),
-- so service_role needs explicit privileges. anon/authenticated get nothing.
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;
