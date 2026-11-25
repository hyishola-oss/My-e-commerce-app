# E-commerce Platform

React + Express + Supabase + Paystack (NGN), deployed on Railway.
This README is a quick start; the full version (API docs, deployment) comes at the end of the build.

## Folder layout

```
ecommerce-platform/
  backend/      Express API  (src/ holds all the code)
  supabase/     SQL migrations (run in order) and seed.sql
  frontend/     React app (added in a later phase)
  .env.example  all variables in one place (backend + frontend sections)
```

## Run the backend locally

Requires Node 20 or newer (`node -v`).

1. Create a Supabase project, open SQL Editor, and run these files IN ORDER:
   `supabase/migrations/20261124000001_schema.sql`, `...02_functions_triggers.sql`,
   `...03_rls_policies.sql`, `...04_storage.sql`, then `supabase/seed.sql`.
2. In Supabase: Project Settings > API, copy the Project URL, anon key and service_role key.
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

Never commit `.env` files. They are listed in `.gitignore`.
