-- Newer Supabase projects don't grant table access to service_role for
-- tables created in the SQL editor. The server uses the service role key,
-- so give it access. anon and authenticated stay locked out (RLS, no policies).
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
