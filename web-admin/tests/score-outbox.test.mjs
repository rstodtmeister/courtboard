import assert from 'node:assert/strict';
import test from 'node:test';
import { historyDelta } from '../src/scorePatch.ts';
import { createScoreOutbox, ScoreTransportError } from '../src/scoreOutbox.ts';

const flush = () => new Promise(resolve => setImmediate(resolve));
const draft = (n, completed=false) => ({referee:'C',set1_team_a:String(n),set1_team_b:'0',completed,point_history:JSON.stringify(Array.from({length:n},(_,i)=>({set:1,team:'A',scoreA:i+1,scoreB:0})))});
function setup(shared) {
 const map=shared??new Map(); let counter=0;
 const state={online:true,calls:[],failStorage:false};
 const storage={get length(){return map.size},key:i=>[...map.keys()][i],getItem:k=>map.get(k)??null,setItem:(k,v)=>{if(state.failStorage)throw Error('quota');map.set(k,v)}};
 const box=createScoreOutbox({storage,uuid:()=>`op-${++counter}`,online:()=>state.online,send:(record,command)=>new Promise((resolve,reject)=>state.calls.push({command,resolve:(overrides={})=>resolve({ok:true,operationId:command.operationId,revision:command.baseRevision+1,completed:command.completed,...overrides}),reject}))});
 box.start(); const game={id:'g',score_revision:0};box.initialize('token',game,{games:[game]},'device',draft(0));
 return {box,state,map};
}
test('rapid local points and undo serialize; completion waits for server',async()=>{
 const {box,state}=setup();
 try {
 await box.enqueue('g',draft(1));await box.enqueue('g',draft(2));await box.enqueue('g',draft(1));
 let done=false;const final=box.enqueue('g',draft(1,true)).then(()=>done=true);
 assert.equal(box.status('g').pending,4);assert.equal(state.calls.length,1);assert.equal(done,false);
 for(let i=0;i<4;i++){assert.equal(state.calls[i].command.baseRevision,i);state.calls[i].resolve();await flush();}
 await final;assert.equal(box.status('g').pending,0);assert.equal(done,true);
 }finally{box.stop()}
});
test('lost response retries exact command and never overtakes the head',async()=>{
 const {box,state}=setup();try{
 await box.enqueue('g',draft(1));await box.enqueue('g',draft(2));
 state.calls[0].reject(Error('lost acknowledgement'));await flush();assert.equal(state.calls.length,1);
 box.retry();assert.deepEqual(state.calls[1].command,state.calls[0].command);
 state.calls[1].resolve();await flush();assert.equal(state.calls[2].command.baseRevision,1);state.calls[2].resolve();await flush();assert.equal(box.status('g').pending,0);
 }finally{box.stop()}
});
test('reload retains frozen operation and ignores late response from previous owner',async()=>{
 const first=setup();await first.box.enqueue('g',draft(1));first.box.stop();
 const second=setup(first.map);try{second.box.retry();assert.deepEqual(second.state.calls[0].command,first.state.calls[0].command);
 first.state.calls[0].resolve();await flush();assert.equal(second.box.status('g').pending,1);
 second.state.calls[0].resolve();await flush();assert.equal(second.box.status('g').pending,0);
 }finally{second.box.stop()}
});
test('offline writes survive and revision conflict preserves journal',async()=>{
 const {box,state}=setup();try{state.online=false;await box.enqueue('g',draft(1));await box.enqueue('g',draft(2));assert.equal(state.calls.length,0);
 state.online=true;box.retry();state.calls[0].reject(new ScoreTransportError('revision conflict',true));await flush();
 assert.equal(box.status('g').pending,2);assert.match(box.status('g').blocked,/conflict/);box.retry();assert.equal(state.calls.length,1);
 assert.equal(JSON.parse(box.export('g')).token,undefined);
 }finally{box.stop()}
});
test('storage failure blocks further input and exposes unsaved draft for backup',async()=>{
 const {box,state}=setup();try{state.failStorage=true;await assert.rejects(box.enqueue('g',draft(1)));assert.ok(box.status('g').blocked);
 assert.equal(JSON.parse(box.export('g')).unsavedDraft.set1_team_a,'1');assert.equal(state.calls.length,0);
 state.failStorage=false;await box.resumeStorage('g');assert.equal(state.calls.length,1);state.calls[0].resolve();await flush();assert.equal(box.status('g').blocked,'');assert.equal(box.latest('g').set1_team_a,'1');
 }finally{box.stop()}
});
test('rolling 120-entry history sends one entry; undo sends none',()=>{
 const entries=Array.from({length:120},(_,i)=>({set:3,team:'A',scoreA:i,scoreB:0}));const next=[...entries.slice(1),{set:3,team:'B',scoreA:119,scoreB:1}];
 assert.deepEqual(historyDelta(JSON.stringify(entries),JSON.stringify(next)),{drop:1,keep:119,append:next.slice(-1)});
 assert.deepEqual(historyDelta(JSON.stringify(next),JSON.stringify(next.slice(0,-1))),{drop:0,keep:119,append:[]});
 assert.ok(JSON.stringify(historyDelta(JSON.stringify(entries),JSON.stringify(next))).length<150);
});
test('a blocked court does not hold back three other courts',async()=>{
 const {box,state}=setup();try{
 for(let i=1;i<=3;i++){const game={id:'g'+i,score_revision:0};box.initialize('t'+i,game,{games:[game]},'d',draft(0))}
 await Promise.all(['g','g1','g2','g3'].map(id=>box.enqueue(id,draft(1))));
 assert.equal(state.calls.length,4);state.calls[0].reject(new ScoreTransportError('court conflict',true));
 state.calls.slice(1).forEach(call=>call.resolve());await flush();
 assert.equal(box.status('g').pending,1);for(const id of ['g1','g2','g3'])assert.equal(box.status(id).pending,0);
 }finally{box.stop()}
});

