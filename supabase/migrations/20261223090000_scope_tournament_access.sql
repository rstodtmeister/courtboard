-- View owners can bypass RLS on the source tables. Legacy API grants to the
-- named roles survived the earlier REVOKE FROM PUBLIC on these views.
revoke all on public.public_tournaments, public.public_games from public, anon, authenticated;
grant select on public.public_tournaments, public.public_games to anon, authenticated;

-- These operations are not covered by row policies and are not needed by clients.
revoke truncate, references, trigger on
  public.tournaments, public.games, public.admin_users, public.tournament_admins,
  public.score_entry_links, public.score_court_locks
from public, anon, authenticated;

-- Preserve the session gate for self lookup, including replaced superadmins.
alter policy "admins can read admin users" on public.admin_users
  using (public.is_superadmin() or (public.is_admin() and user_id = auth.uid()));

-- Each original FK independently validates one id. Require client writes to
-- reference a visible game in the same tournament as well. Keep court-only
-- links and released locks valid. No legacy rows are rewritten or removed.
create policy "link game belongs to tournament" on public.score_entry_links
  as restrictive for insert to authenticated
  with check (game_id is null or exists (
    select 1 from public.games g
    where g.id = score_entry_links.game_id
      and g.tournament_id = score_entry_links.tournament_id
  ));

create policy "locked game belongs to tournament" on public.score_court_locks
  as restrictive for all to authenticated
  using (true)
  with check (active_game_id is null or exists (
    select 1 from public.games g
    where g.id = score_court_locks.active_game_id
      and g.tournament_id = score_court_locks.tournament_id
  ));

-- UPDATE needs both row versions to permit expiry-only revocation of a
-- mismatched legacy row without permitting its reactivation or a new mismatch.
create function public.check_score_link_update() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if old.expires_at <= now() and (new.expires_at is null or new.expires_at > now()) then
    raise insufficient_privilege using message = 'score_link_already_expired';
  end if;
  if new.expires_at <= now() and
     (to_jsonb(new) - 'expires_at') = (to_jsonb(old) - 'expires_at') then
    return new;
  end if;
  if new.game_id is not null and not exists (
    select 1 from public.games g where g.id = new.game_id and g.tournament_id = new.tournament_id
  ) then
    raise insufficient_privilege using message = 'score_link_game_not_allowed';
  end if;
  return new;
end;
$$;
revoke all on function public.check_score_link_update() from public, anon, authenticated, service_role;
create trigger check_score_link_update before update on public.score_entry_links
for each row execute function public.check_score_link_update();

-- A game identity cannot migrate across tournaments. Court, teams, number
-- and all other mutable metadata remain editable in the original tournament.
create function public.check_game_identity() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.id is distinct from old.id or new.tournament_id is distinct from old.tournament_id then
    raise check_violation using message = 'game_identity_immutable';
  end if;
  return new;
end;
$$;
revoke all on function public.check_game_identity() from public, anon, authenticated, service_role;
create trigger check_game_identity before update of id, tournament_id on public.games
for each row execute function public.check_game_identity();

-- A deleted game's private archive survives. The protocol trigger always
-- inserts an event before modifying the summary. Enforce ownership even for
-- concurrent re-inserts; defer checking historical records to a separate audit.
alter table public.game_protocols
  add constraint protocol_game_owner unique (game_id, tournament_id);
alter table public.game_protocol_events
  add constraint protocol_event_owner foreign key (game_id, tournament_id)
  references public.game_protocols(game_id, tournament_id) on delete cascade not valid;
