// One synthetic tournament across A1-A6. Auth claims and HTTP are test adapters.
// Actual writes, lock contention, receipts and role-filtered reads use PostgreSQL.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as pause } from "node:timers/promises";
import pg from "pg";

export async function flow(db, config, tournament, game) {
  const admin = randomUUID(),
    session = randomUUID();
  const t = tournament.id,
    g = game.id,
    token = randomUUID(),
    expired = randomUUID();
  const query = (sql, args) => db.query(sql, args);
  async function identify(user) {
    await query("set role authenticated");
    await query("select set_config('request.jwt.claims',$1,false)", [
      JSON.stringify({ sub: user, session_id: session, role: "authenticated" }),
    ]);
  }
  async function read(role) {
    if (role === "admin") await identify(admin);
    else
      await query(
        'set role anon; set request.jwt.claims = \'{"role":"anon"}\'',
      );
    const table = role === "admin" ? "games" : "public_games";
    const { rows } = await query(
      "select to_jsonb(x) as value from public." + table + " x where id=$1",
      [g],
    );
    assert.equal(rows.length, 1);
    return rows[0].value;
  }
  await query("insert into auth.users(id) values($1)", [admin]);
  await query("insert into auth.sessions values($1,$2,now(),now())", [
    session,
    admin,
  ]);
  await query(
    "insert into public.admin_users(user_id,role,password_setup_required) values($1,'superadmin',false)",
    [admin],
  );
  await identify(admin);
  await query("select public.claim_admin_session()");
  await query(
    "insert into public.tournaments(id,name,hvv_edit_url,courts) values($1,$2,'',array['1'])",
    [t, tournament.name],
  );
  await query(
    "insert into public.games(id,tournament_id,number,court,team_a,team_b) values($1,$2,'1','1',$3,$4)",
    [g, t, game.team_a, game.team_b],
  );
  await query(
    "insert into public.score_entry_links(tournament_id,game_id,token_hash,expires_at) values($1,$2,$3,null),($1,$2,$4,now())",
    [t, g, token, expired],
  );
  assert.equal((await read("admin")).court, "1");
  await identify(randomUUID());
  assert.equal(
    (await query("update public.games set court='2' where id=$1", [g]))
      .rowCount,
    0,
  );
  await query("reset role; reset request.jwt.claims; set role service_role");
  console.log("A1 tournament created, unrelated account denied");

  const lock = (device) =>
    query("select public.acquire_score_game_lock($1,$2,$3)", [g, t, device]);
  const submit = async (client, args) =>
    (
      await client.query(
        "select public.submit_score_operation($1,$2,$3,$4,$5,$6,$7) as ack",
        args,
      )
    ).rows[0].ack;
  const zero = {
    referee: game.referee,
    gameRating: "Normal",
    set1TeamA: "0",
    set1TeamB: "0",
    completed: false,
  };
  const one = { ...zero, set1TeamA: "1" };
  const empty = { drop: 0, keep: 0, append: [] };
  const point = {
    ...empty,
    append: [{ set: 1, team: "A", scoreA: 1, scoreB: 0 }],
  };
  const command = (device, rev, score, delta) => [
    token,
    g,
    device,
    randomUUID(),
    rev,
    score,
    delta,
  ];
  await lock("first");
  await submit(db, command("first", 0, zero, empty));
  await submit(db, command("first", 1, one, point));
  await submit(db, command("first", 2, zero, empty));
  const state = async () =>
    (
      await query(
        "select to_jsonb(x) as value from public.games x where id=$1",
        [g],
      )
    ).rows[0].value;
  assert.deepEqual(JSON.parse((await state()).point_history), []);
  console.log("A2 point and undo persisted");

  // Hold the original write until the retry is demonstrably waiting on its lock.
  const second = new pg.Client(config);
  const retry = command("first", 3, one, point);
  await second.connect();
  try {
    await second.query("set role service_role");
    await query("begin");
    const original = await submit(db, retry);
    const replay = submit(second, retry);
    replay.catch(() => {}); // observed below after releasing the lock
    let blocked = false;
    for (let i = 0; i < 100 && !blocked; i++) {
      blocked = (
        await query(
          "select pg_backend_pid()=any(pg_blocking_pids($1)) as waiting",
          [second.processID],
        )
      ).rows[0].waiting;
      if (!blocked) await pause(15);
    }
    await query("commit");
    assert.deepEqual(await replay, { ...original, replayed: true });
    assert.ok(blocked, "retry did not contend on the first transaction");
    assert.deepEqual(JSON.parse((await state()).point_history), point.append);
    console.log("A3 concurrent retry waited, one point and one revision");
  } finally {
    await query("rollback");
    await second.end();
  }
  await assert.rejects(lock("second"), /score_lock_conflict/);
  const expireLock = async () => {
    await query(
      "update public.score_court_locks set locked_at=now()-interval '31 minutes' where tournament_id=$1",
      [t],
    );
    await query(
      "update public.games set score_locked_at=now()-interval '31 minutes' where id=$1",
      [g],
    );
  };
  await expireLock();
  await lock("second");
  await submit(
    db,
    command(
      "second",
      4,
      { ...one, set1TeamB: "1" },
      {
        ...empty,
        keep: 1,
        append: [{ set: 1, team: "B", scoreA: 1, scoreB: 1 }],
      },
    ),
  );
  await assert.rejects(
    submit(db, command("first", 4, zero, empty)),
    /score_revision_conflict/,
  );
  assert.equal((await state()).score_revision, 5);
  console.log("A4 handover succeeded, stale write rejected");

  // Advance the same match to a legal second-set boundary without simulating every rally.
  await submit(
    db,
    command(
      "second",
      5,
      {
        ...zero,
        set1TeamA: game.set1_team_a,
        set1TeamB: game.set1_team_b,
        set2TeamA: game.set2_team_a,
        set2TeamB: game.set2_team_b,
        scoreEntryState: game.score_entry_state,
      },
      empty,
    ),
  );
  await expireLock();
  const before = await state();
  await assert.rejects(
    submit(db, [expired, ...command("second", 6, zero, empty).slice(1)]),
    /score_token_expired/,
  );
  assert.deepEqual(await state(), before);
  console.log("A6 expired token denied, game unchanged");
  Object.assign(game, before);
  return {
    read,
    async save(body, score) {
      const ack = await submit(db, [
        token,
        g,
        body.deviceId,
        body.operationId,
        body.baseRevision,
        score,
        body.historyDelta,
      ]);
      Object.assign(game, await state());
      assert.equal(game.score_revision, ack.revision);
      return ack;
    },
  };
}