test('reopening an acknowledged session is a no-op, but a side change is persisted',async()=>{
 const {box,state}=setup();try{
 await box.enqueue('g',draft(0));assert.equal(state.calls.length,0);
 await box.enqueue('g',{...draft(0),score_entry_state:'{"leftTeam":"B"}'});
 assert.equal(state.calls.length,1);assert.equal(state.calls[0].command.scoreEntryState,'{"leftTeam":"B"}');
 state.calls[0].resolve();await flush();
 await box.enqueue('g',{...draft(0),score_entry_state:'{"leftTeam":"B"}',printed:false});
 assert.equal(state.calls.length,1);
 }finally{box.stop()}
});

test('offline match timestamps and captured video survive reload and queued delivery',async()=>{
 const first=setup();first.state.online=false;
 const timing={match_started_at:'2026-01-01T09:00:00Z',match_ended_at:'2026-01-01T09:30:00Z',match_video_id:'abcdefghijk'};
 await first.box.enqueue('g',{...draft(1),...timing});first.box.stop();
 const second=setup(first.map);
 try {
  second.box.retry();
  await flush();
  assert.equal(second.state.calls[0].command.matchStartedAt,timing.match_started_at);
  assert.equal(second.state.calls[0].command.matchEndedAt,timing.match_ended_at);
  assert.equal(second.state.calls[0].command.matchVideoId,timing.match_video_id);
  second.state.calls[0].resolve();await flush();
 } finally{second.box.stop();}
});

