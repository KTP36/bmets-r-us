const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const http=require('node:http'), fs=require('node:fs'), path=require('node:path');
const root=path.resolve(__dirname,'../public');
const server=http.createServer((req,res)=>{
 const target=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!target.startsWith(root+path.sep)||!fs.existsSync(target)||!fs.statSync(target).isFile()){res.writeHead(404);res.end();return;}
 res.setHeader('Content-Type',target.endsWith('.html')?'text/html; charset=utf-8':target.endsWith('.js')?'text/javascript':'application/octet-stream');fs.createReadStream(target).pipe(res);
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 let passed=0,failed=0;
 async function test(name,fn){const context=await browser.newContext({viewport:{width:390,height:844}});const p=await context.newPage();let errors=[];p.on('pageerror',e=>errors.push(e.message));try{await fn(p);assert.deepEqual(errors,[]);passed++;console.log('PASS '+name)}catch(e){failed++;console.error('FAIL '+name,e)}finally{await context.close()}}
 const go=(p,url)=>p.goto(base+url,{waitUntil:'domcontentloaded'});
 await test('lab-cheat-sheet-ranges-and-review',async p=>{
  await go(p,'/normal-lab-values-cheat-sheet.html');const body=await p.locator('body').innerText();
  assert.equal((body.match(/1\.7–2\.2 mg\/dL \(0\.70–0\.91 mmol\/L\)/g)||[]).length,2);
  assert.match(body,/G1 and G2 alone do not establish CKD/);assert.match(body,/at least 3 months/);
  assert.equal(await p.locator('.question-card').count(),10);
  assert.equal(await p.locator('a[href*="medlineplus.gov/ency/article/003487"]').count(),1);
  const troponin=p.locator('.question-card').filter({hasText:'6. A patient reports chest pressure'});
  assert.equal(await troponin.count(),1);
  assert.match(await troponin.locator('strong').innerText(),/assay-specific 99th percentile upper reference limit/);
  assert.match(await troponin.locator('.answer-box').innerText(),/^Answer: B\..*acute myocardial injury.*ischemia/);
  assert.match(await troponin.locator('.why-box').innerText(),/rise or fall.*99th percentile.*infarction requires acute injury plus evidence of acute myocardial ischemia.*alone does not establish infarction/);
  assert.equal(await p.locator('a[href*="high-sensitivity-ctn-and-2021-chest-pain"]').count(),1);
 });
 for(const name of ['appointment-scheduling','billing','reimbursement','front-office'])await test('ma-sources-'+name,async p=>{
  const url='/medical-assistant-'+name+'.html';await go(p,url);
  assert.equal(await p.locator('link[rel=canonical]').getAttribute('href'),'https://medskillbuilder.com'+url);
  assert((await p.locator('meta[name=description]').getAttribute('content')).length>30);
  const sec=p.locator('section[aria-labelledby=sources-scope]');assert.match(await sec.innerText(),/fictional/);assert.equal(await sec.locator('a[href*="cms.gov"]').count(),1);assert.equal(await sec.locator('a[href*="hhs.gov"]').count(),1);
 });
 await test('meter-all-answers',async p=>{
  await go(p,'/multimeter-quiz.html');const fields=p.locator('fieldset.question');assert.equal(await fields.count(),25);
  const keys=['b','a','c','a','a','a','a','b','a','a','a','a','b','a','a','a','a','b','b','b','a','a','a','a','a'];
  for(let i=0;i<keys.length;i++)await fields.nth(i).locator('input[value='+keys[i]+']').check();
  await p.getByRole('button',{name:'Submit Quiz'}).click();assert.match(await p.locator('#scoreText').innerText(),/25 out of 25/);
  assert.equal(await p.locator('p[id^=review-q]:visible').count(),25);
  const feedback=await p.locator('#review-q8').innerText();assert.match(feedback,/continuity threshold at that moment/);assert.match(feedback,/isolated, de-energized harness.*stable probe contact.*intermittent connection/);assert.match(feedback,/does not prove reliable continuity or load capacity/);
 });
 await test('ma-module-eight-assessment',async p=>{
  await go(p,'/medical-assistant-module-8.html');const fields=p.locator('fieldset.question');assert.equal(await fields.count(),15);
  assert.match(await fields.nth(8).innerText(),/discharge instructions/);assert.match(await fields.nth(10).innerText(),/Read back/);
  assert.equal(await fields.nth(8).getAttribute('data-answer'),'b');assert.equal(await fields.nth(10).getAttribute('data-answer'),'a');
 });
 await test('drug-calculation-six-levels',async p=>{
  await go(p,'/drug-calculation-quiz.html');let bank=await p.evaluate(()=>quizQuestions);
  assert.equal(bank.length,31);assert.equal(bank.filter(q=>q.level.startsWith('Level 6:')).length,6);
  assert(bank.slice(25).every(q=>q.level.startsWith('Level 6:')));
  for(const q of bank){await p.getByRole('button',{name:q.answer,exact:true}).click();await p.locator('#nextBtn').click()}
  assert.equal(await p.locator('#finalScore').innerText(),'31/31');
  await p.evaluate(()=>restartQuiz());assert.match(await p.locator('#questionCounter').innerText(),/Question 1 of 31/);
 });
 await test('surgical-assessment-three-and-six',async p=>{
  await go(p,'/surgical-technologist-academy.html');
  await p.evaluate(()=>{localStorage.setItem(KEY,JSON.stringify({modules:{2:{passed:true},5:{passed:true}},capstone:{}}));renderModules()});
  for(const n of [3,6]){
   await p.locator('.open-btn[data-module="'+n+'"]').click();const bank=await p.evaluate(n=>ACADEMY_DATA.modules.find(m=>m.n===n).quiz,n);
   assert.equal(bank.length,15);assert(bank.filter(q=>q.length>=4).length>=6);
   const keys=await p.evaluate(()=>QUESTION_KEYS.q);
   for(let i=0;i<keys.length;i++)await p.locator('input[name=q'+i+'][value="'+keys[i]+'"]').check();
   await p.locator('#submitQuiz').click();assert.match(await p.locator('#quizResult').innerText(),/15\/15/);assert.match(await p.locator('#quizResult').innerText(),/Assessment review/);await p.locator('#closeModule').click();
  }
 });

 for(const width of [1280,390])await test('alaris-two-resume-remediation-restart-'+width,async p=>{
  await p.setViewportSize({width,height:900});
  const url='/alaris/Alaris-Mission-02-Guided.html',draft='medskillbuilder-alaris-mission-02-draft-v1',progress='medskillbuilder-alaris-progress-v1';
  const reload=()=>p.reload({waitUntil:'domcontentloaded'});
  const next=p.locator('#guideNext'),status=p.locator('#guideStatus'),panel=p.locator('#msb-guided-assessment');
  await go(p,url);await p.locator('#msb-lock').waitFor();assert.equal(await next.isVisible(),false);
  await p.evaluate(k=>localStorage.setItem(k,JSON.stringify({1:{complete:true}})),progress);
  await reload();await next.click();await next.click();await reload();assert.match(await status.innerText(),/Station 2 of 7 · 1 completed/);
  await p.locator('#guideBack').click();await reload();assert.match(await status.innerText(),/Station 1 of 7 · 1 completed/);
  for(let i=0;i<7;i++)await next.click();
  const current=()=>p.evaluate(()=>questions.find(q=>q[0]===document.querySelector('#msb-guided-assessment h2').textContent));
  const answer=async ok=>{const q=await current();await p.locator('input[name=guided-answer][value="'+(ok?q[2]:(q[2]+1)%q[1].length)+'"]').check();await p.locator('#guideSubmit').click()};
  const advance=()=>panel.getByRole('button',{name:/^(Continue to next question|View results)$/}).click();
  await answer(false);await reload();assert.match(await status.innerText(),/Assessment · 1 of 11 answered/);
  for(let i=1;i<11;i++){await answer(true);await advance()}
  assert.match(await panel.innerText(),/Overall mastery: 10 \/ 11/);
  await reload();await panel.getByRole('button',{name:'Retake missed questions'}).click();
  await reload();assert.match(await status.innerText(),/Assessment · 0 of 1 answered/);
  await answer(true);await reload();await panel.getByRole('link',{name:'Continue to Mission 3'}).waitFor();
  assert.equal(await p.evaluate(k=>JSON.parse(localStorage.getItem(k))[2].complete,progress),true);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  p.once('dialog',d=>d.accept());await panel.getByRole('button',{name:'Restart mission',exact:true}).click();
  await next.waitFor();assert.match(await status.innerText(),/Start here/);
  assert.equal(await p.evaluate(k=>JSON.parse(localStorage.getItem(k))[2].complete,progress),true);
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),draft),null);
  await p.evaluate(k=>localStorage.setItem(k,'{"stage":3}'),draft);await reload();assert.match(await status.innerText(),/Start here/);
  await next.click();await p.evaluate(k=>localStorage.removeItem(k),progress);await reload();await p.locator('#msb-lock').waitFor();assert.equal(await next.isVisible(),false);
 });
 for(const width of [1280,390])await test('alaris-three-resume-remediation-restart-'+width,async p=>{
  await p.setViewportSize({width,height:900});
  const url='/alaris/Alaris-Mission-03-Guided.html',draft='medskillbuilder-alaris-mission-03-draft-v1',progress='medskillbuilder-alaris-progress-v1';
  const reload=()=>p.reload({waitUntil:'domcontentloaded'});
  const next=p.locator('#guideNext'),status=p.locator('#guideStatus'),panel=p.locator('#msb-guided-assessment');
  await go(p,url);await p.locator('#msb-lock').waitFor();assert.equal(await next.isVisible(),false);
  await p.evaluate(k=>localStorage.setItem(k,JSON.stringify({1:{complete:true}})),progress);await reload();await p.locator('#msb-lock').waitFor();assert.equal(await next.isVisible(),false);
  await p.evaluate(k=>localStorage.setItem(k,JSON.stringify({1:{complete:true},2:{complete:true}})),progress);
  await reload();await next.click();await next.click();await reload();assert.match(await status.innerText(),/Station 2 of 7 · 1 completed/);
  await p.locator('#guideBack').click();await reload();assert.match(await status.innerText(),/Station 1 of 7 · 1 completed/);
  for(let i=0;i<7;i++)await next.click();
  const current=()=>p.evaluate(()=>questions.find(q=>q[0]===document.querySelector('#msb-guided-assessment h2').textContent));
  const answer=async ok=>{const q=await current();await p.locator('input[name=guided-answer][value="'+(ok?q[2]:(q[2]+1)%q[1].length)+'"]').check();await p.locator('#guideSubmit').click()};
  const advance=()=>panel.getByRole('button',{name:/^(Continue to next question|View results)$/}).click();
  await answer(false);await reload();assert.match(await status.innerText(),/Assessment · 1 of 13 answered/);
  for(let i=1;i<13;i++){await answer(true);await advance()}
  assert.match(await panel.innerText(),/Overall mastery: 12 \/ 13/);
  await reload();await panel.getByRole('button',{name:'Retake missed questions'}).click();
  await reload();assert.match(await status.innerText(),/Assessment · 0 of 1 answered/);
  await answer(true);await reload();await panel.getByRole('link',{name:/Continue to Mission 4/}).waitFor();
  assert.equal(await p.evaluate(k=>JSON.parse(localStorage.getItem(k))[3].complete,progress),true);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  p.once('dialog',d=>d.accept());await panel.getByRole('button',{name:'Restart mission',exact:true}).click();
  await next.waitFor();assert.match(await status.innerText(),/Start here/);
  assert.equal(await p.evaluate(k=>JSON.parse(localStorage.getItem(k))[3].complete,progress),true);
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),draft),null);
  await p.evaluate(k=>localStorage.setItem(k,'{"stage":3}'),draft);await reload();assert.match(await status.innerText(),/Start here/);
  await next.click();await p.evaluate(k=>localStorage.removeItem(k),progress);await reload();await p.locator('#msb-lock').waitFor();assert.equal(await next.isVisible(),false);
 });

 await test('vital-signs-pulse-oximetry-limitations',async p=>{
  await go(p,'/vital-signs-practice-quiz.html');
  const bank=await p.evaluate(()=>questions);
  const q=bank[14];assert.match(q.question,/cold hand.*unstable SpO₂/);assert.equal(q.answer,3);
  assert.match(q.options[q.answer],/Assess the patient.*signal quality.*sensor placement.*escalate/);
  assert.match(q.explanation,/motion, poor perfusion, sensor fit and skin pigmentation/i);
  assert.match(q.explanation,/falsely high or low/);assert.match(q.explanation,/FDA Pulse Oximeter Basics/);
  await p.locator('#startBtn').click();
  for(let i=0;i<14;i++){await p.locator('.option-btn').nth(bank[i].answer).click();await p.locator('#nextBtn').click()}
  await p.locator('.option-btn').nth(q.answer).click();
  assert.match(await p.locator('#feedbackWrap').innerText(),/Correct!.*falsely high or low/s);
  for(let i=15;i<bank.length;i++){await p.locator('#nextBtn').click();await p.locator('.option-btn').nth(bank[i].answer).click()}
  await p.locator('#nextBtn').click();assert.equal(await p.locator('#scoreBig').innerText(),bank.length+' / '+bank.length);
 });

 await test('alaris-four-model-reference-and-resume',async p=>{
  const url='/alaris/Alaris-Mission-04-Guided.html';await go(p,url);await p.locator('#msb-lock').waitFor();assert.equal(await p.locator('#guideNext').isVisible(),false);
  await p.evaluate(()=>localStorage.setItem('medskillbuilder-alaris-progress-v1',JSON.stringify({1:{complete:true},2:{complete:true},3:{complete:true}})));
  await p.reload({waitUntil:'domcontentloaded'});const ref=p.locator('details').filter({hasText:'Technical reference and safety notes'});
  assert.match(await ref.textContent(),/Model 8110 Syringe Module/);assert.doesNotMatch(await ref.textContent(),/2022 table|PCA adds/);assert.equal(await ref.getByText('BD Technical Support',{exact:true}).count(),1);
  await p.locator('#guideNext').click();await p.locator('#guideNext').click();assert.match(await p.locator('#guideStatus').innerText(),/Station 2 of 8/);
  await p.reload({waitUntil:'domcontentloaded'});assert.match(await p.locator('#guideStatus').innerText(),/Station 2 of 8 · 1 completed/);
  for(let i=1;i<7;i++)await p.locator('#guideNext').click();
  assert.equal(await p.locator('#guideNext').isDisabled(),true);
  for(const cb of await p.locator('#checks input').all())await cb.check();
  await p.reload({waitUntil:'domcontentloaded'});assert.equal(await p.locator('#checks input:checked').count(),4);await p.locator('#guideNext').click();
  const occlusion=await p.evaluate(()=>Q.find(q=>q[0].includes('occlusion complaint without a visible obstruction')));
  assert.equal(occlusion[2],1);
  assert.match(occlusion[1][occlusion[2]],/compatible set and alarm conditions.*measure downstream pressure/);
  assert.match(occlusion[3],/disc seating.*applicable alarm settings.*Compare measured pressure.*before concluding a sensor fault/);
  assert.match(occlusion[3],/Do not bypass alarms/);
  const current=()=>p.evaluate(()=>Q.find(q=>q[0]===document.querySelector('#msb-guided-assessment h2').textContent));
  let q=await current();await p.locator('input[name=guided-answer][value="'+q[2]+'"]').check();await p.locator('#guideSubmit').click();
  await p.reload({waitUntil:'domcontentloaded'});assert.match(await p.locator('#guideStatus').innerText(),/1 of 12 answered/);
  for(let i=1;i<12;i++){q=await current();await p.locator('input[name=guided-answer][value="'+(i===1?(q[2]+1)%4:q[2])+'"]').check();await p.locator('#guideSubmit').click();await p.getByRole('button',{name:i===11?'View results':'Continue to next question',exact:true}).click()}
  assert.match(await p.locator('#msb-guided-assessment').innerText(),/Overall mastery: 11 \/ 12/);
  await p.reload({waitUntil:'domcontentloaded'});await p.getByRole('button',{name:'Retake missed questions'}).click();q=await current();await p.locator('input[name=guided-answer][value="'+q[2]+'"]').check();await p.locator('#guideSubmit').click();await p.getByRole('button',{name:'View results'}).click();
  await p.getByRole('link',{name:'Continue to Mission 5'}).waitFor();assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('medskillbuilder-alaris-progress-v1'))[4].complete),true);
  p.once('dialog',d=>d.accept());await p.getByRole('button',{name:'Restart mission',exact:true}).first().click();await p.locator('#guideNext').waitFor();assert.match(await p.locator('#guideStatus').innerText(),/Start here/);
 });

 for(const width of [1280,390])await test('alaris-five-reference-resume-mastery-'+width,async p=>{
  await p.setViewportSize({width,height:900});
  const url='/alaris/Alaris-Mission-05-Guided.html',screen=p.locator('#screen');
  const reload=()=>p.reload({waitUntil:'domcontentloaded'});
  const click=name=>screen.getByRole('button',{name,exact:true}).click();
  const heading=async text=>{await screen.getByRole('heading',{name:text,exact:true}).waitFor()};
  await go(p,url);await p.locator('#msb-lock').waitFor();assert.equal(await screen.isVisible(),false);
  await p.evaluate(()=>localStorage.setItem('medskillbuilder-alaris-progress-v1',JSON.stringify(Object.fromEntries([1,2,3,4].map(n=>[n,{complete:true}])))));
  await reload();
  const ref=p.locator('details').filter({hasText:'Technical reference and safety notes'});
  assert.match(await ref.textContent(),/PC Unit \(8015\) and Pump Module \(8100\)/);assert.doesNotMatch(await ref.textContent(),/8110|8120|2022 table/);
  assert.equal(await screen.locator('img').getAttribute('alt'),'Front view of an Alaris PC Unit with two attached Pump Modules');
  assert.doesNotMatch(JSON.stringify(await p.evaluate(()=>[stations,Q])),/IDA-5/);assert.match(JSON.stringify(await p.evaluate(()=>Q[4])),/IDA-6/);
  const flow=await p.evaluate(()=>({station:stations.find(s=>s[0]==='Flow and volume measurement'),q:Q.find(q=>q[0].includes('47.5 mL/h')),total:Q.length}));
  assert.equal(flow.total,15);assert.match(flow.station[1],/50 mL\/h.*47\.5 mL\/h.*-5%.*not a universal pass or fail/);
  assert.equal(flow.q[2],3);assert.match(flow.q[1][3],/^-5%;.*model-specific acceptance limits/);
  assert.match(flow.q[3],/\(47\.5 - 50\) \/ 50 × 100 = -5%.*does not establish a universal pass or fail/);
  await click('Start mission →');await click('Complete station · Next →');await reload();await heading('8015 PC Unit');assert.match(await p.locator('#status').innerText(),/9%/);
  for(let i=0;i<6;i++)await click('Complete station · Next →');
  await click('Complete station · Start PM →');await heading('Simulated PM checklist');
  const checks=screen.locator('input[type=checkbox]');for(let i=0;i<4;i++)await checks.nth(i).check();
  await reload();assert.equal(await screen.locator('input:checked').count(),4);assert.equal(await screen.getByRole('button',{name:'Begin assessment →'}).isDisabled(),true);
  for(let i=4;i<10;i++)await checks.nth(i).check();await click('Begin assessment →');
  let flowFeedbackSeen=false;
  const answer=async correct=>{const q=await p.evaluate(()=>Q[queue[pos]]);const k=q[2];await screen.locator('input[value="'+(correct?k:(k+1)%4)+'"]').check();await click('Submit answer');if(q[0].includes('47.5 mL/h')){const feedback=await screen.getByRole('status').innerText();assert.match(feedback,/\(47\.5 - 50\) \/ 50 × 100 = -5%/);assert.match(feedback,correct?/^Correct\./:/^Correct answer: -5%/);flowFeedbackSeen=true;}};
  await answer(false);await reload();assert.match(await screen.locator('.eyebrow').innerText(),/QUESTION 2 OF 15/);
  await answer(true);await reload();assert.match(await screen.locator('.eyebrow').innerText(),/QUESTION 3 OF 15/);assert.equal(await p.evaluate(()=>master.size),1);
  for(let i=2;i<15;i++){await answer(true);if(i<14)await click('Next question →');else await reload()}
  await heading('Review and retry');assert.match(await screen.innerText(),/14 of 15 questions/);await click('Retake missed questions →');await answer(true);await reload();await heading('Mission mastered');assert.equal(flowFeedbackSeen,true);
  await screen.getByRole('link',{name:'Continue to Mission 6 →'}).waitFor();assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('medskillbuilder-alaris-progress-v1'))[5].complete),true);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  p.once('dialog',d=>d.accept());await p.getByRole('button',{name:'Restart mission',exact:true}).click();await heading('Welcome to the bench');
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('medskillbuilder-alaris-progress-v1'))[5].complete),true);
  await p.evaluate(()=>localStorage.setItem('medskillbuilder-alaris-mission-05-draft-v1','{"stage":3}'));await reload();await heading('Welcome to the bench');
  await p.evaluate(()=>localStorage.removeItem('medskillbuilder-alaris-progress-v1'));await reload();await p.locator('#msb-lock').waitFor();assert.equal(await screen.isVisible(),false);
 });

 for(const width of [1280,390])await test('alaris-six-resume-remediation-restart-'+width,async p=>{
  await p.setViewportSize({width,height:900});
  const url='/alaris/Alaris-Mission-06-Guided.html',screen=p.locator('#panel');
  const reload=()=>p.reload({waitUntil:'domcontentloaded'});
  const click=name=>screen.getByRole('button',{name,exact:true}).click();
  const heading=name=>screen.getByRole('heading',{name,exact:true}).waitFor();
  await go(p,url);await p.locator('#msb-lock').waitFor();assert.equal(await screen.isVisible(),false);
  await p.evaluate(()=>localStorage.setItem('medskillbuilder-alaris-progress-v1',JSON.stringify(Object.fromEntries([1,2,3,4,5].map(n=>[n,{complete:true}])))));
  await reload();assert.match(await p.locator('details').textContent(),/exact device model, software revision and test configuration/);assert.doesNotMatch(await p.locator('details').textContent(),/2022 table/);
  await click('Start mission →');await click('Continue →');await reload();await heading('Electrical safety');assert.match(await p.locator('#status').innerText(),/Station 2 of 5/);
  assert.match(await screen.innerText(),/strictly below 0\.5 Ω.*strictly below 300 µA.*example departmental limits/);
  assert.match(await screen.innerText(),/leakage measurement.*test method.*equipment configuration.*applicable acceptance limit/);
  assert.match(await screen.innerText(),/alone does not authorize return to service/);
  const electrical=await p.evaluate(()=>Q.filter(q=>q.s.startsWith('Using the example departmental limits')));assert.equal(electrical.length,3);
  const boundary=electrical.find(q=>q.v[0]==='0.50'&&q.v[1]==='300');assert.equal(boundary.c,3);assert.match(boundary.e,/Neither reading meets/);
  const passing=electrical.find(q=>q.v[0]==='0.12');assert.equal(passing.c,0);assert.match(passing.e,/scenario-only criteria.*leakage measurement.*test method.*equipment configuration.*applicable acceptance limit.*alone do not authorize return to service/);
  for(let i=0;i<3;i++)await click('Continue →');await click('Begin assessment');
  const snapshot=()=>p.evaluate(()=>({queue,pos,tiles,order:opts.map(o=>o.i),selected,submitted,mastered:[...mastered]}));
  const answer=async correct=>{const index=await p.evaluate(correct=>opts.findIndex(o=>correct?o.i===Q[queue[pos]].c:o.i!==Q[queue[pos]].c),correct);await screen.locator('input[type=radio]').nth(index).check();await click('Submit answer')};
  await answer(false);const before=await snapshot();await reload();assert.deepEqual(await snapshot(),before);await screen.getByText('Not quite',{exact:true}).waitFor();await click('Next question →');
  await answer(true);const after=await snapshot();await reload();assert.deepEqual(await snapshot(),after);await click('Next question →');
  for(let i=2;i<25;i++){await answer(true);await click(i===24?'View results':'Next question →')}
  await heading('Keep building mastery');assert.match(await screen.innerText(),/Overall mastery: 24 \/ 25/);
  await reload();await heading('Keep building mastery');await click('Retake missed questions');await answer(true);await click('View results');await heading('Mission complete');
  await screen.getByRole('link',{name:'Continue to Mission 7 →'}).waitFor();assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('medskillbuilder-alaris-progress-v1'))[6].complete),true);
  await reload();await heading('Mission complete');assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  p.once('dialog',d=>d.accept());await p.getByRole('button',{name:'Restart mission',exact:true}).click();await heading('Your assignment');
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('medskillbuilder-alaris-progress-v1'))[6].complete),true);
  await p.evaluate(()=>localStorage.setItem('medskillbuilder-alaris-mission-06-draft-v1','{"phase":3}'));await reload();await heading('Your assignment');
  await p.evaluate(()=>localStorage.removeItem('medskillbuilder-alaris-progress-v1'));await reload();await p.locator('#msb-lock').waitFor();assert.equal(await screen.isVisible(),false);
 });
 try{const {moduleTwoQuestions, moduleThreeQuestions}=await import('../src/academy/medication/medicationAcademyData.js');for(const q of [moduleTwoQuestions,moduleThreeQuestions]){assert.equal(q.length,15);assert(q.every(x=>x.options.length===4&&new Set(x.options).size===4&&Number.isInteger(x.answer)&&x.answer>=0&&x.answer<4&&x.explanation));assert.doesNotMatch(JSON.stringify(q),/package color only|blue urine|shoe brand|favorite color/i)}assert.match(moduleTwoQuestions[1].options[moduleTwoQuestions[1].answer],/verify/);assert.match(moduleThreeQuestions[9].options[moduleThreeQuestions[9].answer],/escalate/);assert.match(moduleThreeQuestions[14].options[moduleThreeQuestions[14].answer],/immediate clinical evaluation/);passed++;console.log('PASS medication-class-and-cardiovascular-assessment')}catch(e){failed++;console.error('FAIL medication-class-and-cardiovascular-assessment',e)}
 try{const {moduleOneQuestions:q}=await import('../src/academy/medication/medicationAcademyData.js');assert.equal(q.length,15);assert(q.every(x=>x.options.length===4&&Number.isInteger(x.answer)&&x.answer>=0&&x.answer<4&&x.explanation));assert.doesNotMatch(JSON.stringify(q),/ask another student to guess|administer half of each/i);passed++;console.log('PASS medication-safety-assessment')}catch(e){failed++;console.error('FAIL medication-safety-assessment',e)}

 for(const width of [390,1280])await test('mission10-draft-'+width,async p=>{
  await p.setViewportSize({width,height:844});
  const url='/alaris/Alaris-Mission-10-Final-Mastery.html', key='medskillbuilder-alaris-mission10-draft-v1', progress='medskillbuilder-alaris-progress-v1';
  await go(p,url);await p.getByText('Mission 10 is locked',{exact:true}).waitFor();
  await p.evaluate(k=>localStorage.setItem(k,JSON.stringify(Object.fromEntries(Array.from({length:9},(_,i)=>[i+1,{complete:true}])))),progress);
  await p.reload();await p.getByRole('button',{name:'Begin assessment'}).click();
  const firstPrompt=await p.locator('#panel > p').first().innerText();
  await p.reload();assert.equal(await p.locator('#panel > p').first().innerText(),firstPrompt);
  const answer=async correct=>p.evaluate(ok=>{const q=Q[queue[pos]];[...document.querySelectorAll('#panel .option')].find(b=>b.textContent===q.o[ok?0:1]).click();[...document.querySelectorAll('#panel button')].find(b=>b.textContent==='Submit answer').click()},correct);
  await answer(false);
  await p.reload();assert.match(await p.locator('#panel .feedback').innerText(),/Not quite/);
  assert.match(await p.locator('#status').innerText(),/Mastered 0\/50.*0\/1 answered/);
  await p.getByRole('button',{name:'Continue',exact:true}).click();
  await answer(true);await p.reload();assert.match(await p.locator('#status').innerText(),/Mastered 1\/50.*1\/2 answered/);
  await p.getByRole('button',{name:'Continue',exact:true}).click();
  await p.evaluate(()=>{while(pos<queue.length){const q=Q[queue[pos]];[...document.querySelectorAll('#panel .option')].find(b=>b.textContent===q.o[0]).click();[...document.querySelectorAll('#panel button')].find(b=>b.textContent==='Submit answer').click();[...document.querySelectorAll('#panel button')].find(b=>b.textContent==='Continue').click()}});
  await p.reload();assert.match(await p.locator('#panel').innerText(),/First-attempt accuracy: 49\/50. Final mastery: 49\/50/);
  await p.getByRole('button',{name:'Retake missed questions'}).click();
  await p.reload();assert.match(await p.locator('#panel small').innerText(),/QUESTION 1 OF 1/);
  await answer(true);await p.reload();await p.getByRole('button',{name:'Continue',exact:true}).click();
  await p.getByText('100% mastery achieved',{exact:true}).waitFor();
  assert.equal(await p.evaluate(k=>JSON.parse(localStorage.getItem(k))[10].firstScore,progress),49);
  await p.reload();await p.getByText('100% mastery achieved',{exact:true}).waitFor();
  p.once('dialog',d=>d.accept());await p.getByRole('button',{name:'Retake all',exact:true}).click();
  assert.match(await p.locator('#status').innerText(),/Mastered 0\/50/);
  assert.equal(await p.evaluate(k=>JSON.parse(localStorage.getItem(k))[10].firstScore,progress),49);
  await p.evaluate(k=>localStorage.setItem(k,'{bad data'),key);await p.reload();
  await p.getByRole('button',{name:'Begin assessment'}).waitFor();
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),null);
  await p.getByRole('button',{name:'Begin assessment'}).click();
  await p.evaluate(k=>localStorage.removeItem(k),progress);await p.reload();
  await p.getByText('Mission 10 is locked',{exact:true}).waitFor();
 });
 await test('ekg-irregular-rate-and-asystole',async p=>{
  await go(p,'/how-to-read-ekg.html');const body=await p.locator('body').innerText();
  assert.match(body,/eight QRS complexes in six seconds/);assert.match(body,/80 beats per minute/);
  assert.match(body,/flat monitor trace alone does not establish asystole/);assert.match(body,/nonshockable rhythms/);
 });
 await test('ekg-cheat-sheet-asystole-signal-and-shockability',async p=>{
  await go(p,'/ekg-rhythm-cheat-sheet.html');
  const card=p.getByRole('heading',{name:'Asystole',exact:true}).locator('..');
  const body=await card.innerText();
  assert.match(body,/flat monitor trace alone does not establish asystole/);
  assert.match(body,/Assess the patient and confirm signal integrity.*without delaying indicated resuscitation/);
  assert.match(body,/asystole and pulseless electrical activity \(PEA\) are nonshockable rhythms/);
  assert.match(body,/ventricular fibrillation \(VF\) and pulseless ventricular tachycardia \(pVT\) are shockable rhythms/);
  assert.equal(await card.getByRole('link',{name:'2025 American Heart Association Adult Cardiac Arrest Algorithm'}).count(),1);
 });
 await test('browse-footer-copyright-year',async p=>{
  await go(p,'/browse-all-practice.html');
  assert.match(await p.locator('footer').innerText(),/© 2027 MedSkillBuilder LLC/);
 });
 await test('open-switch-voltage-versus-resistance',async p=>{
  await go(p,'/short-vs-open-circuits.html');
  const count=await p.evaluate(()=>bank.length);assert.equal(count,9);
  await p.evaluate(()=>{while(pos<7){const item=queue[pos];[...document.querySelectorAll('#quiz .choices button')][item[2]].click();document.getElementById('next').click()}});
  await p.getByRole('button',{name:'Both readings are consistent with an open switch in the stated setups'}).click();
  assert.match(await p.locator('#feedback').innerText(),/Never use resistance mode on an energized circuit/);
 });

 for(const width of [390,1280])for(const mission of [7,8,9])await test('alaris-'+mission+'-resume-remediation-'+width,async p=>{
  await p.setViewportSize({width,height:844});
  const files={7:'Alaris-Mission-07-Technical-Lab-V2.html',8:'Alaris-Mission-08-Diagnostic-Lab.html',9:'Alaris-Mission-09-Service-Calls.html'},progress='medskillbuilder-alaris-progress-v1',draft='medskillbuilder-alaris-mission-0'+mission+'-draft-v1',url='/alaris/'+files[mission];
  await go(p,url);await p.getByText('Mission '+mission+' is locked',{exact:true}).waitFor();
  await p.evaluate(({progress,mission})=>localStorage.setItem(progress,JSON.stringify(Object.fromEntries(Array.from({length:mission-1},(_,i)=>[i+1,{complete:true}])))),{progress,mission});await p.reload();
  const choose=async correct=>p.evaluate(({mission,correct})=>{const opts=mission===7?S[i][6]:mission===8?S[i][4]:C[i][3][j][1],key=mission===7?S[i][7]:0;const answer=opts[correct?key:(key+1)%4];[...document.querySelectorAll('#panel .option')].find(b=>b.textContent===answer).click();[...document.querySelectorAll('#panel button')].find(b=>b.textContent==='Submit decision').click()},{mission,correct});
  const heading=await p.locator('#panel h2').first().innerText();
  await choose(false);await p.reload();assert.match(await p.locator('#panel .feedback').innerText(),/try again|Not yet/);
  await p.getByRole('button',{name:mission===9?'Retry decision':'Retry station',exact:true}).click();await p.reload();assert.equal(await p.locator('#panel h2').first().innerText(),heading);
  await choose(true);await p.reload();assert.match(await p.locator('#panel .feedback').innerText(),/Correct/);
  await p.getByRole('button',{name:mission===7?'Continue to next station':'Continue',exact:true}).click();await p.reload();assert.match(await p.locator('#status').innerText(),/^1 \/ /);
  const total=mission===7?10:mission===8?12:20;
  let pcaChecked=false;
  for(let k=1;k<total;k++){
   const pca=mission===7&&await p.locator('#panel h2').first().innerText()==='8120 PCA safety and dose requests';
   if(pca){
    const body=await p.locator('#panel').innerText();
    assert.match(body,/signals a request, not proof of medication delivery/);
    assert.match(body,/lockout conditions determine whether delivery is permitted/);
    assert.match(body,/current controlled 8120 service documentation for the exact hardware\/software revision/);
    assert.match(body,/security door and locking mechanism/);
    assert.doesNotMatch(await p.locator('body').textContent(),/5B-3/);
    assert.equal(await p.locator('details a[href*="Alaris_System_User_Manual_Approved.pdf"]').count(),1);
   }
   await choose(true);
   if(pca){assert.match(await p.locator('#panel .feedback').innerText(),/successful request alone does not establish medication delivery/);pcaChecked=true;}
   if(mission!==7||k<total-1)await p.getByRole('button',{name:mission===7?'Continue to next station':'Continue',exact:true}).click()
  }
  if(mission===7)assert.equal(pcaChecked,true);
  await p.getByText('Mission complete — 100% mastery',{exact:true}).waitFor();
  await p.reload();await p.getByText('Mission complete — 100% mastery',{exact:true}).waitFor();
  assert.equal(await p.evaluate(({progress,mission})=>JSON.parse(localStorage.getItem(progress))[mission].complete,{progress,mission}),true);
  if(mission===9)assert.match(await p.locator('#panel').innerText(),/First-attempt correct: 19 \/ 20. Total attempts: 21/);
  p.once('dialog',d=>d.accept());await p.getByRole('button',{name:'Restart mission',exact:true}).click();assert.match(await p.locator('#status').innerText(),/^0 \/ /);
  assert.equal(await p.evaluate(({progress,mission})=>JSON.parse(localStorage.getItem(progress))[mission].complete,{progress,mission}),true);
  await p.evaluate(d=>localStorage.setItem(d,'{malformed'),draft);await p.reload();assert.match(await p.locator('#status').innerText(),/^0 \/ /);
  assert.equal(await p.evaluate(d=>localStorage.getItem(d),draft),null);
  await choose(true);await p.evaluate(k=>localStorage.removeItem(k),progress);await p.reload();await p.getByText('Mission '+mission+' is locked',{exact:true}).waitFor();
 });

 await test('abg-pao2-reference-context',async p=>{
  await go(p,'/abg-normal-values.html');
  const row=p.locator('tr').filter({has:p.getByText('PaO2',{exact:true})});
  assert.match(await row.innerText(),/75 to 100 mm Hg.*adult, room air, near sea level/s);
  assert.match(await row.innerText(),/altitude, delivered oxygen, and the reporting laboratory/);
  const faq=p.getByRole('heading',{name:'What are normal ABG values?',exact:true}).locator('xpath=following-sibling::p[1]');
  assert.match(await faq.innerText(),/near sea level while breathing room air/);
  assert.match(await faq.innerText(),/reference interval, altitude, and the amount of supplemental oxygen/);
  const faqJson=await p.evaluate(()=>[...document.querySelectorAll('script[type="application/ld+json"]')].map(x=>JSON.parse(x.textContent)).find(x=>x['@type']==='FAQPage'));
  const answer=faqJson.mainEntity.find(x=>x.name==='What are normal ABG values?').acceptedAnswer.text;
  assert.match(answer,/near sea level while breathing room air/);
  assert.match(answer,/reference interval, altitude, and the amount of supplemental oxygen/);
  assert.equal(await p.locator('a[href="https://medlineplus.gov/ency/article/003855.htm"]').count(),1);
 });
 await test('capacitor-q20-tolerance-and-grading',async p=>{
  await go(p,'/capacitor-quiz.html');
  assert.equal(await p.locator('#questions fieldset').count(),25);
  assert.equal(await p.evaluate(()=>questions.length===explanations.length),true);
  const q=p.locator('#questions fieldset').nth(19);
  assert.match(await q.locator('legend').innerText(),/100 µF.*±20%.*72 µF/);
  await p.evaluate(()=>questions.forEach((item,i)=>document.querySelector('input[name="q'+i+'"][value="'+(i===19?'c':item[4])+'"]').click()));
  await p.getByRole('button',{name:'Submit Quiz'}).click();
  assert.equal(await p.locator('#scoreHeading').innerText(),'Your Score: 24 / 25');
  const review=p.locator('.review-item').nth(19);
  assert.match(await review.innerText(),/Incorrect.*below tolerance/s);
  assert.match(await review.innerText(),/80–120 µF/);
  assert.match(await review.innerText(),/continuity check cannot establish capacitance/i);
  await q.getByRole('radio',{name:'No — the measured capacitance is below tolerance'}).check();
  await p.getByRole('button',{name:'Submit Quiz'}).click();
  assert.equal(await p.locator('#scoreHeading').innerText(),'Your Score: 25 / 25');
  assert.match(await review.innerText(),/Correct — Correct answer:/);
 });
 for(const width of [390,1280])await test('terminology-dyspnea-versus-tachypnea-'+width,async p=>{
  await p.setViewportSize({width,height:844});
  await go(p,'/medical-terminology-practice.html');
  for(const [mode,clue,correct,incorrect] of [
    ['mixed','patient-reported symptom','Dyspnea','Tachypnea'],
    ['clinical','measured respiratory rate?','Tachypnea','Dyspnea']
  ]){
    for(const chooseCorrect of [false,true]){
      await p.locator('[data-mode="'+mode+'"]').click();
      let found=false;
      for(let i=0;i<8;i++){
        const question=await p.locator('#quizQuestion').innerText();
        if(question.includes(clue)&&question.includes('28 breaths/min')){
          found=true;
          await p.locator('#quizOptions .quiz-option').filter({hasText:chooseCorrect?correct:incorrect}).click();
          assert.match(await p.locator('#quizFeedback').innerText(),chooseCorrect?/^Correct\./:/^Not quite\./);
          assert.match(await p.locator('#quizFeedback').innerText(),/dyspnea/i);
          assert.match(await p.locator('#quizFeedback').innerText(),/tachypnea/i);
          assert.equal(await p.locator('#quizOptions .quiz-option.correct').getAttribute('aria-label'),correct+' — correct answer');
        }else await p.locator('#quizOptions .quiz-option').first().click();
        await p.locator('#quizNext').click();
      }
      assert.equal(found,true);
      assert.match(await p.locator('#quizQuestion').innerText(),/Your Medical Terminology Practice Result/);
    }
  }
 });
 await browser.close();server.close();console.log(passed+' passed, '+failed+' failed');process.exitCode=failed?1:0;
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
