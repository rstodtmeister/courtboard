-- Isolated migrated test database only. The fixtures and JWT subjects are synthetic.
begin;
set local plpgsql.check_asserts = on;
insert into auth.users(id) values
 ('a3000000-0000-0000-0000-000000000001'),
 ('a3000000-0000-0000-0000-000000000002'),
 ('a3000000-0000-0000-0000-000000000003');
insert into auth.sessions(id,user_id,created_at,updated_at)
values ('b3000000-0000-0000-0000-000000000001','a3000000-0000-0000-0000-000000000001',now(),now());
insert into public.admin_users(user_id,role,password_setup_required) values
 ('a3000000-0000-0000-0000-000000000001','superadmin',false),
 ('a3000000-0000-0000-0000-000000000002','admin',false),
 ('a3000000-0000-0000-0000-000000000003','admin',false);

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a3000000-0000-0000-0000-000000000001","session_id":"b3000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
do $$ begin
  assert public.claim_admin_session() = 'superadmin';
  assert (select count(*)=3 from public.admin_users where user_id::text like 'a3000000-0000-0000-0000-00000000000_');
  insert into public.tournaments(id,name,hvv_edit_url,courts) values
    ('c3000000-0000-0000-0000-000000000001','P3 T','https://example.invalid/edit',array['1']),
    ('c3000000-0000-0000-0000-000000000002','P3 Other','',array['1']);
  insert into public.tournament_admins(tournament_id,user_id) values
    ('c3000000-0000-0000-0000-000000000001','a3000000-0000-0000-0000-000000000002'),
    ('c3000000-0000-0000-0000-000000000002','a3000000-0000-0000-0000-000000000003');
end $$;

select set_config('request.jwt.claims','{"sub":"a3000000-0000-0000-0000-000000000002","role":"authenticated"}',true);
insert into public.games(id,tournament_id,number,team_a,team_b,court)
values ('d3000000-0000-0000-0000-000000000001','c3000000-0000-0000-0000-000000000001','1','Alpha','Beta','1');
insert into public.score_entry_links(tournament_id,game_id,token_hash,expires_at)
select tournament_id,id,'p3-expired',now()-interval '1 minute' from public.games
where id='d3000000-0000-0000-0000-000000000001';

-- Existing mismatched link, created outside the authenticated API policies.
reset role;
insert into public.score_entry_links(tournament_id,game_id,token_hash)
values ('c3000000-0000-0000-0000-000000000002','d3000000-0000-0000-0000-000000000001','p3-legacy');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a3000000-0000-0000-0000-000000000003","role":"authenticated"}',true);
do $$
declare t uuid:='c3000000-0000-0000-0000-000000000001';
        own uuid:='c3000000-0000-0000-0000-000000000002';
        g uuid:='d3000000-0000-0000-0000-000000000001';
        archived uuid:=gen_random_uuid(); previous jsonb;
        defects text[]:=array[]::text[];
