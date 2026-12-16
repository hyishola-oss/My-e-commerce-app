-- Fixes found in the project review (Dec 2026).
-- Safe to run once in the Supabase SQL editor.

-- 1) A refunded order must stay refunded -------------------------------------------------
-- Previously a repeated payment confirmation (webhook retry, reloading the verify page)
-- could flip a refunded order back to 'paid'. CREATE OR REPLACE keeps the existing grants.
create or replace function public.finalize_paid_order(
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

  -- 'refunded' is final too: a late or repeated confirmation of a refunded payment must
  -- never turn the order back into 'paid' (that would erase the refund record).
  if v_order.payment_status in ('success', 'refunded') then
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

-- 2) A review can never be moved to another product --------------------------------------
-- The "update own review" policy only checks WHO owns the row, so a customer calling the
-- API directly could change product_id and get a review (and rating) on a product they
-- never bought. RLS cannot compare old and new values, a trigger can.
create or replace function public.freeze_review_target() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.product_id is distinct from old.product_id or new.user_id is distinct from old.user_id then
    raise exception 'A review cannot be moved to another product or user';
  end if;
  return new;
end $$;

drop trigger if exists freeze_review_target on public.product_reviews;
create trigger freeze_review_target
  before update on public.product_reviews
  for each row execute function public.freeze_review_target();

-- 3) WELCOME10 is advertised as "10% off your first order" ------------------------------
update public.coupons set first_order_only = true where code = 'WELCOME10';
