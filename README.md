# Library Check-in

A Thai-first responsive school library check-in application built with React, Vite, TypeScript and Supabase.

## Current connected backend
- Supabase project: `zuzmfxpqkykdwchrxtea`
- Project URL: `https://zuzmfxpqkykdwchrxtea.supabase.co`
- Database migrations already applied to that project:
  1. `initial_library_checkin_schema`
  2. `tighten_library_checkin_permissions_and_indexes`
  3. `restrict_checkin_rpc_to_public_kiosk`
- Use a **publishable** key in the browser. Never use `service_role` or secret keys in frontend code.

## Local run
1. Copy `.env.example` to `.env`.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. Run `npm install`.
4. Run `npm run dev`.

## Build
- `npm run build`
- Render Static Site: build command `npm ci && npm run build`, publish directory `dist`.
- Add SPA rewrite `/*` -> `/index.html`.

## Initial administrator
Create the first user in Supabase Authentication (Dashboard > Authentication > Users), then create the corresponding profile using the SQL editor:

```sql
insert into public.profiles(user_id, full_name, role, is_active)
values ('AUTH_USER_UUID', 'ผู้ดูแลระบบ', 'ADMIN', true);
```

Create teacher accounts in Supabase Auth and insert `profiles` with role `TEACHER`.
Do not put credentials in source code or commit them.

## Notes and current scope
- Student kiosk calls the database RPC `check_in_student` using student ID.
- The RPC is granted to `anon` only; authenticated users do not receive direct RPC execute permission.
- Staff dashboard reads data under RLS. Teacher access is read-only; admin can add/deactivate students, edit settings and void check-ins.
- Database defaults library opening hours to weekdays 08:00–16:30, closed weekends.
- The application currently shows recent 500 check-in records; CSV export is provided.
- This package is an initial frontend implementation, not a deployed or production-accepted website. See `DEPLOYMENT_STATUS.md` for verified backend status and remaining blockers. Before public school-wide use, add rate limiting / kiosk network restrictions for the public check-in RPC, configure Auth users, test on real school devices, and complete backup/restore and import/export workflows.
