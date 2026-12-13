-- handle_new_user() is the security definer trigger that creates a profile row when someone signs up.
-- By default Postgres lets every role execute a new function, so anon and authenticated users could
-- also call it directly through the API (/rest/v1/rpc/handle_new_user). Nobody needs to: the auth
-- trigger still fires, because trigger functions are not checked for EXECUTE when they run.
-- Flagged by the Supabase security advisor (function executable by anon / authenticated).

revoke execute on function public.handle_new_user() from public, anon, authenticated;
