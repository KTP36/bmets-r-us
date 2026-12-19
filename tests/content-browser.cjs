const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base=process.env.TEST_BASE_URL||'https://medskillbuilder.com';
const results=[];
(async()=>{
 const browser=await chromium.launch(); fs.mkdirSync('test-results',{recursive:true});
 async function test(name,fn,width=1280){
  const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
  await context.route('**/*',r=>{const q=r.request(),u=new URL(q.url());return ['GET','HEAD'].includes(q.method())&&u.origin===new URL(base).origin&&!u.pathname.startsWith('/api/')?r.continue():r.abort()});
  const p=await context.newPage();p.setDefaultTimeout(8000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
  try{await fn(p);assert.deepEqual(errors,[],'Uncaught JavaScript errors');results.push({name,status:'PASS'});console.log('PASS',name)}catch(e){results.push({name,status:'FAIL',error:e.message});console.error('FAIL',name,e.message);await p.screenshot({path:`test-results/${name}.png`,fullPage:true,timeout:5000}).catch(()=>{})}finally{await context.close()}
 }
 async function go(p,path){const r=await p.goto(base+path,{waitUntil:'domcontentloaded',timeout:30000});assert(r?.ok(),`HTTP ${r?.status()}`)}
 for(const path of ['browse-all-practice.html','abg-normal-values.html','abg-practice-quiz.html'])await test('abg-link-'+path,async p=>{await go(p,'/'+path);if(path==='browse-all-practice.html'){const category=p.locator('details#clinical');if(!(await category.evaluate(el=>el.open)))await category.locator('summary').click();}const link=p.locator('a[href="/?tab=ABGQuiz"]').first();await link.waitFor();assert(await link.isVisible());await link.click();await p.getByRole('heading',{name:'ABG Quiz — Beginner',exact:true}).waitFor()});
 for(const width of [1280,390])for(const level of ['Beginner','Intermediate','Advanced'])await test(`abg-${level}-${width}`,async p=>{
  await go(p,'/?tab=ABGQuiz');await p.getByRole('heading',{name:'ABG Quiz — Beginner',exact:true}).waitFor();
  await p.locator('button[aria-pressed]').filter({hasText:new RegExp('^'+level+'$')}).click();
  await p.getByRole('heading',{name:'ABG Quiz — '+level,exact:true}).waitFor();
  const n=level==='Beginner'?25:5;let expected=0;
  for(let i=0;i<n;i++){
   await p.getByText(`Question ${i+1} / ${n}`,{exact:true}).waitFor();
   const opts=p.getByRole('button',{name:/^[A-D]\. /});assert.equal(await opts.count(),4);
   await opts.nth(0).click();
   // The existing UI marks the correct answer green; compare score with that feedback.
   const correct=await opts.nth(0).evaluate(el=>getComputedStyle(el).borderTopColor==='rgb(0, 128, 0)');expected+=Number(correct);
   await p.getByText(`Score: ${expected}`,{exact:true}).waitFor();
   await opts.nth(1).click();await p.getByText(`Score: ${expected}`,{exact:true}).waitFor();
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow');
   await p.getByRole('button',{name:i===n-1?'Finish Quiz':'Next Question',exact:true}).click();
  }
  await p.getByRole('heading',{name:'ABG Quiz Complete — '+level,exact:true}).waitFor();await p.getByText(`${expected} / ${n}`,{exact:true}).waitFor();await p.getByText(`${Math.round(expected/n*100)}%`,{exact:true}).waitFor();
  const dismiss=p.getByRole('button',{name:'Maybe later',exact:true});await dismiss.waitFor({state:'visible'});await dismiss.click();await dismiss.waitFor({state:'hidden'});await p.getByRole('button',{name:'Restart ABG Practice',exact:true}).click();await p.getByText(`Question 1 / ${n}`,{exact:true}).waitFor();await p.getByText('Score: 0',{exact:true}).waitFor();
 },width);
 for(const n of [1,2])await test('alaris-metadata-'+n,async p=>{
  const path=`/alaris/Alaris-Mission-0${n}-Guided.html`;if(n===2)await p.addInitScript(()=>localStorage.setItem('medskillbuilder-alaris-progress-v1',JSON.stringify({1:{complete:true,firstScore:50}})));
  await go(p,path);assert.equal(await p.locator('link[rel=canonical]').getAttribute('href'),base+path);assert((await p.locator('meta[name=description]').getAttribute('content')).length>30);assert.doesNotMatch(await p.locator('body').innerText(),/private draft|publication rights not established|download unavailable/i);assert(await p.getByRole('link',{name:'BD Technical Support',exact:true}).count()>0);
 });
 for(const n of [3,4])await test('alaris-metadata-'+n,async p=>{
  const path=`/alaris/Alaris-Mission-0${n}-Guided.html`;
  await go(p,path);assert.equal(await p.locator('link[rel=canonical]').getAttribute('href'),'https://medskillbuilder.com'+path);assert((await p.locator('meta[name=description]').getAttribute('content')).length>30);
 });
 await test('capacitor-quiz-accessibility',async p=>{
  await go(p,'/capacitor-quiz.html');
  assert.equal(await p.locator('fieldset.question').count(),25);
  const tenth=p.locator('fieldset.question').nth(9);
  assert.match(await tenth.locator('legend').innerText(),/resistance-mode meter/);
  await tenth.getByRole('radio').first().focus();await p.keyboard.press('Space');
  await p.getByRole('button',{name:'Submit Quiz'}).click();
  await p.getByRole('heading',{name:'Your Score: 1 / 25'}).waitFor();
  assert.match(await p.getByRole('status').innerText(),/1 of 25/);
  assert.equal(await p.locator('.review-item').count(),25);
  assert.equal(await p.evaluate(()=>document.activeElement.id),'result');
 });
 await test('lab-values-units',async p=>{
  await go(p,'/lab-values-practice-quiz.html');
  const units=['mEq/L','mEq/L','mg/dL','mg/dL','g/dL','cells/µL','/µL','mg/dL','mg/dL','mg/dL'];
  for(let i=0;i<units.length;i++){
   const options=p.locator('button.option');for(const label of await options.allTextContents())assert(label.includes(units[i]),'Missing units: '+label);
   await options.nth([1,1,2,1,2,1,2,0,0,0][i]).click();
   await p.getByRole('button',{name:'Next Question',exact:true}).click();
  }
  await p.getByText('10 / 10 (100%)',{exact:true}).waitFor();
 });
 await test('alaris-model-references',async p=>{
  for(const n of [2,3]){
   await go(p,`/alaris/Alaris-Mission-0${n}-Guided.html`);
   const note=p.locator('details').filter({has:p.locator('summary').filter({hasText:'Technical reference and safety notes'})}).first();
   const text=await note.textContent();assert.match(text,n===2?/Model 8015 PC Unit/:/Model 8100 Pump Module/);
   assert.doesNotMatch(text,/8110\s*\/\s*8120|plunger force|PCA adds/);
   assert.match(text,/current authorized|current model\/revision/i);
   const support=note.locator('a[href*="customer-support-contacts"]');assert.match(await support.textContent(),/BD Technical Support/);
   if(n===3){const manual=note.locator('a[href*="Alaris-System-8015.pdf"]');assert.match(await manual.textContent(),/Model 8100/)}
  }
 });
 await test('capacitor-scenario-answer-bank',async p=>{
  await go(p,'/capacitor-quiz.html');
  const fields=p.locator('fieldset.question');assert.equal(await fields.count(),25);
  const expected='abbbbaabbaabaacbabaabcaab';
  for(let i=0;i<expected.length;i++)await fields.nth(i).getByRole('radio').nth('abc'.indexOf(expected[i])).check();
  await p.getByRole('button',{name:'Submit Quiz'}).click();
  await p.getByRole('heading',{name:'Your Score: 25 / 25'}).waitFor();
  assert.match(await p.locator('.review-item').nth(14).innerText(),/100 nF/);
  assert.match(await p.locator('.review-item').nth(17).innerText(),/does not establish/);
 });
 await test('clinical-rationale-accuracy',async p=>{
  await go(p,'/rn-practice-questions.html');
  const lab=p.locator('.question-card').filter({hasText:'Which lab result should the nurse report first?'});
  assert.match(await lab.innerText(),/6\.4 mEq\/L can cause life-threatening dysrhythmias/);
  assert.match(await lab.innerText(),/urgent ECG/);
  assert.match(await lab.innerText(),/without delaying urgent assessment/);
  await go(p,'/vital-signs-practice-quiz.html');
  const vital=await p.evaluate(()=>questions.find(q=>q.question==='Which quantity does a pulse oximeter estimate?'));
  assert.equal(vital.options[vital.answer],'Oxygen saturation');
  assert.match(vital.explanation,/estimates peripheral arterial hemoglobin oxygen saturation \(SpO₂\)/);
  await go(p,'/lab-values-practice-quiz.html');
  const wbc=await p.evaluate(()=>questions.find(q=>q.question.includes('white blood cell')));
  assert.match(wbc.explanation,/cells\/µL/);assert.doesNotMatch(wbc.explanation,/mcL/);
 });
 await test('meter-safety',async p=>{await go(p,'/short-vs-open-circuits.html');const summary=p.locator('summary').filter({hasText:'What would a meter tell you?'});if(!(await summary.evaluate(el=>el.parentElement.open)))await summary.click();await p.getByText('Meter safety:',{exact:true}).waitFor({state:'visible'});const body=await p.locator('body').innerText();assert.match(body,/verify absence of voltage/i);assert.match(body,/discharge capacitors/i);assert.match(body,/resistance or continuity testing/i)});
 await test('lab-values-keyboard',async p=>{
  await go(p,'/lab-values-practice-quiz.html');
  assert.match(await p.title(),/10 Questions/);
  await p.getByText('Question 1 of 10',{exact:true}).waitFor();
  const options=p.locator('button.option');assert.equal(await options.count(),4);
  await options.nth(1).focus();await p.keyboard.press('Enter');
  await p.getByRole('status').getByText('Correct!',{exact:false}).waitFor();
  await p.getByText('Score: 1',{exact:true}).waitFor();
  await options.nth(0).focus();await p.keyboard.press('Enter');
  await p.getByText('Score: 1',{exact:true}).waitFor();
  await p.getByRole('button',{name:'Next Question',exact:true}).click();
  await p.getByText('Question 2 of 10',{exact:true}).waitFor();
 });
 await test('terminology-keyboard',async p=>{
  await go(p,'/medical-terminology-practice.html');
  const mode=p.getByRole('button',{name:'Prefixes & Suffixes',exact:true});
  await mode.click();assert.equal(await mode.getAttribute('aria-pressed'),'true');
  const option=p.locator('#quizOptions button').first();
  await option.focus();await p.keyboard.press('Enter');
  await p.locator('#quizFeedback.show').waitFor();
  assert.equal(await option.getAttribute('aria-disabled'),'true');
  await p.locator('#quizNext').click();
  assert.equal(await p.evaluate(()=>document.activeElement.id),'quizQuestion');
 });
 await browser.close();fs.writeFileSync('test-results/content-summary.json',JSON.stringify(results,null,2));const failed=results.filter(r=>r.status==='FAIL').length;console.log(`${results.length-failed} passed, ${failed} failed`);process.exitCode=failed?1:0;
})().catch(e=>{console.error(e);process.exitCode=1});
