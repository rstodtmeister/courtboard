-- A5/A6. Isolated migrated database, synthetic identities, no external deliveries.
begin;
set local plpgsql.check_asserts = on;
do $$
declare
  admin_id uuid := gen_random_uuid();
  t uuid := gen_random_uuid();
  g uuid := gen_random_uuid();
  following uuid := gen_random_uuid();
  untouched uuid := gen_random_uuid();
  stale uuid := gen_random_uuid();
  op uuid := gen_random_uuid();
  token text := gen_random_uuid()::text;
  expired text := gen_random_uuid()::text;
  device text := gen_random_uuid()::text;
  -- submit-score computes result and winner side before invoking the RPC.
  final_score jsonb := '{"completed":true,"gameRating":"Normal","result":"2:0","winnerTeam":"1",
    "set1TeamA":"21","set1TeamB":"17","set2TeamA":"21","set2TeamB":"19","referee":"Ref"}';
  delta jsonb := '{"drop":0,"keep":0,"append":[]}';
  before_game jsonb;
  before_other jsonb;
  ack jsonb;
  admin_result jsonb;
  spectator_result jsonb;
  events bigint;
begin
  insert into auth.users(id) values(admin_id);
  insert into public.admin_users(user_id,role,password_setup_required) values(admin_id,'admin',false);
  insert into public.tournaments(id,name,hvv_edit_url,courts) values(t,'P5 T','',array['1']);
  insert into public.tournament_admins(tournament_id,user_id) values(t,admin_id);
  insert into public.games(id,tournament_id,number,court,team_a,team_b,updated_at) values
    (g,t,'1','1','Alpha','Beta',now()),
    (following,t,'2','1','Gamma','Delta',now()),
    (untouched,t,'3','1','Eta','Theta',now()-interval '1 day');
  insert into public.score_entry_links(tournament_id,game_id,token_hash,expires_at)
    values(t,g,token,null),(t,g,expired,now());

  set local role service_role;
  select to_jsonb(x) into strict before_game from public.games x where id=g;
  select to_jsonb(x) into strict before_other from public.games x where id=untouched;
  begin
    perform public.submit_score_operation(expired,g,device,op,0,final_score,delta);
    raise exception 'Expired link accepted at expiry boundary';
  exception when raise_exception then if sqlerrm <> 'score_token_expired' then raise; end if; end;
  assert (select to_jsonb(x)=before_game from public.games x where id=g);
  assert not exists(select from public.score_operation_receipts where game_id=g);
  assert not exists(select from public.score_entry_links where token_hash=expired and used_at is not null);

  perform public.acquire_score_game_lock(g,t,device);
  -- Exercise completion cleanup separately from lock acquisition.
  insert into public.games(id,tournament_id,number,court,score_blocked_device,score_blocked_until)
    values(stale,t,'4','1','previous',now()-interval '1 minute');
  ack := public.submit_score_operation(token,g,device,op,0,final_score,delta);
  assert ack @> '{"ok":true,"completed":true,"revision":1,"replayed":false,"hvvStatus":"not_configured"}';
  select count(*) into events from public.game_protocol_events where game_id=g;
  assert public.submit_score_operation(token,g,device,op,0,final_score,delta)=ack || '{"replayed":true}'::jsonb;
  assert (select count(*)=1 from public.score_operation_receipts where game_id=g);
  assert (select active_game_id is null and active_device_id is null and blocked_device_id=device
          from public.score_court_locks where tournament_id=t and court='1');
  assert (select score_blocked_device is null and score_blocked_until is null from public.games where id=stale);
  assert (select score_blocked_device=device and score_blocked_until>now() from public.games where id=following);

  set local role authenticated;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',admin_id,'role','authenticated')::text,true);
  assert public.can_access_tournament(t);
  select to_jsonb(x) into strict admin_result from public.games x where id=g;
  assert admin_result @> '{"court":"1","completed":true,"team_a":"Alpha","team_b":"Beta",
    "result":"2:0","winner_team":"Alpha","set1_team_a":"21","set1_team_b":"17",
    "set2_team_a":"21","set2_team_b":"19","set3_team_a":"","set3_team_b":"",
    "score_revision":1,"score_entry_state":null,"score_locked_by_device":null}';
  assert exists(select from public.game_protocols where game_id=g and has_result_entry);
  assert (select count(*)=events and count(*)>0 from public.game_protocol_events where game_id=g);
  assert exists(select from public.game_protocol_events where game_id=g and source='referee' and score_link_id is not null);

  set local role anon;
  perform set_config('request.jwt.claims','{"role":"anon"}',true);
  select to_jsonb(x) into strict spectator_result from public.public_games x where id=g and tournament_id=t;
  assert not exists (
    select from unnest(array['court','team_a','team_b','referee','game_rating','result','winner_team','completed',
      'set1_team_a','set1_team_b','set2_team_a','set2_team_b','set3_team_a','set3_team_b']) k
    where spectator_result->k is distinct from admin_result->k
  );
  assert not spectator_result ?| array['edit_url','score_entry_state','score_blocked_device','score_link_id','token_hash'];
  assert not exists(select from public.public_games x where tournament_id=t and to_jsonb(x)::text like '%'||device||'%');
  assert not has_table_privilege('anon','public.game_protocols','select');
  assert not has_table_privilege('anon','public.game_protocol_events','select');
  assert not has_table_privilege('anon','public.score_operation_receipts','select');
  begin
    update public.games set set1_team_a='99' where id=g;
    assert not found;
  exception when insufficient_privilege then null; end;
  assert not has_table_privilege('anon','public.public_games','insert,update,delete');
  begin
    update public.public_games set set1_team_a='99' where id=g;
    raise exception 'Anonymous view update permitted';
  exception when insufficient_privilege or object_not_in_prerequisite_state then null; end;
  begin
    perform public.submit_score_operation(token,g,device,op,0,final_score,delta);
    raise exception 'Anonymous RPC permitted';
  exception when insufficient_privilege then null; end;

  set local role service_role;
  assert (select to_jsonb(x)=admin_result from public.games x where id=g);
  assert (select to_jsonb(x)=before_other from public.games x where id=untouched),
    'Completion modified an unrelated game on the same court';
end $$;
rollback;
