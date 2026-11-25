-- =====================================================================
-- Migration 3: Row Level Security
-- Pattern: (select auth.uid()) is wrapped in a sub-select so Postgres
-- evaluates it once per query instead of once per row (much faster).
-- The backend uses the service role, which bypasses RLS, so these
-- policies are the safety net for anything reaching the DB with a user JWT.
-- =====================================================================

alter table public.profiles               enable row level security;
alter table public.categories             enable row level security;
alter table public.products               enable row level security;
alter table public.product_images         enable row level security;
alter table public.carts                  enable row level security;
alter table public.cart_items             enable row level security;
alter table public.wishlists              enable row level security;
alter table public.wishlist_items         enable row level security;
alter table public.addresses              enable row level security;
alter table public.coupons                enable row level security;
alter table public.orders                 enable row level security;
alter table public.order_items            enable row level security;
alter table public.payments               enable row level security;
alter table public.product_reviews        enable row level security;
alter table public.order_status_history   enable row level security;
alter table public.notifications          enable row level security;
alter table public.newsletter_subscribers enable row level security;

-- ---------- profiles ----------
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy profiles_admin_update on public.profiles for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
-- (no insert policy: profiles are created only by the signup trigger)

-- ---------- categories ----------
create policy categories_public_read on public.categories for select to anon, authenticated
  using (is_active or (select public.is_admin()));
create policy categories_admin_all on public.categories for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------- products ----------
create policy products_public_read on public.products for select to anon, authenticated
  using (is_active or (select public.is_admin()));
create policy products_admin_all on public.products for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------- product_images ----------
create policy product_images_public_read on public.product_images for select to anon, authenticated
  using (
    exists (select 1 from public.products p where p.id = product_images.product_id and p.is_active)
    or (select public.is_admin())
  );
create policy product_images_admin_all on public.product_images for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------- carts / cart_items ----------
create policy carts_own on public.carts for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy cart_items_own on public.cart_items for all to authenticated
  using (exists (select 1 from public.carts c
                  where c.id = cart_items.cart_id and c.user_id = (select auth.uid())))
  with check (exists (select 1 from public.carts c
                       where c.id = cart_items.cart_id and c.user_id = (select auth.uid())));

-- ---------- wishlists / wishlist_items ----------
create policy wishlists_own on public.wishlists for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy wishlist_items_own on public.wishlist_items for all to authenticated
  using (exists (select 1 from public.wishlists w
                  where w.id = wishlist_items.wishlist_id and w.user_id = (select auth.uid())))
  with check (exists (select 1 from public.wishlists w
                       where w.id = wishlist_items.wishlist_id and w.user_id = (select auth.uid())));

-- ---------- addresses ----------
create policy addresses_own on public.addresses for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy addresses_admin_read on public.addresses for select to authenticated
  using ((select public.is_admin()));

-- ---------- coupons: admin only (customers validate through the backend) ----------
create policy coupons_admin_all on public.coupons for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------- orders: customers read only; creation goes through the backend RPC ----------
create policy orders_select on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy orders_admin_update on public.orders for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy order_items_select on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o
                  where o.id = order_items.order_id
                    and (o.user_id = (select auth.uid()) or (select public.is_admin()))));

-- ---------- payments: read-only for everyone; written only by the backend ----------
create policy payments_select on public.payments for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
revoke insert, update, delete on public.payments from anon, authenticated;
revoke insert, update, delete on public.order_items from anon, authenticated;
revoke insert, delete on public.orders from anon, authenticated;

-- ---------- product_reviews: public read, verified buyers write ----------
create policy reviews_public_read on public.product_reviews for select to anon, authenticated
  using (true);
create policy reviews_insert_buyer on public.product_reviews for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1
        from public.order_items oi
        join public.orders o on o.id = oi.order_id
       where oi.product_id = product_reviews.product_id
         and o.user_id = (select auth.uid())
         and o.payment_status = 'success'
         and o.status <> 'cancelled'
    )
  );
create policy reviews_update_own on public.product_reviews for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy reviews_delete_own_or_admin on public.product_reviews for delete to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- ---------- order_status_history ----------
create policy order_history_select on public.order_status_history for select to authenticated
  using (exists (select 1 from public.orders o
                  where o.id = order_status_history.order_id
                    and (o.user_id = (select auth.uid()) or (select public.is_admin()))));
create policy order_history_admin_insert on public.order_status_history for insert to authenticated
  with check ((select public.is_admin()));

-- ---------- notifications ----------
create policy notifications_select_own on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy notifications_update_own on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy notifications_delete_own on public.notifications for delete to authenticated
  using (user_id = (select auth.uid()));
create policy notifications_admin_all on public.notifications for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------- newsletter_subscribers: anyone may subscribe; only admins read ----------
create policy newsletter_subscribe on public.newsletter_subscribers for insert to anon, authenticated
  with check (true);
create policy newsletter_admin_read on public.newsletter_subscribers for select to authenticated
  using ((select public.is_admin()));
create policy newsletter_admin_delete on public.newsletter_subscribers for delete to authenticated
  using ((select public.is_admin()));
