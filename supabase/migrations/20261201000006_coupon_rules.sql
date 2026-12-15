-- =====================================================================
-- Migration 6: smarter coupons
--   per_user_limit   : how many times ONE customer may use the code (e.g. 1 = once each)
--   first_order_only : only customers who have never paid for an order yet
-- validate_coupon now also receives the customer's id so it can check both rules.
-- Safe to run once on top of migrations 1-5.
-- =====================================================================

alter table public.coupons
  add column if not exists per_user_limit   int check (per_user_limit is null or per_user_limit > 0),
  add column if not exists first_order_only boolean not null default false;

-- The old 2-argument version is replaced (keeping both would make calls ambiguous).
drop function if exists public.validate_coupon(text, numeric);

create function public.validate_coupon(p_code text, p_subtotal numeric, p_user_id uuid default null)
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

  -- Per-customer rules. "Used" means a PAID order that was not cancelled.
  if p_user_id is not null then
    if c.first_order_only and exists (
      select 1 from public.orders o
       where o.user_id = p_user_id and o.payment_status = 'success' and o.status <> 'cancelled'
    ) then raise exception 'COUPON_FIRST_ORDER_ONLY'; end if;

    if c.per_user_limit is not null and (
      select count(*) from public.orders o
       where o.user_id = p_user_id and o.coupon_id = c.id
         and o.payment_status = 'success' and o.status <> 'cancelled'
    ) >= c.per_user_limit then raise exception 'COUPON_ALREADY_USED'; end if;
  end if;

  if c.discount_type = 'percentage' then
    d := round(p_subtotal * c.discount_value / 100, 2);
    if c.max_discount is not null then d := least(d, c.max_discount); end if;
  else
    d := c.discount_value;
  end if;

  return query select c.id, c.code, least(d, p_subtotal);
end $$;

-- Same function as before, except that it now passes the customer to validate_coupon.
create or replace function public.create_order_from_cart(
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
      from public.validate_coupon(p_coupon_code, v_subtotal, p_user_id) vc;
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

-- Lock the new function to the backend, like the others.
revoke all on function public.validate_coupon(text, numeric, uuid) from public, anon, authenticated;
grant execute on function public.validate_coupon(text, numeric, uuid) to service_role;
