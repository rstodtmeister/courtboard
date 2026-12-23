-- P4. Synthetic fixture, two games on one court. No network or wall-clock sleeps.
begin;
set local plpgsql.check_asserts = on;
set local role service_role;
do $$
declare
  t uuid := gen_random_uuid();
  g uuid := gen_random_uuid();
  other uuid := gen_random_uuid();
  stale uuid := gen_random_uuid();
  op uuid := gen_random_uuid();
  token text := gen_random_uuid()::text;
  initial_other jsonb;
  before_retry jsonb;
  before_conflict jsonb;
  loaded jsonb;
  ack jsonb;
  replay jsonb;
  events bigint;
  zero jsonb := '{"referee":"Ref","gameRating":"Normal","set1TeamA":"0","set1TeamB":"0","completed":false}';
  one jsonb := zero || '{"set1TeamA":"1"}';
  empty_delta jsonb := '{"drop":0,"keep":0,"append":[]}';
  alpha jsonb := '{"drop":0,"keep":0,"append":[{"set":1,"team":"A","scoreA":1,"scoreB":0}]}';
  beta jsonb := '{"drop":0,"keep":1,"append":[{"set":1,"team":"B","scoreA":1,"scoreB":1}]}';
begin
  insert into public.tournaments(id,name,hvv_edit_url,courts) values(t,'P3 T','',array['1']);
  -- A past timestamp exposes accidental no-op UPDATEs even inside one transaction.
  insert into public.games(id,tournament_id,number,court,team_a,team_b,updated_at) values
    (g,t,'1','1','Alpha','Beta',now()),
    (other,t,'2','1','Gamma','Delta',now()-interval '1 day');
  insert into public.games(id,tournament_id,number,court,score_locked_by_device,score_locked_at)
    values(stale,t,'3','1','previous',now()-interval '31 minutes');
  assert not has_function_privilege('anon','public.acquire_score_game_lock(uuid,uuid,text,interval)','execute');
  assert not has_function_privilege('authenticated','public.acquire_score_game_lock(uuid,uuid,text,interval)','execute');
  insert into public.score_entry_links(tournament_id,game_id,token_hash) values(t,g,token);
  select to_jsonb(x) into strict initial_other from public.games x where id=other;

  -- A2. Start, add one point, undo, verify score and history.
  loaded := public.acquire_score_game_lock(g,t,'first');
  assert (select score_locked_by_device is null and score_locked_at is null from public.games where id=stale);
  assert loaded->>'court'='1' and loaded->>'team_a'='Alpha' and loaded->>'team_b'='Beta';
  assert (select to_jsonb(x)=initial_other from public.games x where id=other), 'Opening game 1 modified game 2';
  ack := public.submit_score_operation(token,g,'first',gen_random_uuid(),0,zero,empty_delta);
  assert ack->>'revision'='1';
  ack := public.submit_score_operation(token,g,'first',gen_random_uuid(),1,one,alpha);
  assert ack->>'revision'='2';
  assert (select set1_team_a='1' and set1_team_b='0' and point_history::jsonb=alpha->'append' from public.games where id=g);
  ack := public.submit_score_operation(token,g,'first',gen_random_uuid(),2,zero,empty_delta);
  assert ack->>'revision'='3';
  assert (select set1_team_a='0' and set1_team_b='0' and point_history::jsonb='[]' and referee='Ref' from public.games where id=g);

  -- A3. The first receipt is lost in transport. Retrying must not append a second event.
  ack := public.submit_score_operation(token,g,'first',op,3,one,alpha);
  assert ack->>'revision'='4' and ack->>'replayed'='false';
  select to_jsonb(x) into strict before_retry from public.games x where id=g;
  select count(*) into events from public.game_protocol_events where game_id=g;
  replay := public.submit_score_operation(token,g,'first',op,3,one,alpha);
  assert replay=ack || '{"replayed":true}'::jsonb;
  assert (select to_jsonb(x)=before_retry and point_history::jsonb=alpha->'append' from public.games x where id=g);
  assert (select count(*)=events from public.game_protocol_events where game_id=g);

  -- A4. Second device can only take over after lock expiry.
  begin
    perform public.acquire_score_game_lock(g,t,'second');
    raise exception 'Active device lock bypassed';
  exception when raise_exception then if sqlerrm<>'score_lock_conflict' then raise; end if; end;
  update public.score_court_locks set locked_at=now()-interval '31 minutes' where tournament_id=t;
  update public.games set score_locked_at=now()-interval '31 minutes' where id=g;
  loaded := public.acquire_score_game_lock(g,t,'second');
  assert loaded->>'score_revision'='4' and (loaded->>'point_history')::jsonb=alpha->'append';
  ack := public.submit_score_operation(token,g,'second',gen_random_uuid(),4,one || '{"set1TeamB":"1"}',beta);
  assert ack->>'revision'='5';
  select to_jsonb(x) into strict before_conflict from public.games x where id=g;
  select count(*) into events from public.game_protocol_events where game_id=g;
  begin
    perform public.submit_score_operation(token,g,'first',gen_random_uuid(),4,zero,empty_delta);
    raise exception 'Stale score accepted';
  exception when raise_exception then if sqlerrm<>'score_revision_conflict' then raise; end if; end;
  begin
    perform public.acquire_score_game_lock(g,t,'first');
    raise exception 'First device reacquired occupied court';
  exception when raise_exception then if sqlerrm<>'score_lock_conflict' then raise; end if; end;
  replay := public.submit_score_operation(token,g,'first',op,3,one,alpha);
  assert replay->>'revision'='4' and replay->>'replayed'='true';
  assert (select to_jsonb(x)=before_conflict and score_revision=5 and set1_team_a='1' and set1_team_b='1'
    and point_history::jsonb=(alpha->'append') || (beta->'append') from public.games x where id=g);
  assert (select active_game_id=g and active_device_id='second' from public.score_court_locks where tournament_id=t and court='1');
  assert (select count(*)=5 from public.score_operation_receipts where game_id=g);
  assert (select count(*)=events from public.game_protocol_events where game_id=g);
  assert (select to_jsonb(x)=initial_other from public.games x where id=other), 'Handover modified game 2';
  assert not exists(select from public.score_operation_receipts where game_id=other);
end $$;
rollback;
