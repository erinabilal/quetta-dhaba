-- Let every signed-in staff member read the public roster.
-- employee RLS still limits the base table to a manager or the caller's own row.
-- This view runs as its owner and returns only name, role, shift, and active flag.

drop view if exists public.staff_directory;

create view public.staff_directory
with (security_invoker = false)
as
  select employee_id, name, role, shift, is_active
    from public.employee;

revoke all on table public.staff_directory from anon, authenticated, public;
grant select on table public.staff_directory to authenticated;