test('server-authoritative recovery replaces pending inputs and resumes on server revision', async()=>{
 const {box,state,map}=setup();
 try {
  await box.enqueue('g',draft(1));
  state.calls[0].reject(new ScoreTransportError('revision conflict',true)); await flush();
  const game={id:'g',score_revision:8};
  box.adoptServer('g',game,{games:[game]},draft(3));
  assert.equal([...map.keys()].some(key=>key.startsWith('courtboard.conflict-backup.')),false);
  assert.deepEqual(box.latest('g'),draft(3));
  assert.equal(box.status('g').blocked,''); assert.equal(box.status('g').pending,0);
  await box.enqueue('g',draft(4));
  assert.equal(state.calls[1].command.baseRevision,8);
  assert.deepEqual(state.calls[1].command.historyDelta,{drop:0,keep:3,append:[{set:1,team:'A',scoreA:4,scoreB:0}]});
  state.calls[1].resolve(); await flush();
 }finally{box.stop()}
});
test('failed server snapshot write leaves blocked journal intact',async()=>{
 const {box,state}=setup();
 try {
  await box.enqueue('g',draft(1));state.calls[0].reject(new ScoreTransportError('revision conflict',true));await flush();
  const original=box.read('g'); state.failStorage=true;
  assert.throws(()=>box.adoptServer('g',{id:'g',score_revision:8},{games:[]},draft(3)));
  assert.deepEqual(box.read('g'),original);
 }finally{box.stop()}
});
test('recovery cannot replace an active write or a different game',async()=>{
 const {box,state}=setup();
 try {
  await box.enqueue('g',draft(1));
  assert.throws(()=>box.adoptServer('g',{id:'g',score_revision:8},{games:[]},draft(3)));
  state.calls[0].reject(new ScoreTransportError('revision conflict',true)); await flush();
  assert.throws(()=>box.adoptServer('g',{id:'other',score_revision:8},{games:[]},draft(3)));
 }finally{box.stop()}
});

test('automatic recovery recognizes typed and older persisted revision conflicts only',async()=>{
 for (const [message,code,expected] of [
  ['Server changed','revision_conflict',true],
  ['Das Spiel wurde zwischenzeitlich geändert. Lokale Eingaben bleiben erhalten; bitte mit der Turnierleitung abgleichen.',undefined,true],
  ['Court is locked','lock_conflict',false],
 ]) {
  const {box,state}=setup();
  try {
   await box.enqueue('g',draft(1));
   state.calls[0].reject(new ScoreTransportError(message,true,code)); await flush();
   assert.equal(box.status('g').revisionConflict,expected);
   assert.equal(box.read('g').blockedCode,code);
  } finally {box.stop()}
 }
});

test('retry clears a transient receipt storage failure without losing later points', async () => {
  const { box, state } = setup();
  try {
    await box.enqueue('g', draft(1));
    await box.enqueue('g', draft(2));
    state.failStorage = true;
    state.calls[0].resolve();
    await flush();
    assert.equal(box.status('g').storageFailure, true);
    assert.equal(box.status('g').pending, 2);
    state.failStorage = false;
    box.retry();
    assert.deepEqual(state.calls[1].command, state.calls[0].command);
    const updates = [];
    const unsubscribe = box.subscribe(() => updates.push(box.status('g')));
    state.calls[1].resolve();
    await flush();
    assert.equal(updates.at(-1).pending, 1);
    assert.equal(state.calls[2].command.baseRevision, 1);
    state.calls[2].resolve();
    await flush();
    unsubscribe();
    const final = updates.at(-1);
    assert.equal(final.pending, 0);
    assert.equal(final.saving, false);
    assert.equal(final.offline, false);
    assert.equal(final.storageFailure, false);
    await box.enqueue('g', draft(3));
    assert.equal(state.calls[3].command.baseRevision, 2);
  } finally { box.stop(); }
});

test('receipt of an older point does not clear a newer unsaved draft', async () => {
  const { box, state } = setup();
  try {
    await box.enqueue('g', draft(1));
    state.failStorage = true;
    await assert.rejects(box.enqueue('g', draft(2)));
    state.failStorage = false;
    state.calls[0].resolve();
    await flush();
    assert.equal(box.status('g').storageFailure, true);
    assert.deepEqual(JSON.parse(box.export('g')).unsavedDraft, draft(2));
    await box.resumeStorage('g');
    assert.equal(state.calls[1].command.baseRevision, 1);
    assert.equal(state.calls[1].command.set1TeamA, '2');
  } finally { box.stop(); }
});

