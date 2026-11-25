-- =====================================================================
-- Migration 5: let Supabase's API roles use the tables
--
-- Why this exists: newer Supabase projects do NOT automatically grant access to
-- tables you create yourself, so the API answered "permission denied for table
-- products". Two layers protect every table, and BOTH must allow a request:
--   1. GRANT  = may this role touch the table at all?   (this file)
--   2. RLS    = which ROWS may it see or change?        (migration 3)
-- We grant only what each role needs, and RLS narrows it further.
-- Safe to run more than once.
-- =====================================================================

grant usage on schema public to anon, authenticated, service_role;

-- ---------- service_role: our backend (bypasses RLS, needs full access) ----------
grant all on all tables    in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
alter default privileges in schema public grant all on tables    to service_role;
alter default privileges in schema public grant all on sequences to service_role;

-- ---------- anon: visitors who are not logged in ----------
grant select on public.categories, public.products, public.product_images, public.product_reviews to anon;
grant insert on public.newsletter_subscribers to anon;

-- ---------- authenticated: logged-in users (RLS decides which rows) ----------
grant select, insert, update, delete on all tables in schema public to authenticated;
-- ...then take back what customers must never do directly:
revoke insert, update, delete on public.payments            from authenticated;  -- written only by the backend
revoke insert, update, delete on public.order_items         from authenticated;
revoke insert, delete         on public.orders              from authenticated;  -- created by the backend function
revoke update, delete         on public.order_status_history from authenticated;

-- RLS policies call this helper, so every role that is checked by them must be able to run it.
grant execute on function public.is_admin() to anon, authenticated, service_role;
