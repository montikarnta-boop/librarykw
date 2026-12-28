# Deployment status — 28 December 2026

## Confirmed completed
- Supabase project `zuzmfxpqkykdwchrxtea` is active in Singapore.
- Four migrations are recorded in Supabase.
- Ten public tables exist and all ten have Row Level Security enabled.
- Twenty-five RLS policies exist.
- The kiosk RPC is executable by `anon` only; authenticated staff cannot call it directly.
- Staff can update only the check-in voiding fields; they cannot rewrite check-in timestamps.
- Database triggers prevent hard deletion of student/check-in records and mutation/deletion of audit records.
- Student check-in duplicate protection uses a database unique index and student-row lock.

## Not completed / not verified
- No GitHub repository is currently accessible from the connected GitHub account. Repository listing returned empty; the previously referenced `library-kw` URL was not accessible.
- Therefore a Render static site cannot yet be connected to a source repository or deployed.
- No real staff Auth accounts or student roster have been provisioned.
- No end-to-end browser test against a deployed URL has been run.
- Excel import, PDF reporting, configurable-hours UI, academic-term management UI, backup/restore workflow, and rate limiting are not in this first frontend package.
- Supabase's security advisor warns that the public kiosk RPC is a SECURITY DEFINER function executable by `anon`. This is intentional for a no-login kiosk, but it means public check-in must be protected with rate limiting or kiosk/network controls before broad public exposure.

## Cost
- The Supabase project creation quote was $0/month at the time it was created.
- No Render service or paid resource has been created.
- Free tiers have usage limits and may pause or require an upgrade when exceeded. Do not upgrade or add paid resources without explicit approval.
