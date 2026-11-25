-- =====================================================================
-- Migration 2: helper functions, triggers, and business-logic RPCs
-- NOTE: every SECURITY DEFINER function sets search_path = '' and uses
-- fully-qualified names (public.table). This blocks search_path hijacking.
-- =====================================================================

-- ---------- updated_at ----------
create function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles','categories','products','carts','addresses',
                           'coupons','orders','product_reviews','payments'] loop
    execute format(
      'create trigger set_%1$s_updated_at before update on public.%1$I
         for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ---------- is_admin(): used by RLS policies ----------
create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and is_active
  );
$$;

-- ---------- New auth user -> profile + cart + wishlist ----------
-- Role is NEVER read from user metadata, so nobody can sign up as admin.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name, phone)
  values (
    new.id, new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.raw_user_meta_data ->> 'phone'
  );
  insert into public.carts (user_id) values (new.id);
  insert into public.wishlists (user_id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep profiles.email in sync when the auth email changes
create function public.sync_profile_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end $$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.sync_profile_email();

-- ---------- Block privilege escalation on profiles ----------
-- auth.uid() is NULL for the service role (our backend), so it is allowed through.
create function public.protect_profile_columns() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.role      is distinct from old.role
    or new.is_active is distinct from old.is_active
    or new.email     is distinct from old.email then
      raise exception 'Not allowed to change role, status or email directly';
    end if;
  end if;
  return new;
end $$;

create trigger protect_profile_columns
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- ---------- Order reference generation ----------
create function public.set_order_reference() returns trigger
language plpgsql as $$
declare ref text;
begin
  if new.reference is null or new.reference = '' then
    loop
      ref := 'ORD-' || to_char(now() at time zone 'utc', 'YYMMDD') || '-' ||
             upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
      exit when not exists (select 1 from public.orders where reference = ref);
    end loop;
    new.reference := ref;
  end if;
  return new;
end $$;

create trigger set_order_reference
  before insert on public.orders
  for each row execute function public.set_order_reference();

-- ---------- Order status history (automatic audit trail) ----------
create function public.log_order_status() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.order_status_history (order_id, status, changed_by)
    values (new.id, new.status, auth.uid());
  end if;
  return new;
end $$;

create trigger log_order_status
  after insert or update of status on public.orders
  for each row execute function public.log_order_status();

-- ---------- Product rating aggregates ----------
create function public.refresh_product_rating() returns trigger
language plpgsql security definer set search_path = '' as $$
declare pid uuid := coalesce(new.product_id, old.product_id);
begin
  update public.products p
     set avg_rating   = coalesce((select round(avg(r.rating)::numeric, 2)
                                    from public.product_reviews r where r.product_id = pid), 0),
         review_count = (select count(*) from public.product_reviews r where r.product_id = pid)
   where p.id = pid;
  return null;
end $$;

create trigger refresh_product_rating
  after insert or update or delete on public.product_reviews
  for each row execute function public.refresh_product_rating();

-- =====================================================================
-- Business-logic RPCs. Callable ONLY by the backend (service_role).
-- They make multi-step operations atomic: all steps succeed or none do.
-- =====================================================================

-- ---------- Coupon validation (prices come from the DB, never the client) ----------
create function public.validate_coupon(p_code text, p_subtotal numeric)
returns table (coupon_id uuid, coupon_code text, discount_amount numeric)
language plpgsql stable security definer set search_path = '' as $$
declare
  c public.coupons%rowtype;
  d numeric;
begin
  select * into c from public.coupons where code = upper(trim(p_code));
  if not found or not c.is_active          then raise exception 'COUPON_INVALID'; end if;
  if c.starts_at  is not null and c.starts_at  > now() then raise exception 'COUPON_NOT_STARTED'; end if;
  if c.expires_at is not null and c.expires_at < now() then raise exception 'COUPON_EXPIRED'; end if;
  if c.usage_limit is not null and c.used_count >= c.usage_limit then raise exception 'COUPON_USAGE_LIMIT'; end if;
  if p_subtotal < c.min_purchase           then raise exception 'COUPON_MIN_PURCHASE'; end if;

  if c.discount_type = 'percentage' then
    d := round(p_subtotal * c.discount_value / 100, 2);
    if c.max_discount is not null then d := least(d, c.max_discount); end if;
  else
    d := c.discount_value;
  end if;

  return query select c.id, c.code, least(d, p_subtotal);
end $$;

-- ---------- Create an order from the user's cart ----------
create function public.create_order_from_cart(
  p_user_id uuid, p_customer_name text, p_email text, p_phone text,
  p_address text, p_state text, p_city text, p_postal_code text, p_instructions text,
  p_coupon_code text, p_delivery_fee numeric
) returns public.orders
language plpgsql security definer set search_path = '' as $$
declare
  v_cart_id uuid;
  v_subtotal numeric := 0;
  v_discount numeric := 0;
  v_coupon_id uuid;
  v_coupon_code text;
  v_count int := 0;
  v_order public.orders;
  r record;
begin
  select id into v_cart_id from public.carts where user_id = p_user_id;
  if v_cart_id is null then raise exception 'CART_EMPTY'; end if;

  -- Validate every line against the real product row
  for r in
    select ci.quantity, p.name, p.sale_price, p.stock_quantity, p.is_active
      from public.cart_items ci
      join public.products p on p.id = ci.product_id
     where ci.cart_id = v_cart_id
  loop
    v_count := v_count + 1;
    if not r.is_active then raise exception 'PRODUCT_UNAVAILABLE: %', r.name; end if;
    if r.stock_quantity < r.quantity then raise exception 'INSUFFICIENT_STOCK: %', r.name; end if;
    v_subtotal := v_subtotal + r.sale_price * r.quantity;
  end loop;

  if v_count = 0 then raise exception 'CART_EMPTY'; end if;

  if p_coupon_code is not null and length(trim(p_coupon_code)) > 0 then
    select vc.coupon_id, vc.coupon_code, vc.discount_amount
      into v_coupon_id, v_coupon_code, v_discount
      from public.validate_coupon(p_coupon_code, v_subtotal) vc;
  end if;

  insert into public.orders (
    user_id, customer_name, email, phone,
    delivery_address, delivery_state, delivery_city, postal_code, delivery_instructions,
    subtotal, delivery_fee, discount_amount, total_amount, coupon_id, coupon_code
  ) values (
    p_user_id, p_customer_name, p_email, p_phone,
    p_address, p_state, p_city, p_postal_code, p_instructions,
    v_subtotal, p_delivery_fee, v_discount, v_subtotal + p_delivery_fee - v_discount,
    v_coupon_id, v_coupon_code
  ) returning * into v_order;

  insert into public.order_items (order_id, product_id, product_name, product_image, unit_price, quantity, line_total)
  select v_order.id, p.id, p.name,
         (select i.url from public.product_images i
           where i.product_id = p.id order by i.is_primary desc, i.sort_order limit 1),
         p.sale_price, ci.quantity, p.sale_price * ci.quantity
    from public.cart_items ci
    join public.products p on p.id = ci.product_id
   where ci.cart_id = v_cart_id;

  return v_order;
end $$;

-- ---------- Finalize a verified payment (idempotent + race-safe) ----------
-- Call this ONLY after the backend has verified the transaction with Paystack.
create function public.finalize_paid_order(
  p_order_id uuid, p_reference text, p_amount numeric,
  p_channel text, p_gateway_response text, p_raw jsonb
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_order public.orders;
  v_oversold jsonb := '[]'::jsonb;
  v_stock int;
  v_rows int;
  r record;
begin
  -- FOR UPDATE locks the row: if the webhook and the verify call arrive at the
  -- same instant, the second one waits, then sees payment_status = 'success'.
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;

  if v_order.payment_status = 'success' then
    return jsonb_build_object('already_processed', true, 'order_id', v_order.id, 'oversold', v_oversold);
  end if;

  if p_amount < v_order.total_amount then raise exception 'AMOUNT_MISMATCH'; end if;

  update public.payments
     set status = 'success', channel = p_channel, gateway_response = p_gateway_response,
         raw_response = p_raw, paid_at = now(), verified_at = now()
   where reference = p_reference and order_id = p_order_id;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then raise exception 'PAYMENT_NOT_FOUND'; end if;

  -- Order was cancelled before the money arrived: record it, flag for refund.
  if v_order.status = 'cancelled' then
    update public.orders set payment_status = 'success', paid_at = now() where id = v_order.id;
    return jsonb_build_object('already_processed', false, 'order_id', v_order.id,
                              'needs_refund', true, 'oversold', v_oversold);
  end if;

  for r in
    select oi.product_id, oi.quantity, oi.product_name
      from public.order_items oi
     where oi.order_id = v_order.id and oi.product_id is not null
  loop
    select stock_quantity into v_stock from public.products where id = r.product_id for update;
    if v_stock < r.quantity then
      v_oversold := v_oversold || jsonb_build_object('product', r.product_name,
                                                     'wanted', r.quantity, 'available', v_stock);
    end if;
    update public.products
       set stock_quantity = greatest(stock_quantity - r.quantity, 0),
           sold_count     = sold_count + r.quantity
     where id = r.product_id;
  end loop;

  if v_order.coupon_id is not null then
    update public.coupons set used_count = used_count + 1 where id = v_order.coupon_id;
  end if;

  -- Remove the purchased products from the customer's cart
  delete from public.cart_items ci
   using public.carts c
   where ci.cart_id = c.id and c.user_id = v_order.user_id
     and ci.product_id in (select product_id from public.order_items where order_id = v_order.id);

  update public.orders
     set payment_status = 'success', paid_at = now(), stock_deducted = true,
         status = case when status = 'pending_payment' then 'processing'::public.order_status else status end
   where id = v_order.id;

  return jsonb_build_object('already_processed', false, 'order_id', v_order.id,
                            'needs_refund', false, 'oversold', v_oversold);
end $$;

-- ---------- Cancel an order and restore stock ----------
create function public.cancel_order(p_order_id uuid, p_reason text)
returns public.orders
language plpgsql security definer set search_path = '' as $$
declare v_order public.orders;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if v_order.status in ('delivered', 'cancelled') then raise exception 'ORDER_NOT_CANCELLABLE'; end if;

  if v_order.stock_deducted then
    update public.products p
       set stock_quantity = p.stock_quantity + oi.quantity,
           sold_count     = greatest(p.sold_count - oi.quantity, 0)
      from public.order_items oi
     where oi.order_id = v_order.id and oi.product_id = p.id;
  end if;

  update public.orders
     set status = 'cancelled', cancelled_reason = p_reason, stock_deducted = false
   where id = v_order.id
   returning * into v_order;

  return v_order;
end $$;

-- ---------- Admin dashboard numbers in one round-trip ----------
-- pending_orders = awaiting payment or processing; completed = delivered.
create function public.admin_dashboard_stats() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'total_revenue',   coalesce((select sum(total_amount) from public.orders
                                  where payment_status = 'success' and status <> 'cancelled'), 0),
    'total_orders',    (select count(*) from public.orders where status <> 'pending_payment'),
    'total_customers', (select count(*) from public.profiles where role = 'customer'),
    'total_products',  (select count(*) from public.products where is_active),
    'pending_orders',  (select count(*) from public.orders where status in ('pending_payment', 'processing')),
    'completed_orders',(select count(*) from public.orders where status = 'delivered'),
    'orders_by_status',coalesce((select jsonb_object_agg(status, n) from
                          (select status, count(*) n from public.orders group by status) s), '{}'::jsonb),
    'sales_last_30_days', coalesce((select jsonb_agg(d order by d.day) from (
                          select paid_at::date as day, sum(total_amount) as revenue, count(*) as orders
                            from public.orders
                           where payment_status = 'success' and status <> 'cancelled'
                             and paid_at >= now() - interval '30 days'
                           group by paid_at::date) d), '[]'::jsonb),
    'best_sellers',    coalesce((select jsonb_agg(b) from (
                          select id, name, sold_count, sale_price from public.products
                           order by sold_count desc limit 5) b), '[]'::jsonb),
    'recent_transactions', coalesce((select jsonb_agg(t) from (
                          select p.reference, p.amount, p.status, p.channel, p.created_at, o.reference as order_reference
                            from public.payments p join public.orders o on o.id = p.order_id
                           order by p.created_at desc limit 10) t), '[]'::jsonb)
  );
$$;

-- ---------- Lock the RPCs to the backend ----------
revoke all on function public.validate_coupon(text, numeric)            from public, anon, authenticated;
revoke all on function public.create_order_from_cart(uuid, text, text, text, text, text, text, text, text, text, numeric)
                                                                        from public, anon, authenticated;
revoke all on function public.finalize_paid_order(uuid, text, numeric, text, text, jsonb)
                                                                        from public, anon, authenticated;
revoke all on function public.cancel_order(uuid, text)                  from public, anon, authenticated;
revoke all on function public.admin_dashboard_stats()                   from public, anon, authenticated;

grant execute on function public.validate_coupon(text, numeric)         to service_role;
grant execute on function public.create_order_from_cart(uuid, text, text, text, text, text, text, text, text, text, numeric)
                                                                        to service_role;
grant execute on function public.finalize_paid_order(uuid, text, numeric, text, text, jsonb)
                                                                        to service_role;
grant execute on function public.cancel_order(uuid, text)               to service_role;
grant execute on function public.admin_dashboard_stats()                to service_role;
