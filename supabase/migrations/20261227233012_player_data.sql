create table public.approved_players (
  email text primary key check (email = lower(btrim(email)) and length(email) between 3 and 254)
);

alter table public.approved_players enable row level security;
revoke all on public.approved_players from anon, authenticated;
grant select on public.approved_players to authenticated;

create policy "Players can see their own approval"
  on public.approved_players for select to authenticated
  using (email = lower((select auth.jwt() ->> 'email')));

create table public.player_data (
  user_id uuid not null references auth.users (id) on delete cascade,
  key text not null check (key in (
    'dougtato.controls', 'dougtato.music', 'dougtato.sfx', 'dougtato.shake',
    'dougtato.numbers', 'dougtato.reducedEffects', 'dougtato.hero',
    'dougtato.bests.v1', 'dougtato.collection.v1', 'dougtato.checkpoint.v1'
  )),
  value text check (
    (value is null and key = 'dougtato.checkpoint.v1') or
    (value is not null and octet_length(value) <= case key
      when 'dougtato.collection.v1' then 1000000
      when 'dougtato.checkpoint.v1' then 1000000
      when 'dougtato.bests.v1' then 512
      else 160
    end)
  ),
  primary key (user_id, key)
);

alter table public.player_data enable row level security;
revoke all on public.player_data from anon, authenticated;
grant select, insert, update on public.player_data to authenticated;

create policy "Approved players can read and save their own data"
  on public.player_data for all to authenticated
  using (
    user_id = (select auth.uid())
    and exists (select 1 from public.approved_players)
  )
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.approved_players)
  );

create table public.player_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  username text not null check (username ~ '^[A-Za-z0-9_]{3,16}$')
);

create unique index player_profiles_username_unique on public.player_profiles (lower(username));
alter table public.player_profiles enable row level security;
revoke all on public.player_profiles from anon, authenticated;
grant select, insert on public.player_profiles to authenticated;

create policy "Approved players can see and choose their own username"
  on public.player_profiles for all to authenticated
  using (
    user_id = (select auth.uid())
    and exists (select 1 from public.approved_players)
  )
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.approved_players)
  );
