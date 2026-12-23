-- Preserve the existing lock protocol and RPC grants (CREATE OR REPLACE).
create or replace function public.acquire_score_game_lock(
  p_game_id uuid,
  p_tournament_id uuid,
  p_device_id text,
  p_stale_after interval default interval '30 minutes'
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  locked_game public.games%rowtype;
  court_lock public.score_court_locks%rowtype;
  court_key text;
begin
  if p_game_id is null or p_tournament_id is null then
    raise exception 'score_game_not_found';
  end if;
  if nullif(btrim(p_device_id), '') is null or length(p_device_id) > 160 then
    raise exception 'score_device_required';
  end if;
  if p_stale_after is null or p_stale_after < interval '1 minute' then
    raise exception 'invalid_lock_timeout';
  end if;

  select * into locked_game
  from public.games
  where id = p_game_id and tournament_id = p_tournament_id
  for update;

  if not found then
    raise exception 'score_game_not_found';
  end if;
  if locked_game.completed then
    return to_jsonb(locked_game);
  end if;

  court_key := nullif(btrim(locked_game.court), '');
  if court_key is null then
    if locked_game.score_blocked_device = p_device_id
      and locked_game.score_blocked_until > statement_timestamp() then
      raise exception 'score_device_cooldown';
    end if;
    if locked_game.score_locked_by_device is not null
      and locked_game.score_locked_by_device <> p_device_id
      and locked_game.score_locked_at >= statement_timestamp() - p_stale_after then
      raise exception 'score_lock_conflict';
    end if;
  else
    insert into public.score_court_locks (tournament_id, court)
    values (p_tournament_id, court_key)
    on conflict do nothing;

    select * into court_lock
    from public.score_court_locks
    where tournament_id = p_tournament_id and court = court_key
    for update;

    if court_lock.blocked_device_id = p_device_id
      and court_lock.blocked_until > statement_timestamp() then
      raise exception 'score_device_cooldown';
    end if;
    if court_lock.active_device_id is not null
      and court_lock.locked_at >= statement_timestamp() - p_stale_after
      and (court_lock.active_device_id <> p_device_id or court_lock.active_game_id is distinct from p_game_id) then
      raise exception 'score_lock_conflict';
    end if;

    update public.score_court_locks
    set active_game_id = p_game_id,
        active_device_id = p_device_id,
        locked_at = statement_timestamp(),
        blocked_device_id = null,
        blocked_until = null
    where tournament_id = p_tournament_id and court = court_key;

    update public.games
    set score_locked_by_device = null,
        score_locked_at = null,
        score_blocked_device = null,
        score_blocked_until = null
    where tournament_id = p_tournament_id and btrim(court) = court_key and id <> p_game_id
      -- A no-op UPDATE would change updated_at on every other game on this court.
      and (score_locked_by_device is not null or score_locked_at is not null
        or score_blocked_device is not null or score_blocked_until is not null);
  end if;

  update public.games
  set score_locked_by_device = p_device_id,
      score_locked_at = statement_timestamp(),
      score_blocked_device = null,
      score_blocked_until = null
  where id = p_game_id
  returning * into locked_game;

  return to_jsonb(locked_game);
end;
$$;