begin
  assert public.can_access_tournament(own) and not public.can_access_tournament(t);
  update public.tournaments set courts=array['1','2'] where id=own;
  assert found;
  insert into public.games(id,tournament_id,number,court)
    values('d3000000-0000-0000-0000-000000000002',own,'1','2');
  insert into public.score_court_locks(tournament_id,court,active_game_id)
    values(own,'2','d3000000-0000-0000-0000-000000000002');
  update public.score_court_locks set active_game_id=null where tournament_id=own and court='2';
  assert found;
  insert into public.score_entry_links(tournament_id,court,token_hash)
    values(own,'2','p3-court');
  begin
    update public.score_entry_links set game_id=g where token_hash='p3-court';
    defects:=array_append(defects,'foreign game on link update');
  exception when insufficient_privilege or foreign_key_violation then null; end;
  begin
    update public.score_court_locks set active_game_id=g where tournament_id=own and court='2';
    defects:=array_append(defects,'foreign game on lock update');
  exception when insufficient_privilege or foreign_key_violation then null; end;
  assert not exists(select from public.tournaments where id=t);
  assert not exists(select from public.score_entry_links where game_id=g and tournament_id=t);
  update public.tournaments set name='P3 unauthorized' where id=t;
  assert not found;
  update public.games set team_a='Other' where id=g;
  assert not found;
  delete from public.games where id=g;
  assert not found;
  begin
    insert into public.tournament_admins(tournament_id,user_id) values(t,auth.uid());
    raise exception 'unexpected self-assignment';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.score_entry_links(tournament_id,game_id,token_hash) values(own,g,'p3-wrong');
    defects:=array_append(defects,'foreign game in link');
  exception when insufficient_privilege or foreign_key_violation then null; end;
  begin
    insert into public.score_court_locks(tournament_id,court,active_game_id) values(own,'1',g);
    defects:=array_append(defects,'foreign game in lock');
  exception when insufficient_privilege or foreign_key_violation then null; end;
  begin
    update public.public_tournaments set name='P3 unauthorized' where id=t;
    if found then defects:=array_append(defects,'foreign tournament updated through view'); end if;
  exception when insufficient_privilege then null; end;
  assert exists(select from public.admin_users where user_id=auth.uid() and role='admin');
  if exists(select from public.admin_users where user_id<>auth.uid()) then
    defects:=array_append(defects,'foreign admin metadata');
  end if;
  if has_table_privilege('authenticated','public.games','truncate') then
    defects:=array_append(defects,'truncate grant on games');
  end if;
  begin
    update public.score_entry_links set expires_at=now() where token_hash='p3-legacy';
    assert found;
    begin
      update public.score_entry_links set expires_at=null where token_hash='p3-legacy';
      defects:=array_append(defects,'legacy link reactivated');
    exception when insufficient_privilege then null; end;
  exception when insufficient_privilege then defects:=array_append(defects,'legacy link cannot be disabled'); end;
  update public.score_entry_links set game_id='d3000000-0000-0000-0000-000000000002'
    where token_hash='p3-court';
  assert found;
  perform set_config('request.jwt.claims','{"sub":"a3000000-0000-0000-0000-000000000001","session_id":"b3000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
  assert public.is_superadmin();
  insert into public.games(id,tournament_id,number) values(archived,t,'3');
  begin
    update public.games set tournament_id=own where id=archived;
    if found then defects:=array_append(defects,'game moved to other tournament'); end if;
  exception when check_violation or foreign_key_violation then null; end;
  delete from public.games where id=archived;
  select to_jsonb(p) into strict previous from public.game_protocols p where game_id=archived;
  begin
    insert into public.games(id,tournament_id,number) values(archived,own,'3');
    defects:=array_append(defects,'foreign archive overwritten');
  exception when foreign_key_violation or check_violation then null; end;
  assert cardinality(defects)=0, defects::text;
  assert (select to_jsonb(p)=previous from public.game_protocols p where game_id=archived);
  insert into public.games(id,tournament_id,number) values(archived,t,'3');
  insert into public.games(tournament_id,number) values(own,'3');
end $$;

reset role;
do $$
declare api text;
begin
  foreach api in array array['anon','authenticated'] loop
    assert not has_table_privilege(api,'public.public_tournaments','insert,update,delete');
    assert not has_table_privilege(api,'public.public_games','insert,update,delete');
    assert not has_table_privilege(api,'public.games','truncate');
    assert not has_function_privilege(api,'public.submit_score_operation(text,uuid,text,uuid,bigint,jsonb,jsonb)','execute');
    assert not has_function_privilege(api,'public.submit_score_atomic(text,uuid,text,jsonb,boolean)','execute');
  end loop;
end $$;
set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);
do $$ begin
  assert exists(select from public.public_tournaments where name='P3 T' and hvv_edit_url='');
  assert exists(select from public.public_games where id='d3000000-0000-0000-0000-000000000001' and team_a='Alpha');
  begin
    perform 1 from public.score_entry_links where token_hash='p3-expired';
    assert not found;
  exception when insufficient_privilege then null; end;
end $$;

reset role;
set local role service_role;
do $$
declare g uuid:='d3000000-0000-0000-0000-000000000001';
        snapshot jsonb;
begin
  select to_jsonb(row_data) into strict snapshot from public.games row_data where id=g;
  begin
    perform public.submit_score_operation('p3-expired',g,'fixture',gen_random_uuid(),0,'{}','{}');
    raise exception 'expired operation accepted';
  exception when raise_exception then if sqlerrm<>'score_token_expired' then raise; end if; end;
  begin
    perform public.submit_score_atomic('p3-expired',g,'fixture','{}',true);
    raise exception 'expired heartbeat accepted';
  exception when raise_exception then if sqlerrm<>'score_token_expired' then raise; end if; end;
  begin
    perform public.submit_score_atomic('p3-expired',g,'fixture','{}',false);
    raise exception 'expired legacy write accepted';
  exception when raise_exception then if sqlerrm<>'score_token_expired' then raise; end if; end;
  assert (select to_jsonb(row_data)=snapshot from public.games row_data where id=g);
  assert not exists(select from public.score_operation_receipts where game_id=g);
  assert not exists(select from public.score_court_locks where active_game_id=g);
  assert not exists(select from public.score_entry_links where game_id=g and used_at is not null);
end $$;

reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a3000000-0000-0000-0000-000000000002","role":"authenticated"}',true);
do $$ begin
  assert exists(select from public.games g join public.tournaments t on t.id=g.tournament_id
    where g.id='d3000000-0000-0000-0000-000000000001' and t.name='P3 T' and g.number='1'
      and g.team_a='Alpha' and g.team_b='Beta' and g.court='1' and g.court=any(t.courts));
end $$;
rollback;