test('automatic retry keeps the original operation and notifies only active listeners', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { box, state } = setup();
  try {
    let events = 0;
    const unsubscribe = box.subscribe(() => events++);
    await box.enqueue('g', draft(1));
    state.calls[0].reject(Error('response lost'));
    await flush();
    assert.ok(events > 0);
    unsubscribe();
    const previous = events;
    t.mock.timers.tick(1000);
    assert.deepEqual(state.calls[1].command, state.calls[0].command);
    state.calls[1].resolve();
    await flush();
    assert.equal(box.status('g').pending, 0);
    assert.equal(events, previous);
  } finally { box.stop(); }
});

test('wrong receipt keeps the journal and rejects both waiting completions', async () => {
  const { box, state } = setup();
  try {
    const first = box.enqueue('g', draft(1, true));
    const repeated = box.enqueue('g', draft(1, true));
    await assert.rejects(box.enqueue('g', draft(2)), /Spielabschluss/);
    assert.equal(state.calls.length, 1);
    state.calls[0].resolve({ operationId: 'other' });
    await Promise.all([first, repeated].map(p => assert.rejects(p, /Serverbestätigung/)));
    assert.equal(box.status('g').pending, 1);
    await assert.rejects(box.enqueue('g', draft(1)), /Serverbestätigung/);
  } finally { box.stop(); }
});

test('offline reload prioritizes pending work for the same court link only', async () => {
  const { box, state, map } = setup();
  state.online = false;
  await box.enqueue('g', draft(1));
  box.stop();
  const next = setup(map).box;
  try {
    const other = { id: 'other', score_revision: 0 };
    next.initialize('token', other, { games: [other] }, 'device', draft(0));
    assert.equal(next.cached('token').game.id, 'g');
    assert.equal(next.cached('unknown'), null);
    assert.deepEqual(next.latest('g'), draft(1));
    assert.throws(() => next.initialize('token', {id:'unversioned'}, {}, 'device', draft(0)), /Server/);
    await assert.rejects(next.enqueue('unknown', draft(1)), /geladen/);
  } finally { next.stop(); }
  await assert.rejects(next.enqueue('g', draft(1)), /nicht aktiv/);
});

test('full offline queue retains every pending operation and the overflow draft', async () => {
  const { box, state, map } = setup();
  try {
    state.online = false;
    const key = [...map.keys()][0];
    const record = box.read('g');
    record.pending = Array.from({ length: 250 }, (_, i) => ({ id: 'old-' + i, draft: draft(i % 2) }));
    map.set(key, JSON.stringify(record));
    await assert.rejects(box.enqueue('g', draft(2)), /Warteschlange voll/);
    await box.resumeStorage('g');
    assert.deepEqual(box.read('g').pending, record.pending);
    assert.deepEqual(JSON.parse(box.export('g')).unsavedDraft, draft(2));
    assert.equal(state.calls.length, 0);
  } finally { box.stop(); }
});

test('a command that cannot be frozen stays local until storage recovers', async () => {
  const { box, state } = setup();
  try {
    state.online = false;
    await box.enqueue('g', draft(1));
    state.online = true;
    state.failStorage = true;
    box.retry();
    assert.equal(box.status('g').storageFailure, true);
    assert.equal(state.calls.length, 0);
    state.failStorage = false;
    await box.resumeStorage('g');
    assert.equal(state.calls.length, 1);
    state.calls[0].resolve();
    await flush();
    assert.equal(box.status('g').pending, 0);
    assert.equal(box.status('g').storageFailure, false);
  } finally { box.stop(); }
});

test('a stale server snapshot cannot erase a newer blocked journal', async () => {
  const { box, state } = setup();
  try {
    await box.enqueue('g', draft(1));
    state.calls[0].resolve();
    await flush();
    await box.enqueue('g', draft(2));
    state.calls[1].reject(new ScoreTransportError('revision conflict', true, 'revision_conflict'));
    await flush();
    const before = box.read('g');
    assert.equal(before.revision, 1);
    assert.equal(before.pending.length, 1);
    const stale = { id: 'g', score_revision: 0 };
    assert.throws(() => box.adoptServer('g', stale, { games: [stale] }, draft(0)), /Serverstand/);
    assert.deepEqual(box.read('g'), before);
  } finally { box.stop(); }
});
