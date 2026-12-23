// Built cloud-mode preview only; intercepts every Supabase request with synthetic data.
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH}:{})});
const waitForSaved = page => page.waitForFunction(() => {
 const key = Object.keys(localStorage).find(key => key.startsWith('courtboard.outbox.v2.'));
 const record = key && JSON.parse(localStorage.getItem(key));
 return record && !record.pending.length && !record.blocked;
});
const context = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const game={id:'11111111-1111-4111-8111-111111111111',tournament_id:'22222222-2222-4222-8222-222222222222',number:'1',court:'1',team_a:'Alpha / Alice',team_b:'Beta / Bob',referee:'',game_rating:'Normal',set1_team_a:'0',set1_team_b:'0',set2_team_a:'',set2_team_b:'',set3_team_a:'',set3_team_b:'',point_history:'[]',completed:false,score_revision:0};
const entry={games:[game],allTeams:['Ref / Ref2'],link:{id:'link',game_id:game.id,court:null,expires_at:null,used_at:null}};
const otherGame={...game,id:'33333333-3333-4333-8333-333333333333',number:'2',court:'2'};
const untouched=structuredClone(otherGame);
const games=new Map([[game.id,game],[otherGame.id,otherGame]]);
const commands=[],attempts=[],receipts=new Map();
let dropNextAck=false;
await context.route('https://example.supabase.co/**',async route=>{
 const request=route.request(); const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
 if(request.method()==='OPTIONS')return route.fulfill({status:200,headers});
 if(request.method()==='GET'){
  assert.equal(new URL(request.url()).searchParams.get('token'),'browser-test');
  return route.fulfill({json:entry,headers});
 }
 const body=request.postDataJSON();
 if(body.action)return route.fulfill({json:body.action==='sync-status'?{status:'not_configured'}:{ok:true},headers});
 const target=games.get(body.gameId);
 assert.equal(target,game,'game 2 must never receive a write');
 assert.equal(body.token,'browser-test');
 assert.ok(body.operationId);
 attempts.push(body);
 if(receipts.has(body.operationId))return route.fulfill({json:receipts.get(body.operationId),headers});
 assert.equal(body.baseRevision,target.score_revision);
 commands.push(body);
 const delta=body.historyDelta,history=JSON.parse(target.point_history||'[]');
 target.point_history=JSON.stringify([...history.slice(delta.drop,delta.drop+delta.keep),...delta.append]);
 for(let set=1;set<=3;set++)for(const team of ['A','B'])target[`set${set}_team_${team.toLowerCase()}`]=body[`set${set}Team${team}`];
 target.score_entry_state=body.scoreEntryState;target.referee=body.referee;target.completed=body.completed;target.score_revision=body.baseRevision+1;
 const ack={ok:true,operationId:body.operationId,revision:target.score_revision,completed:body.completed};
 receipts.set(body.operationId,ack);
 if(dropNextAck){dropNextAck=false;return route.abort('failed')}
 return route.fulfill({json:ack,headers});
});
try{
 const page=await context.newPage();const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto((process.env.SCORE_PREVIEW_URL||'http://127.0.0.1:4173/')+'?token=browser-test');
 await page.getByText('Wer pfeift?').waitFor();
 await page.evaluate(()=>navigator.serviceWorker.ready);
 const cacheFiles=await page.evaluate(async()=>{const cache=await caches.open((await caches.keys()).find(key=>key.startsWith('courtboard-score-')));return(await cache.keys()).map(r=>r.url)});
 assert.ok(cacheFiles.some(url=>url.includes('ScoreEntryApp')));assert.ok(!cacheFiles.some(url=>url.includes('pdfExport')||url.includes('AdminDashboard')));
 // Enter through the QR target and use the real setup flow, including referee selection.
 const info=page.getByRole('region',{name:'Spielinformationen'});
 await info.waitFor();
 assert.deepEqual((await info.locator('strong').allTextContents()).slice(0,2),['1','1']);
 assert.match(await info.innerText(),/Alpha/);
 assert.match(await info.innerText(),/Beta/);
 await page.getByLabel('Schiedsgericht').selectOption('Ref / Ref2');
 for(const name of ['Weiter','Alpha','Beta','Alpha / Alice','Alpha','Beta']){
  await page.getByRole('button',{name,exact:true}).tap();
 }
 await page.getByRole('button',{name:/alle 7 Punkte/}).tap();
 const alpha=page.locator('.team-point-button').first();
 await alpha.waitFor();
 await waitForSaved(page);
 assert.equal(game.referee,'Ref / Ref2');
 assert.deepEqual(await page.locator('.live-score').allTextContents(),['0','0']);
 assert.ok(await page.evaluate(()=>innerWidth<innerHeight && document.documentElement.scrollWidth<=innerWidth),'portrait layout fits');
 await alpha.tap();
 await page.waitForFunction(()=>document.querySelector('.live-score')?.textContent==='1');
 await waitForSaved(page);
 assert.deepEqual(JSON.parse(game.point_history),[{set:1,team:'A',scoreA:1,scoreB:0}]);
 await page.getByRole('button',{name:'Letzte Punkteingabe rückgängig'}).tap();
 await page.waitForFunction(()=>document.querySelector('.live-score')?.textContent==='0');
 await waitForSaved(page);
 assert.deepEqual(await page.locator('.live-score').allTextContents(),['0','0']);
 assert.deepEqual([game.set1_team_a,game.set1_team_b],['0','0']);
 assert.deepEqual(JSON.parse(game.point_history),[]);
 assert.deepEqual(otherGame,untouched);
 assert.equal(await page.getByText('Speicherstatus',{exact:true}).count(),0);
 assert.equal(await page.locator('.score-sync-notice').count(),0);
 const pending=page.locator('.score-pending-notice').filter({hasText:/lokal gespeichert/i});
 const checkPending=async()=>{
  await pending.waitFor({state:'visible',timeout:5000});
  const box=await pending.boundingBox();
  assert.ok(box && box.x>=0 && box.y>=0 && box.x+box.width<=390 && box.y+box.height<=844,
   'pending notice must fit the portrait viewport: '+JSON.stringify(box));
 };
 assert.equal(await pending.count(),0);
 const initialCommands=commands.length;const initialRevision=game.score_revision;
 const second=await context.newPage();await second.goto(page.url());await second.getByText(/bereits in einem anderen Tab/).waitFor();await second.close();
 await context.setOffline(true);
 await page.locator('.team-point-button').first().click();await page.locator('.team-point-button').first().click();
 await page.waitForFunction(()=>document.querySelector('.live-score')?.textContent==='1');
 assert.equal(await page.locator('.live-score').first().textContent(),'1','immediate duplicate tap must not add a point');
 await page.waitForTimeout(400);await page.locator('.team-point-button').first().click();
 await page.waitForFunction(()=>document.querySelector('.live-score')?.textContent==='2');
 await page.getByRole('button',{name:'Letzte Punkteingabe rückgängig'}).click();
 await page.waitForFunction(id=>JSON.parse(localStorage.getItem('courtboard.outbox.v2.'+id))?.pending.length===3,game.id);
 assert.equal(await page.locator('.score-sync-notice').count(),0);
 const before=await page.evaluate(id=>JSON.parse(localStorage.getItem('courtboard.outbox.v2.'+id)),game.id);
 assert.equal(before.pending.at(-1).draft.set1_team_a,'1');
 await checkPending();
 await page.reload({waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:'Letzte Eingabe fortsetzen'}).click();
 assert.equal(await page.locator('.live-score').first().textContent(),'1');
 await checkPending();
 // Lose only the response after the mock server has committed the first point.
 assert.equal(game.score_revision,initialRevision);
 assert.deepEqual(JSON.parse(game.point_history),[]);
 const priorAttempts=attempts.length;
 dropNextAck=true;
 await context.setOffline(false);
 await waitForSaved(page);
 await pending.waitFor({state:'hidden',timeout:5000});
 const sent=attempts.slice(priorAttempts);
 assert.equal(sent.length,4);
 assert.equal(sent[0].operationId,before.pending[0].id);
 assert.deepEqual(sent[0],sent[1],'retry must preserve the complete operation');
 assert.equal(game.score_revision,initialRevision+3);
 assert.deepEqual(JSON.parse(game.point_history),[{set:1,team:'A',scoreA:1,scoreB:0}]);
 const scores=commands.slice(initialCommands).map(command=>command.set1TeamA);assert.deepEqual(scores,['1','2','1']);
 assert.deepEqual(commands.slice(initialCommands).map(command=>command.baseRevision),[initialRevision,initialRevision+1,initialRevision+2]);
 // A final result stays pending through offline reload until its server receipt arrives.
 await page.evaluate(()=>localStorage.removeItem('courtboard.score-entry.browser-test'));
 await page.reload();
 await page.getByLabel('Schiedsgericht').selectOption('__no_referee__');
 await page.getByRole('button',{name:'Ergebnis eintragen',exact:true}).click();
 await waitForSaved(page);
 const inputs=page.locator('.manual-result-table input');
 await inputs.nth(0).fill('21');await inputs.nth(1).fill('19');await inputs.nth(2).fill('21');await inputs.nth(3).fill('19');
 await context.setOffline(true);
 await page.getByRole('button',{name:'Ergebnis speichern',exact:true}).click();
 await page.waitForFunction(id=>JSON.parse(localStorage.getItem('courtboard.outbox.v2.'+id))?.pending.length===1,game.id);
 await page.reload({waitUntil:'domcontentloaded'});
 // The outbox survives reload and can be read before React mounts the form.
 await page.locator('.score-form[inert]').waitFor({state:'attached'});
 await page.waitForFunction(id=>JSON.parse(localStorage.getItem('courtboard.outbox.v2.'+id))?.pending.length===1,game.id);
 assert.equal(await page.locator('.score-form[inert]').count(),1);
 assert.equal(await page.getByRole('heading',{name:'Spiel abgeschlossen'}).count(),0);
 await context.setOffline(false);
 await waitForSaved(page);
 await page.getByRole('heading',{name:'Spiel abgeschlossen'}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Nächstes Spiel laden',exact:true}).count(),0);
 assert.equal(commands.at(-1).completed,true);
 assert.equal(errors.length,0,errors.join('\n'));
 console.log(JSON.stringify({passed:true,checks:['portrait referee choice and point undo','pending indicator before and after reload','one effect after lost response','exclusive scoring tab','offline point/point/undo','offline shell reload','restored visible score','ordered reconnect with revisions','no admin/PDF precache','offline final result confirmed only after reconnect'],commands:commands.length}));
}finally{await browser.close()}
