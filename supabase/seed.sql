-- =====================================================================
-- Seed data (development/testing only). Prices are in NGN.
-- Safe to run once on a fresh database.
--
-- Making your first admin:
--   1. Sign up normally through the app (or Supabase Dashboard > Authentication).
--   2. Then run, with your own email:
--        update public.profiles set role = 'admin' where email = 'you@example.com';
-- =====================================================================

-- ---------- Categories ----------
insert into public.categories (name, slug, description, sort_order) values
  ('Electronics',   'electronics',   'Phones, laptops and accessories', 1),
  ('Fashion',       'fashion',       'Clothing, bags and style',        2),
  ('Home & Living', 'home-living',   'Everything for your home',        3),
  ('Beauty',        'beauty',        'Skincare and body care',          4);

insert into public.categories (parent_id, name, slug, sort_order)
select p.id, v.name, v.slug, v.sort_order
from (values
  ('electronics', 'Phones & Tablets', 'phones-tablets', 1),
  ('electronics', 'Laptops',          'laptops',        2),
  ('electronics', 'Accessories',      'accessories',    3),
  ('fashion',     'Men',              'mens-wear',      1),
  ('fashion',     'Women',            'womens-wear',    2)
) as v(parent_slug, name, slug, sort_order)
join public.categories p on p.slug = v.parent_slug;

-- ---------- Products ----------
insert into public.products
  (category_id, name, slug, sku, description, specifications,
   price, discount_percent, stock_quantity, is_featured, is_best_seller)
select c.id, v.name, v.slug, v.sku, v.description, v.specs::jsonb,
       v.price, v.discount, v.stock, v.featured, v.best
from (values
  ('phones-tablets','Aurora X12 Smartphone','aurora-x12-smartphone','SKU-0001',
   'A fast 6.7-inch AMOLED smartphone with all-day battery life and a 50MP camera.',
   '{"Display":"6.7-inch AMOLED","Storage":"256GB","RAM":"8GB","Battery":"5000mAh"}',
   349000, 10, 25, true, true),
  ('phones-tablets','Nimbus Tab 10 Tablet','nimbus-tab-10-tablet','SKU-0002',
   'A lightweight 10-inch tablet for reading, streaming and note-taking.',
   '{"Display":"10.4-inch LCD","Storage":"128GB","Battery":"7040mAh"}',
   185000, 0, 40, true, false),
  ('laptops','Vertex Pro 14 Laptop','vertex-pro-14-laptop','SKU-0003',
   'A slim 14-inch laptop built for work and study, with a bright display and long battery life.',
   '{"Display":"14-inch FHD","Processor":"8-core","RAM":"16GB","Storage":"512GB SSD"}',
   620000, 5, 15, true, true),
  ('accessories','SoundWave ANC Headphones','soundwave-anc-headphones','SKU-0004',
   'Wireless over-ear headphones with active noise cancellation and 30-hour battery.',
   '{"Connectivity":"Bluetooth 5.3","Battery":"30 hours","Weight":"250g"}',
   45000, 15, 60, false, true),
  ('accessories','PowerCore 20000mAh Power Bank','powercore-20000-power-bank','SKU-0005',
   'High-capacity power bank with fast charging for two devices at once.',
   '{"Capacity":"20000mAh","Output":"22.5W","Ports":"2x USB-A, 1x USB-C"}',
   18500, 0, 120, false, true),
  ('mens-wear','Classic Linen Shirt','classic-linen-shirt','SKU-0006',
   'A breathable, relaxed-fit linen shirt that keeps you cool in warm weather.',
   '{"Material":"100% linen","Fit":"Regular","Care":"Machine wash cold"}',
   14500, 0, 80, false, false),
  ('womens-wear','Ankara Wrap Dress','ankara-wrap-dress','SKU-0007',
   'A vibrant Ankara print wrap dress, tailored for a flattering fit.',
   '{"Material":"Cotton wax print","Length":"Midi","Care":"Hand wash"}',
   22000, 20, 50, true, false),
  ('womens-wear','Leather Crossbody Bag','leather-crossbody-bag','SKU-0008',
   'A compact genuine-leather crossbody bag with an adjustable strap.',
   '{"Material":"Genuine leather","Closure":"Zip","Strap":"Adjustable"}',
   28000, 10, 35, true, false),
  ('home-living','Ceramic Dinnerware Set (16 pcs)','ceramic-dinnerware-set-16','SKU-0009',
   'A durable 16-piece ceramic dinner set for four, dishwasher and microwave safe.',
   '{"Pieces":"16","Material":"Ceramic","Dishwasher safe":"Yes"}',
   32000, 0, 30, false, false),
  ('home-living','Memory Foam Pillow (2-pack)','memory-foam-pillow-2-pack','SKU-0010',
   'Two contoured memory-foam pillows for comfortable, supportive sleep.',
   '{"Filling":"Memory foam","Cover":"Removable, washable","Pack":"2 pillows"}',
   12000, 25, 90, false, true),
  ('beauty','Shea Butter Body Care Set','shea-butter-body-care-set','SKU-0011',
   'Natural shea butter body butter, soap and lip balm gift set.',
   '{"Contents":"Body butter, soap, lip balm","Skin type":"All"}',
   9500, 0, 100, true, true),
  ('beauty','Vitamin C Glow Serum','vitamin-c-glow-serum','SKU-0012',
   'A brightening vitamin C serum that evens skin tone and adds glow.',
   '{"Volume":"30ml","Key ingredient":"15% Vitamin C","Skin type":"All"}',
   7800, 10, 70, false, false)
) as v(cat_slug, name, slug, sku, description, specs, price, discount, stock, featured, best)
join public.categories c on c.slug = v.cat_slug;

-- ---------- Product images (stable placeholder photos; replace via admin upload) ----------
insert into public.product_images (product_id, url, alt_text, sort_order, is_primary)
select p.id,
       'https://picsum.photos/seed/' || p.slug || '-' || n || '/800/800',
       p.name || ' - image ' || n,
       n,
       n = 1
from public.products p
cross join generate_series(1, 3) as n;

-- ---------- Coupons ----------
insert into public.coupons (code, description, discount_type, discount_value, min_purchase, max_discount, usage_limit, expires_at, first_order_only) values
  ('WELCOME10', '10% off your first order (max NGN 10,000)', 'percentage', 10,   20000, 10000, 1000, now() + interval '1 year', true),
  ('SAVE5000',  'NGN 5,000 off orders above NGN 50,000', 'fixed',    5000, 50000, null,  500,  now() + interval '6 months', false);
