-- =====================================================================
-- Migration 1: extensions, enums, tables, indexes
-- Run order: 1 schema -> 2 functions/triggers -> 3 RLS -> 4 storage -> seed.sql
-- =====================================================================

create extension if not exists pg_trgm with schema extensions;

-- ---------- Enums ----------
create type public.user_role      as enum ('customer', 'admin');
create type public.order_status   as enum (
  'pending_payment', 'processing', 'confirmed',
  'shipped', 'out_for_delivery', 'delivered', 'cancelled'
);
create type public.payment_status as enum ('pending', 'success', 'failed', 'abandoned', 'refunded');
create type public.discount_type  as enum ('percentage', 'fixed');

-- ---------- 1. profiles ----------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '',
  email       text,
  phone       text,
  avatar_url  text,
  role        public.user_role not null default 'customer',
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------- 2. categories (self-referencing = subcategories) ----------
create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  parent_id   uuid references public.categories (id) on delete set null,
  name        text not null,
  slug        text not null unique,
  description text,
  image_url   text,
  sort_order  int not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------- 3. products ----------
create table public.products (
  id               uuid primary key default gen_random_uuid(),
  category_id      uuid references public.categories (id) on delete set null,
  name             text not null,
  slug             text not null unique,
  description      text,
  specifications   jsonb not null default '{}'::jsonb,
  sku              text unique,
  price            numeric(12,2) not null check (price >= 0),
  discount_percent numeric(5,2)  not null default 0 check (discount_percent between 0 and 100),
  -- computed by the database so it can never drift from price/discount
  sale_price       numeric(12,2) generated always as
                     (round(price * (1 - discount_percent / 100), 2)) stored,
  stock_quantity   int not null default 0 check (stock_quantity >= 0),
  is_active        boolean not null default true,
  is_featured      boolean not null default false,
  is_best_seller   boolean not null default false,
  avg_rating       numeric(3,2) not null default 0,
  review_count     int not null default 0,
  sold_count       int not null default 0,
  search_vector    tsvector generated always as (
                     setweight(to_tsvector('english', coalesce(name, '')), 'A') ||
                     setweight(to_tsvector('english', coalesce(description, '')), 'B')
                   ) stored,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- ---------- 4. product_images ----------
create table public.product_images (
  id           uuid primary key default gen_random_uuid(),
  product_id   uuid not null references public.products (id) on delete cascade,
  url          text not null,
  storage_path text,
  alt_text     text,
  sort_order   int not null default 0,
  is_primary   boolean not null default false,
  created_at   timestamptz not null default now()
);

-- ---------- 5/6. carts, cart_items ----------
create table public.carts (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null unique references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.cart_items (
  id         uuid primary key default gen_random_uuid(),
  cart_id    uuid not null references public.carts (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  quantity   int not null check (quantity > 0 and quantity <= 100),
  created_at timestamptz not null default now(),
  unique (cart_id, product_id)
);

-- ---------- 7/8. wishlists, wishlist_items ----------
create table public.wishlists (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null unique references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.wishlist_items (
  id          uuid primary key default gen_random_uuid(),
  wishlist_id uuid not null references public.wishlists (id) on delete cascade,
  product_id  uuid not null references public.products (id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (wishlist_id, product_id)
);

-- ---------- 9. addresses ----------
create table public.addresses (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles (id) on delete cascade,
  label          text not null default 'Home',
  recipient_name text not null,
  phone          text not null,
  address_line   text not null,
  city           text not null,
  state          text not null,
  postal_code    text,
  instructions   text,
  is_default     boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- ---------- 13. coupons (created before orders, which references it) ----------
create table public.coupons (
  id             uuid primary key default gen_random_uuid(),
  code           text not null unique check (code = upper(code)),
  description    text,
  discount_type  public.discount_type not null,
  discount_value numeric(12,2) not null check (discount_value > 0),
  min_purchase   numeric(12,2) not null default 0 check (min_purchase >= 0),
  max_discount   numeric(12,2) check (max_discount is null or max_discount > 0),
  usage_limit    int check (usage_limit is null or usage_limit > 0),
  used_count     int not null default 0,
  starts_at      timestamptz,
  expires_at     timestamptz,
  is_active      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (discount_type <> 'percentage' or discount_value <= 100)
);

-- ---------- 10. orders ----------
create table public.orders (
  id                    uuid primary key default gen_random_uuid(),
  reference             text not null unique,   -- filled by trigger, e.g. ORD-261124-A1B2C3D4
  user_id               uuid not null references public.profiles (id) on delete restrict,
  status                public.order_status  not null default 'pending_payment',
  payment_status        public.payment_status not null default 'pending',
  customer_name         text not null,
  email                 text not null,
  phone                 text not null,
  delivery_address      text not null,
  delivery_state        text not null,
  delivery_city         text not null,
  postal_code           text,
  delivery_instructions text,
  subtotal              numeric(12,2) not null check (subtotal >= 0),
  delivery_fee          numeric(12,2) not null default 0 check (delivery_fee >= 0),
  discount_amount       numeric(12,2) not null default 0 check (discount_amount >= 0),
  total_amount          numeric(12,2) not null check (total_amount >= 0),
  coupon_id             uuid references public.coupons (id) on delete set null,
  coupon_code           text,
  carrier               text,
  tracking_number       text,
  estimated_delivery    date,
  cancelled_reason      text,
  stock_deducted        boolean not null default false,
  paid_at               timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

-- ---------- 11. order_items (snapshot of name/price at purchase time) ----------
create table public.order_items (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references public.orders (id) on delete cascade,
  product_id    uuid references public.products (id) on delete set null,
  product_name  text not null,
  product_image text,
  unit_price    numeric(12,2) not null check (unit_price >= 0),
  quantity      int not null check (quantity > 0),
  line_total    numeric(12,2) not null check (line_total >= 0)
);

-- ---------- 12. payments ----------
create table public.payments (
  id                uuid primary key default gen_random_uuid(),
  order_id          uuid not null references public.orders (id) on delete restrict,
  user_id           uuid not null references public.profiles (id) on delete restrict,
  provider          text not null default 'paystack',
  reference         text not null unique,
  amount            numeric(12,2) not null check (amount >= 0),
  currency          text not null default 'NGN',
  status            public.payment_status not null default 'pending',
  access_code       text,
  authorization_url text,
  channel           text,
  gateway_response  text,
  raw_response      jsonb,
  paid_at           timestamptz,
  verified_at       timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- ---------- 14. product_reviews ----------
create table public.product_reviews (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  rating     int not null check (rating between 1 and 5),
  title      text,
  comment    text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, user_id)
);

-- ---------- 15. order_status_history ----------
create table public.order_status_history (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references public.orders (id) on delete cascade,
  status     public.order_status not null,
  note       text,
  changed_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------- 16. notifications ----------
create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  type       text not null,
  title      text not null,
  message    text not null,
  data       jsonb not null default '{}'::jsonb,
  is_read    boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- 17. newsletter_subscribers ----------
create table public.newsletter_subscribers (
  id         uuid primary key default gen_random_uuid(),
  email      text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);

-- =====================================================================
-- Indexes (foreign keys are not indexed automatically in Postgres)
-- =====================================================================
create index categories_parent_idx        on public.categories (parent_id);
create index products_category_idx        on public.products (category_id);
create index products_active_featured_idx on public.products (is_active, is_featured);
create index products_active_best_idx     on public.products (is_active, is_best_seller);
create index products_price_idx           on public.products (sale_price);
create index products_created_idx         on public.products (created_at desc);
create index products_sold_idx            on public.products (sold_count desc);
create index products_search_idx          on public.products using gin (search_vector);
create index products_name_trgm_idx       on public.products using gin (name extensions.gin_trgm_ops);
create index product_images_product_idx   on public.product_images (product_id, sort_order);
create index cart_items_cart_idx          on public.cart_items (cart_id);
create index wishlist_items_wishlist_idx  on public.wishlist_items (wishlist_id);
create index addresses_user_idx           on public.addresses (user_id);
create unique index addresses_one_default_idx on public.addresses (user_id) where is_default;
create index orders_user_created_idx      on public.orders (user_id, created_at desc);
create index orders_status_idx            on public.orders (status);
create index orders_created_idx           on public.orders (created_at desc);
create index order_items_order_idx        on public.order_items (order_id);
create index payments_order_idx           on public.payments (order_id);
create index payments_user_idx            on public.payments (user_id);
-- Duplicate-payment protection: at most ONE successful payment per order
create unique index payments_one_success_per_order_idx on public.payments (order_id) where status = 'success';
create index reviews_product_idx          on public.product_reviews (product_id);
create index order_history_order_idx      on public.order_status_history (order_id, created_at);
create index notifications_user_idx       on public.notifications (user_id, is_read, created_at desc);
create unique index newsletter_email_idx  on public.newsletter_subscribers (lower(email));
