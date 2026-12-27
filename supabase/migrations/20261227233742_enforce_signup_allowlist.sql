grant usage on schema public to supabase_auth_admin;
grant select on public.approved_players to supabase_auth_admin;

create policy "Supabase Auth can check signup approval"
  on public.approved_players for select to supabase_auth_admin
  using (true);

create function public.check_signup_allowlist(event jsonb)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select case
    when exists (
      select 1 from public.approved_players
      where email = lower(btrim(event #>> '{user,email}'))
    ) then '{}'::jsonb
    else '{"error":{"http_code":403,"message":"This email is not approved to play."}}'::jsonb
  end
$$;

revoke all on function public.check_signup_allowlist(jsonb) from public, anon, authenticated;
grant execute on function public.check_signup_allowlist(jsonb) to supabase_auth_admin;
