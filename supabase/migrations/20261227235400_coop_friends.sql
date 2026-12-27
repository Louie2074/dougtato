create table public.coop_friend_requests (
  sender_id uuid not null references public.player_profiles (user_id) on delete cascade,
  recipient_id uuid not null references public.player_profiles (user_id) on delete cascade,
  accepted boolean not null default false,
  primary key (sender_id, recipient_id),
  check (sender_id <> recipient_id)
);

create unique index coop_friend_requests_pair on public.coop_friend_requests
  (least(sender_id, recipient_id), greatest(sender_id, recipient_id));
create index coop_friend_requests_recipient on public.coop_friend_requests (recipient_id);

alter table public.coop_friend_requests enable row level security;
revoke all on public.coop_friend_requests from public, anon, authenticated;
grant select, update (accepted), delete on public.coop_friend_requests to authenticated;

create policy "Approved players can read their own friend requests"
  on public.coop_friend_requests for select to authenticated
  using ((select auth.uid()) in (sender_id, recipient_id) and exists (select 1 from public.approved_players));

create policy "Recipients can accept a pending request"
  on public.coop_friend_requests for update to authenticated
  using (recipient_id = (select auth.uid()) and not accepted and exists (select 1 from public.approved_players))
  with check (recipient_id = (select auth.uid()) and accepted and exists (select 1 from public.approved_players));

create policy "Recipients can decline a pending request"
  on public.coop_friend_requests for delete to authenticated
  using (recipient_id = (select auth.uid()) and not accepted and exists (select 1 from public.approved_players));

create schema if not exists coop_private;
revoke all on schema coop_private from public, anon, authenticated;
grant usage on schema coop_private to authenticated;

-- These functions resolve exact usernames and peers without making profiles publicly readable.
create function coop_private.request_coop_friend(handle text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with added as (
    insert into public.coop_friend_requests (sender_id, recipient_id)
    select sender.user_id, peer.user_id
    from public.player_profiles sender
    join public.player_profiles peer on lower(peer.username) = lower(btrim(handle))
    where sender.user_id = (select auth.uid()) and sender.user_id <> peer.user_id
      and exists (select 1 from public.approved_players where email = lower((select auth.jwt() ->> 'email')))
    on conflict do nothing
    returning 1
  )
  select exists (select 1 from added)
$$;

create function coop_private.list_coop_friends()
returns table (user_id uuid, username text, status text)
language sql stable
security definer
set search_path = ''
as $$
  select peer.user_id, peer.username,
    case when request.accepted then 'friend'
         when request.recipient_id = (select auth.uid()) then 'incoming'
         else 'outgoing' end
  from public.coop_friend_requests request
  join public.player_profiles peer on peer.user_id =
    case when request.sender_id = (select auth.uid()) then request.recipient_id else request.sender_id end
  where (select auth.uid()) in (request.sender_id, request.recipient_id)
    and exists (select 1 from public.approved_players where email = lower((select auth.jwt() ->> 'email')))
  order by lower(peer.username)
$$;

create function public.request_coop_friend(handle text)
returns boolean language sql security invoker set search_path = ''
as $$ select coop_private.request_coop_friend(handle) $$;

create function public.list_coop_friends()
returns table (user_id uuid, username text, status text)
language sql stable security invoker set search_path = ''
as $$ select * from coop_private.list_coop_friends() $$;

revoke all on function public.request_coop_friend(text), public.list_coop_friends(),
  coop_private.request_coop_friend(text), coop_private.list_coop_friends()
  from public, anon, authenticated;
grant execute on function public.request_coop_friend(text), public.list_coop_friends(),
  coop_private.request_coop_friend(text), coop_private.list_coop_friends() to authenticated;
