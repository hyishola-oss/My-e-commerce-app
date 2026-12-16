# E-commerce Platform

React + Express + Supabase + Paystack (NGN), deployed on Railway.
This README is a quick start; the full version (API docs, deployment) comes at the end of the build.

## Folder layout

```
ecommerce-platform/
  backend/      Express API  (src/ holds all the code)
  supabase/     SQL migrations (run in order) and seed.sql
  frontend/     React storefront (Vite + Tailwind)
  .env.example  all variables in one place (backend + frontend sections)
```

## Run the backend locally

Requires Node 20 or newer (`node -v`).

1. Create a Supabase project, open SQL Editor, and run these files IN ORDER:
   `supabase/migrations/20261124000001_schema.sql`, `...02_functions_triggers.sql`,
   `...03_rls_policies.sql`, `...04_storage.sql`, `...05_api_grants.sql`, `...06_coupon_rules.sql`, `...07_review_fixes.sql`, then `supabase/seed.sql`.
2. In Supabase: Project Settings > API, copy the Project URL, anon key and service_role key.
   The URL is just `https://xxxx.supabase.co` (no `/rest/v1/` on the end).
3. In Git Bash:
   ```
   cd backend
   cp .env.example .env      # then edit .env with your real values
   npm install
   npm run dev
   ```
4. Open http://localhost:4000/health/ready (should say `{"status":"ready"}`)
   and http://localhost:4000/api/products (should list 12 products).

## Make yourself an admin

Create a user in Supabase (Authentication > Users > Add user), then run in SQL Editor:

```sql
update public.profiles set role = 'admin' where email = 'your-email@example.com';
```

## Run the frontend locally

Keep the backend running in one Git Bash window, then in a second one:

```
cd frontend
cp .env.example .env      # VITE_API_URL should be http://localhost:4000/api
npm install
npm run dev               # opens at http://localhost:5173
```

`npm test` runs the quick unit tests. To rebrand the shop (name, phone, address), edit `frontend/src/config/site.js`.

## Testing payments (Paystack test mode)

1. Create a free Paystack account and make sure the dashboard is in **Test mode**.
2. Settings > API Keys & Webhooks: copy the **Test Secret Key** and **Test Public Key**.
3. Put them in `backend/.env` as `PAYSTACK_SECRET_KEY` and `PAYSTACK_PUBLIC_KEY`, then restart the backend.
4. Add something to your cart, log in, and check out. On Paystack's page use a test card (Paystack lists current test cards in its docs under "Test payments").
5. Paystack sends you back to `/checkout/verify`, where the server confirms the payment with Paystack before the order is marked as paid.

The webhook (`POST /api/payments/webhook`) only matters once the backend is online. You add its public address in the Paystack dashboard at deployment time.

## Setting up email (order updates, welcome emails, contact form)

The shop works without this: if email is not configured, emails are simply skipped, and the in-app notification bell still works.

1. Create a free account at resend.com and create an **API key**.
2. In `backend/.env` set:
   - `RESEND_API_KEY` to your key
   - `EMAIL_FROM` to a sender such as `ShopHub <orders@yourdomain.com>`. While testing you can use `onboarding@resend.dev`, but Resend then only delivers to your own email address. To email customers you must verify your own domain in Resend.
   - `CONTACT_EMAIL` to the inbox that should receive messages from the Contact page
   - `SHOP_NAME` to the name shown inside emails
3. Optional: set `WELCOME_COUPON_CODE=WELCOME10` to email that discount code to every new newsletter subscriber (the coupon must exist in the `coupons` table; `WELCOME10` is created by `seed.sql`).
4. Restart the backend.

Emails sent: welcome, order received, payment received, order confirmed / shipped / out for delivery / delivered, order cancelled, refund notice, newsletter welcome (with unsubscribe link), and contact-form messages to you.

Supabase sends its own verification and password-reset emails. On the free plan its built-in sender allows only a few per hour, so before going live configure custom SMTP in Supabase (Authentication > Emails > SMTP Settings), for example with Resend's SMTP details.

Never commit `.env` files. They are listed in `.gitignore`.
