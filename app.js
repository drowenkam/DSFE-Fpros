'use strict';
const data=window.CATALOG, questions=window.BANK, days=data.days, app=document.querySelector('#app');
const index=new Map(questions.map(q=>[q.id,q])), L='ABCDE', library=data.lib;
const bank=Object.fromEntries(Object.entries(data.codes).map(([k,ids])=>[k,ids.map(id=>index.get(id))]));
const reserved=new Set(Object.entries(data.codes).filter(([key])=>key.startsWith('M')).flatMap(([,ids])=>ids));
const books={I:'Book I',II:'Book II',III:'Book III',Atlas:'Clinical Atlas',C1:'Companion I',C2:'Companion II',TMD:'Extra TMD'};
const colours=['#186b67','#315476','#956039','#415878','#625381','#984f3c','#247583'];
const storageKey='fpros-2027-01-plan1',oldKey='fpros-20261128-progress-v2',newKey='fpros-dec12-desktop';
let active='',interval,idx=0,review=false,week=0,viewId=0;
const html=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const warn=()=>document.querySelector('#warn').innerText='Storage is unavailable here. Keep this window open and export progress before closing it.';
function readSaved(k,fallback){try{return JSON.parse(localStorage.getItem(k))||fallback}catch(e){warn();return fallback}}
let store=readSaved(storageKey,{sets:{},ticks:{},errors:{}});
const previous=readSaved(oldKey,{records:{}});
let study=readSaved(newKey,{records:previous.records||{},notes:{},current:null});
function save(){try{localStorage.setItem(storageKey,JSON.stringify(store));localStorage.setItem(newKey,JSON.stringify(study))}catch(e){warn()}}
window.addEventListener('storage',e=>{
 if(!e.newValue)return;
 if(e.key===newKey)study=readSaved(newKey,study);
 if(e.key===storageKey){
  const next=readSaved(storageKey,store);
  const current=running(),upcoming=Object.keys(next.sets).find(k=>!next.sets[k].done);
  if(current!==upcoming||(upcoming&&next.sets[upcoming].pausedAt!==state(upcoming)?.pausedAt)){
   store=next;study=readSaved(newKey,study);route();return
  }
  store=next;applySchedule()
 }
});
const stamp=new Date();
let today=[stamp.getFullYear(),String(stamp.getMonth()+1).padStart(2,'0'),String(stamp.getDate()).padStart(2,'0')].join('-');
let todayIndex=Math.min(47,days.filter(d=>d.date<today).length);
week=Math.floor(todayIndex/7);
const count=n=>n.toLocaleString('en-GB');
const running=()=>Object.keys(store.sets).find(k=>!done(k));
function go(hash){if(location.hash==='#'+hash)route();else location.hash=hash}
function nav(k){document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('active',a.hash==='#'+k))}
function clearView(){++viewId;clearInterval(interval);active='';review=false;window.scrollTo(0,0)}
function route(){
 clearView();refresh();
 let [page='home',key,num]=location.hash.slice(1).split(/[/?]/);page=page||'home';nav(page);
 applySchedule();app.classList.remove('conceal');
 if(running()&&page!=='settings'){openSet(running());return}
 if(paired()&&page!=='settings'){app.innerHTML=pairCard();return}
 if(page==='paused-practice')parkedPractice();
 else if(page==='paused-recall')parkedRecall();
 else if(page==='day')dayPage(Math.max(0,Math.min(47,parseInt(key)||0)));
 else if(page==='retest')queueView();
 else if(page==='sheet')london();
 else if(page==='cases')caseDesk();
 else if(page==='quiz'||page==='sba')practice(Object.hasOwn(books,key)?key:'');
 else if(page==='reader'||page==='notes')reader(Object.hasOwn(library,key)?key:'supplement.pdf',Number(num)||1);
 else if(page==='library')resources();
 else if(page==='plan')home(key===undefined?week:Math.max(0,Math.min(6,parseInt(key)||0)),num);
 else if(page==='settings')settings();
 else if(page==='results')results();
 else dashboard()
}
const blankRecord=()=>({attempts:0,flag:false});
const record=id=>study.records[id]||blankRecord();
function logAnswer(q,choice,flagged){
 const before=record(q.id);if(choice===undefined&&!flagged)return;
 study.records[q.id]={attempts:(before.attempts||0)+(choice===undefined?0:1),first:before.first||L[choice],last:L[choice]||before.last,flag:!!(before.flag||flagged)};
}
function finishRecord(k){
 if(locked(k))return;
 const keys=k.startsWith('M')?[k.slice(0,2)+'A',k.slice(0,2)+'B']:[k];
 for(const id of keys){
  let s=state(id);if(s.logged)continue;
  bank[id].forEach((q,i)=>logAnswer(q,s.answers[i],s.flags[i]||s.unsure[i]||s.answers[i]===undefined));s.logged=true;
 }
}
function syncResults(){for(let k of Object.keys(bank))if(done(k))finishRecord(k);save()}
function dashboard(){
 nav('home');
 const day=days[todayIndex],thisWeek=days.filter(d=>d.week===day.week);
 const selected=running()||day.sets.find(k=>!done(k));
 const n=Object.keys(bank).filter(done).reduce((sum,k)=>sum+bank[k].length,0);
 const correct=questions.filter(q=>record(q.id).last===L[q.k]).length;
 const seen=questions.filter(q=>record(q.id).attempts).length;
 const wrong=questions.filter(q=>needsReview(q)).length;
 const remain=Math.max(0,Math.round((Date.parse('2027-01-28')-Date.parse(today))/86400000));
 const after=today>'2027-01-28';
 const action=after?'<a class="btn main" href="#quiz">Open practice →</a>':selected?'<button class="main" onclick="openSet(\''+selected+'\')">'+(state(selected)?'Resume':'Start')+' '+(selected==='A'?'Paper A':selected)+' &nbsp; →</button>' :'<a class="main btn" href="#day/'+todayIndex+'">'+(todayIndex===47?'Exam checklist':day.sets.length?'Open session':'Open today’s tasks')+' →</a>';
 const title=selected?(state(selected)?'Continue your paper':day.title):after?'Mixed SBA practice':day.sets.length?'Timed work complete':day.title;
 const description=selected?bank[selected].length+' questions &nbsp; · &nbsp; '+(state(selected)?mmss(Math.max(0,due(selected)))+' remaining':(bank[selected].length*80%60?mmss(bank[selected].length*80)+' min':bank[selected].length*80/60+' minutes'))+'<br>'+ (state(selected)?'Your timer is running. Answers are saved as you go.':html(day.task)):after?'Choose a collection or return to a flagged question.':day.sets.length?([0,21,28,35].includes(todayIndex)?'Rest now. The full review is scheduled separately.':'Open the session to check your work and record the decision rule.'):html(day.task);
 app.innerHTML=`<div class="row datebar"><strong>${new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</strong><span class="count"><i></i>London · 28 Jan 2027 ${remain?' &nbsp; / &nbsp; '+remain+' days left':''}</span></div>
 <section class="hero"><img class="arch" src="arch.svg" alt=""><div><div class="over">DSFE Prosthodontics &nbsp; / &nbsp; Part 1</div><h1>${html(title)}</h1><p>${description}</p><div class="grid">${action}<a href="#plan/${day.week}">Full week →</a></div></div></section>
 ${weeklyActions()}${datesPanel()}
 <a class="row card actionbar" href="#day/${todayIndex}"><div><b>${day.day} · ${day.mins?day.mins+" min":"London"}</b><br><span class="sub">${html(day.title)} · ${store.ticks[day.date]?"Reviewed":"Open instructions, papers and review"}</span></div><b>Session →</b></a>
 <section class="two"><div class="card"><div class="row"><h2>Week ${day.week+1} of 7</h2><a href="#plan/${day.week}">Full week →</a></div><div class="sub">${data.weeks[day.week]}</div><div class="weekstrip">${thisWeek.map(z=>`<button title="${html(z.title)}" class="day ${z.date===today?'today':store.ticks[z.date]||(z.sets.length&&z.sets.every(done))?'complete':''}" onclick="go('day/${days.indexOf(z)}')">${z.day.slice(0,3)}<b>${z.day.slice(4,6)}</b><i></i></button>`).join('')}</div><span class="sub">${thisWeek.filter(z=>store.ticks[z.date]).length} days reviewed &nbsp; · &nbsp; ${thisWeek.reduce((s,d)=>s+d.num,0)} scheduled questions</span></div>
 <div class="card"><div class="row"><h2>Plan progress</h2><a href="#results">Results →</a></div><div class="kpi">${count(n)} <small>/ ${count(planTotal())} submitted</small></div><div class="bar"><i style="width:${100*n/planTotal()}%"></i></div><p class="sub">Across all practice &nbsp;·&nbsp; ${count(seen)} attempted<br>${count(wrong)} to revisit &nbsp;·&nbsp; ${seen?Math.round(100*correct/seen)+'% latest accuracy':'No score yet'}</p></div></section>
 ${todayIndex<43&&![0,21,27,28,34,35].includes(todayIndex)?queueCard():''}
 ${todayIndex>=43&&!after?'<div class="notice">Keep the final days light. Use the London sheet and scheduled review only.</div><details><summary>Optional resources</summary>':''}
 <div class="row"><h2>Practice collections</h2><a href="#quiz">All ${count(questions.length)} SBAs →</a></div>
 <section class="tiles">${Object.keys(books).map((code,j)=>`<a class="tile" href="#quiz/${code}"><b class="book" style="--cover:${colours[j]}">${['I','II','III','A','C₁','C₂','T'][j]}</b><span>${books[code]}<small>${count(questions.filter(q=>q.book===code).length)} questions</small></span><em>›</em></a>`).join('')}</section>
 <div class="row"><h2>Reference books</h2><a href="#library">All ${Object.keys(library).length} PDFs →</a></div><section class="card">${['notebook.pdf','supplement.pdf','advanced.pdf','historical-1.pdf','plan.pdf'].map(docRow).join('')}</section>${todayIndex>=43&&!after?'</details>':''}`
}
function answerLinks(q){
 const [file,p]=q.ref;const c=data.starts[3][q.dom-1];
 const links=['companion-i.pdf','companion-ii.pdf','notebook.pdf','supplement.pdf','advanced.pdf','historical-1.pdf'].map((name,j)=>{
 let n=data.starts[j][q.dom-1],label=['Companion I','Companion II','Notebook','Supplement','Advanced notes','Historical'][j];
 if(j===5&&n>137){name='historical-2.pdf';n-=137}
 return '<a class="btn mini" href="#reader/'+name+'/'+n+'" target="_blank" rel="noopener">'+label+' · '+(n+library[name].offset)+'</a>'
 }).join('');
 return `<div class="grid"><a class="btn mini" href="#reader/${file}/${p}" target="_blank" rel="noopener">Source · p. ${p}</a><a class="btn mini" href="#reader/supplement.pdf/${c}" target="_blank" rel="noopener">Domain notes</a></div><details><summary>Related reading for domain ${q.dom}</summary><div class="grid">${links}</div></details>`
}
const optionList=(values,chosen)=>Object.entries(values).map(([v,txt])=>`<option value="${html(v)}" ${String(chosen)===v?'selected':''}>${html(txt)}</option>`).join('');
function needsReview(q){let r=record(q.id);return r.flag||r.attempts&&r.last!==L[q.k]}
const hold=id=>{const k=scheduled.get(id)?.[0];return !!k&&(!done(k)||locked(k))};
let filter={book:'',domain:'',mode:'all',es:'',term:'',protect:true};
let pool=[],offset=0;
function practice(code='',preserve=false){
 clearView();nav('quiz');
 if(!preserve)filter={book:code,domain:'',mode:'all',es:'',term:'',protect:true};
 const ids=Object.fromEntries(data.names.map((n,i)=>[i+1,(i+1)+'. '+n]));
 let resume=study.current?'<button onclick="showStudy()">Resume practice · '+(study.current.idx+1)+' / '+study.current.ids.length+'</button>':'';
 app.innerHTML=`<div class="row"><div><div class="over">Question bank · ${count(questions.length)} items</div><h1>SBA practice</h1></div>${resume}</div>
 <p class="sub">Select an answer and check the reasoning as you go. The <a href="#plan">study plan</a> contains the timed sets and two full mocks.</p>
 <section class="card"><div class="inputs"><label>Collection<select id="book">${optionList({'':'All collections',...books},filter.book)}</select></label><label>Domain<select id="domain">${optionList({'':'All 13 domains',...ids},filter.domain)}</select></label><label>Outcome<select id="es"></select></label><label>History<select id="mode">${optionList({all:'All questions',new:'Unseen',flag:'Flagged',wrong:'Incorrect',review:'Incorrect or flagged',seen:'Attempted'},filter.mode)}</select></label></div>
 <label class="field">Question, ID or keyword<input type="search" id="term" placeholder="e.g. ferrule, Q0001, III-254" value="${html(filter.term)}"></label>
 <div class="row filters"><label class="sub"><input id="protect" type="checkbox" ${filter.protect?'checked':''}> Protect upcoming sets and both mocks</label><button class="flat" onclick="allQuestions()">Show all 2,825</button></div>
 <div class="row"><div id="poolsize" role="status"></div><div class="grid"><select id="length" aria-label="Set length" style="width:auto">${optionList({'10':'10 SBAs','30':'30 SBAs','60':'60 SBAs','90':'90 SBAs','180':'180 SBAs','0':'All matches'},'30')}</select><select id="order" aria-label="Order" style="width:auto"><option>Shuffle</option><option>In order</option></select><button class="main" id="startFree" onclick="startFree()">Start practice →</button></div></div></section>
 <div class="row"><h2>Browse questions</h2><span class="sub">Select any item to start there.</span></div><section id="pool" class="card"></section>`;
 for(const name of Object.keys(filter)){
  const el=document.getElementById(name);el.oninput=()=>{if(name==='protect'&&!el.checked&&!expose()){el.checked=true;return}filter[name]=name==='protect'?el.checked:el.value;if(name==='domain'){filter.es='';fillEs()}listPool(0)};
 }
 fillEs();listPool(0);
}
function expose(){return confirm('This will show questions reserved for upcoming sets and full mocks. Continue with unrestricted practice?')}
function allQuestions(){if(!expose())return;filter={book:'',domain:'',mode:'all',es:'',term:'',protect:false};practice('',true)}
document.querySelector('header').addEventListener('click',e=>{const a=e.target.closest('a');if(a&&a.hash===location.hash&&!e.metaKey&&!e.ctrlKey){e.preventDefault();route()}})
function fillEs(){
 const codes=[...new Set(questions.filter(q=>!filter.domain||q.dom===+filter.domain).map(q=>q.es).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
 document.getElementById('es').innerHTML=optionList({'':'All outcomes',...Object.fromEntries(codes.map(c=>[c,'ES '+c]))},filter.es)
}
function listPool(start){
 offset=start;let term=filter.term.trim().toLowerCase().replace('fp27-','');
 pool=questions.filter(q=>{
  let r=record(q.id);
  if(filter.book&&q.book!==filter.book||filter.domain&&q.dom!==+filter.domain||filter.es&&q.es!==filter.es||filter.protect&&hold(q.id))return false;
  if(term&&!(q.id+' '+q.s+' '+q.o.join(' ')).toLowerCase().includes(term))return false;
  return {all:true,new:!r.attempts,flag:r.flag,wrong:r.attempts&&r.last!==L[q.k],review:needsReview(q),seen:r.attempts}[filter.mode]
 });
 const n=pool.length;
 document.getElementById('poolsize').innerHTML='<strong>'+count(n)+' matches</strong>';
 document.getElementById('startFree').disabled=!n;
 document.getElementById('pool').innerHTML=n?pool.slice(start,start+20).map((q,j)=>`<div class="row listing"><div><b>${q.id}</b> <span class="sub">${html(q.s.slice(0,122))}${q.s.length>122?'…':''}</span></div><button onclick="startFree(${j+start})">${record(q.id).attempts?'Retry':'Open'}</button></div>`).join('')+`<div class="row sep"><button ${start?'':'disabled'} onclick="listPool(${start-20});scrollTo(0,0)">Previous</button> ${start+1}–${Math.min(start+20,n)} / ${n} <button ${start+20>=n?'disabled':''} onclick="listPool(${start+20});scrollTo(0,0)">Next</button></div>`:'No matches. Check the collection or open your planned sets from Plan. Atlas and Series II are fully scheduled.';
}
function startFree(pos){
 if(running()){alert('The clock is running for '+running()+'. Finish it before untimed practice.');return}
 if(!pool.length)return;
 let ids=pool.slice(pos??0).map(q=>q.id);
 if(pos===undefined&&document.querySelector('#order').value==='Shuffle'){
  for(let i=ids.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}
 }
 const limit=+document.querySelector('#length').value;
 if(limit)ids=ids.slice(0,limit);
 if(study.current&&!confirm('Replace your current practice set? Previous answers and flags stay saved.'))return;
 study.current={ids,idx:0,choice:{},checked:{}};save();showStudy()
}
function showStudy(){
 if(running()){alert('Finish your timed paper first.');return}
 if(!study.current)return practice();
 if(study.current.parked){delete study.current.parked;thawFocus('practice');save();history.replaceState(null,'','#quiz');nav('quiz');scrollTo(0,0)}
 let s=study.current,q=index.get(s.ids[s.idx]),i=s.idx,v=s.choice[i],checked=s.checked[i],r=record(q.id);
 const answered=Object.keys(s.checked).length;
 const correct=Object.keys(s.checked).filter(j=>s.choice[j]===index.get(s.ids[j]).k).length;
 app.innerHTML=`<div class="paper"><div class="row nav"><button onclick="practice('',true)">← Bank</button><button class="pauseBtn" id="pauseFree" onclick="savePractice()">Pause</button><b>${i+1} / ${s.ids.length}</b><button class="${r.flag?'tag':''}" onclick="toggleFlag()">${r.flag?'Flagged ✓':'Flag'}</button></div><p class="sub">${q.id} &nbsp; · &nbsp; ${correct} correct from ${answered} checked</p><div class="card">${question(q)}<div class="choices">${q.o.map((o,j)=>`<button class="${checked?(j===q.k?'correct':v===j?'miss':''):v===j?'sel':''}" onclick="selectFree(${j})"><b>${L[j]}</b><span>${html(o)}${checked&&j===v?' · Your choice':''}</span></button>`).join('')}</div>
 ${checked?`<div class="eyebrow">${v===q.k?'Correct':'Review'} · Best answer ${L[q.k]} ${q.es?' · ES '+q.es:''}</div><p class="why">${html(q.a)}</p>${answerLinks(q)}`:`<button class="main" onclick="checkFree()" ${v===undefined?'disabled':''}>Check answer</button>`}
 </div><div class="row"><button onclick="freeMove(-1)" ${!i?'disabled':''}>Previous</button><button onclick="leaveFree()">End set</button><button class="main" onclick="freeMove(1)">${i+1===s.ids.length?'Finish':'Next →'}</button></div></div>`
}
function selectFree(v){let s=study.current;if(s.checked[s.idx])return;s.choice[s.idx]=v;save();showStudy()}
function toggleFlag(){let id=study.current.ids[study.current.idx],r=record(id);study.records[id]={...r,flag:!r.flag};save();showStudy()}
function checkFree(){let s=study.current,i=s.idx,q=index.get(s.ids[i]);if(s.checked[i]||s.choice[i]===undefined)return;s.checked[i]=true;logAnswer(q,s.choice[i],false);save();showStudy()}
function freeMove(n){const s=study.current;if(s.idx+n===s.ids.length){leaveFree();return}s.idx+=n;save();showStudy();scrollTo(0,0)}
function leaveFree(){
 let s=study.current,missing=s.ids.findIndex((_,i)=>!s.checked[i]);
 if(missing!==-1&&!confirm('End this set with '+(s.ids.length-Object.keys(s.checked).length)+' unchecked? Cancel to go to the first unchecked item.')){s.idx=missing;showStudy();return}
 let n=Object.keys(s.checked).length,c=Object.keys(s.checked).filter(i=>s.choice[i]===index.get(s.ids[i]).k).length;
 study.current=null;save();scrollTo(0,0);app.innerHTML=`<div class="card"><h1>${c} / ${n} correct</h1><p>${s.ids.length-n} unchecked. Your checked answers are saved.</p><div class="grid"><button onclick="practice('',true)">Return to bank</button><button onclick="reviewFree()">Incorrect and flagged</button><a class="btn" href="#results">Progress</a></div></div>`
}
function reviewFree(){filter={book:'',domain:'',mode:'review',es:'',term:'',protect:true};history.replaceState(null,'','#quiz');practice('',true)}

function state(k){return store.sets[k]}
function done(k){return !!state(k)?.done}
function score(k){return bank[k].filter((q,i)=>state(k).answers[i]===q.k).length}
function due(k){return Math.ceil(remainingMs(state(k))/1000)}
function mmss(v){return Math.floor(v/60)+':'+String(v%60).padStart(2,'0')}
const risky=(k,i)=>state(k).answers[i]!==bank[k][i].k||state(k).flags[i]||state(k).unsure[i];
function locked(k){return k.startsWith('M')&&!['A','B'].every(s=>done(k.slice(0,2)+s))}
function closePaper(k){let s=state(k);if(!s||s.done||paperFrozen(k))return;s.done=true;s.finished=Math.min(Date.now(),s.end);finishRecord(k);save()}
function refresh(){for(const k of Object.keys(store.sets))if(!done(k)&&due(k)<=0)closePaper(k)}
function launch(k){let n=bank[k].length,t=n*80;return k+' · '+n+' Q · '+mmss(t)}
function setButton(k){
 if(!state(k)&&/^M.B$/.test(k)&&!done(k.slice(0,2)+'A'))return '<button disabled>'+k+' · after A</button>';
 if(!state(k)&&k.startsWith('C')&&!done('T'+k.slice(1)))return '<button disabled>'+k+' · after T'+k.slice(1)+'</button>';
 let completed=done(k);return '<button class="'+(completed?'':'main')+'" onclick="openSet(\''+k+'\')">'+(completed?(locked(k)?k+' · Submitted':k+' · Review '+score(k)+'/'+bank[k].length):state(k)?'Resume '+k+' · '+mmss(Math.max(0,due(k))):'Start '+launch(k))+'</button>'}
function tick(k,b){store.ticks[k]=!store.ticks[k];b.textContent=store.ticks[k]?'✓ Reviewed':'Mark reviewed';save()}
function openSet(k,pos=0){
 if(!state(k)&&/^M.B$/.test(k)&&!done(k.slice(0,2)+'A')){alert('Complete paper A first.');return}
 if(paired()&&k!==paired()+'B'){app.innerHTML=pairCard();return}
 if(!state(k)&&k[0]==='C'&&!done('T'+k.slice(1))){alert('Complete the topic set before its Series II questions.');return}
 if(!state(k)&&!days.some(d=>d.sets.includes(k)))return;
 if(!state(k)&&bank[k]?.some(q=>record(q.id).attempts)&&!confirm('Some items have been attempted before. This score may reflect prior exposure. Start anyway?'))return;
 
 if(!bank[k])return;
 nav('plan');
 refresh();let running=Object.keys(store.sets).find(a=>!done(a)&&a!==k);
 if(running){alert('Finish '+running+' first. Its timer is still running.');return}
 if(done(k)&&locked(k)){alert('Complete the other paper of this mock to unlock the score and commentary.');return}
 if(!state(k)){delete opts().timer;updateTimer();let now=Date.now();store.sets[k]={start:now,end:now+bank[k].length*80000,answers:{},flags:{},unsure:{},first:{},at:{},idx:0};save()}
 clearView();week=(days.find(d=>d.sets.includes(k))||planDays.find(d=>d.sets.includes(k))).week;active=k;review=done(k);idx=review?pos:state(k).idx;
 if(paperFrozen(k)){pausedPaper(k);return}
 draw();if(!review){interval=setInterval(clock,500);clock()}
}
function clock(){if(!active||review||paperFrozen(active))return;let secs=due(active);if(secs<=0){const k=active;closePaper(k);afterPaper(k);return}let pp=document.getElementById('livePace');if(pp)pp.textContent=pacing(active);let t=document.getElementById('clock');if(t){t.textContent=mmss(secs);t.classList.toggle('hot',secs<=120)}}
function jump(j){if(!active||paperFrozen(active)||j<0||j>=bank[active].length)return;idx=j;if(!review){state(active).idx=j;save()}draw();window.scrollTo(0,0)}
function choose(j){if(!active||review||paperFrozen(active))return;if(due(active)<=0){clock();return}let s=state(active);if(s.first[idx]===undefined){s.first[idx]=j;(s.at??={})[idx]=workingSeconds(s)}s.answers[idx]=j;save();draw()}
function flag(){if(!active||review||paperFrozen(active))return;if(due(active)<=0)return clock();let s=state(active);s.flags[idx]=!s.flags[idx];s.unsure[idx]=true;save();draw()}
function submit(){if(!active||review||paperFrozen(active))return;if(due(active)<=0)return clock();let k=active,n=bank[k].length-Object.keys(state(k).answers).length;if(!confirm('Submit '+k+' with '+n+' unanswered? Answers will be locked.'))return;resultScope='all';closePaper(k);afterPaper(k)}
function question(q){
 let pics=q.images?'<div class="pics">'+q.images.map((v,i)=>'<figure onclick="this.classList.toggle(\'big\')"><img alt="'+html(q.caps[i])+'" src="'+window.PHOTOS[v]+'"><figcaption>'+html(q.caps[i])+'</figcaption></figure>').join('')+'</div>':'';
 return pics+'<p class="stem">'+html(q.s)+'</p>'+(q.table?'<table>'+q.table.map((r,j)=>'<tr>'+r.map(cell=>j?'<td>'+html(cell)+'</td>':'<th>'+html(cell)+'</th>').join('')+'</tr>').join('')+'</table>':'');
}
function draw(){
 if(paperFrozen(active))return pausedPaper(active);
 let k=active,s=state(k),qs=bank[k],n=qs.length,q=qs[idx],v=s.answers[idx],flagged=s.flags[idx],doneN=Object.keys(s.answers).length,rr=review;
 let grid=qs.map((o,j)=>'<button class="'+(rr?(s.answers[j]===o.k?'correct':'miss'):(s.answers[j]!==undefined?'sel':''))+(s.flags[j]?' flagged':'')+(j===idx?' current':'')+'" onclick="jump('+j+')">'+(j+1)+'</button>').join('');
 app.innerHTML='<div class="paper"><div class="row nav"><b>'+k+' &nbsp; '+(idx+1)+' / '+n+'</b><div class="timer" id="clock">'+(rr?'Review':mmss(Math.max(0,due(k))))+'</div>'+(rr?'<button onclick="results()">Results</button>':'<button id="pausePaper" class="pauseBtn" onclick="pausePaper()">Pause</button><button class="'+(flagged?'tag':'')+'" onclick="flag()">'+(flagged?'Flagged ✓':'Flag')+'</button>')+'</div><div class="sub">'+(rr?html(q.id)+(q.es?' · ES '+q.es:'')+' · '+data.names[q.dom-1]:doneN+' answered · '+(n-doneN)+' blank · '+Object.values(s.flags).filter(Boolean).length+' flagged')+'</div>'+(rr?'':'<div class="pace" id="livePace">'+pacing(k)+'</div>')+'<div class="card">'+question(q)+
 '<div class="choices">'+q.o.map((t,j)=>'<button '+(rr?'tabindex="-1"':'onclick="choose('+j+')"')+' class="'+(rr?(j===q.k?'correct':j===v?'miss':''):j===v?'sel':'')+'"><b>'+L[j]+'</b><span>'+html(t)+(rr&&j===v?'  · Your choice':'')+'</span></button>').join('')+'</div>'+
 (rr?'<div class="eyebrow">Best answer '+L[q.k]+' &nbsp; / &nbsp; '+(v===undefined?'Unanswered':v===q.k?'Correct':'Review')+'</div><p class="why">'+html(q.a)+'</p>'+answerLinks(q)+'<label>Reason for review <select onchange="store.errors[qid()]=this.value;(opts().reason??={})[qid()]=this.value;save()">'+['Choose','Knowledge','Misread','Close options','Image or data','Time','Changed answer'].map(t=>'<option '+(store.errors[q.id]===t?'selected':'')+'>'+t+'</option>').join('')+'</select></label>'+shortNote('rule'+q.id,'Which finding makes the closest rival lose?','What would reverse the decision?',1):'')+'</div>'+
 '<div class="row"><button '+(idx?'':'disabled')+' onclick="jump(idx-1)">Previous</button>'+(rr?'<button onclick="nextRisk()">Next error or guess</button>':'<button onclick="nextBlank()">Next blank</button><button onclick="nextWhere(i=>state(active).flags[i])">Next flag</button>')+'<button class="main" '+(idx+1===n?'disabled':'')+' onclick="jump(idx+1)">Next</button></div><details '+(idx+1===n?'open':'')+'><summary>Question navigator · amber line marks flags</summary><div class="grid" style="margin-top:10px">'+grid+'</div></details>'+(rr?'':'<button onclick="submit()">Submit paper</button>')+'</div>'
}
function qid(){return bank[active][idx].id}
function nextWhere(test){for(let j=1;j<=bank[active].length;j++){let t=(j+idx)%bank[active].length;if(test(t)){jump(t);return}}alert('No matching items in this set.')}
function nextRisk(){nextWhere(i=>risky(active,i))}
function nextBlank(){nextWhere(i=>state(active).answers[i]===undefined)}
let resultScope='all';function scopeFilter(s){resultScope=s;results()}
function results(){
 nav('results');if(location.hash!=='#results')history.replaceState(null,'','#results');
 clearView();refresh();let keys=doneKeys(),counts=data.names.map(()=>[0,0,0]),mistakes=[],tags={};
 let observed=keys.filter(k=>k.startsWith('M')||k.startsWith('X')||k==='A');
 if(resultScope==='recent')observed=observed.slice(-2);
 if(resultScope==='mocks')observed=observed.filter(k=>k.startsWith('M'));
 if(resultScope==='all')observed=keys;
 let stats=keys.map(k=>{
  let s=state(k),qs=bank[k],right=score(k),trios=[],loss=0,gain=0,un=0;
  qs.forEach((q,i)=>{let c=counts[q.dom-1],v=s.answers[i];if(observed.includes(k)){c[0]++;if(v===q.k)c[1]++;else if(!s.unsure[i]&&v!==undefined)c[2]++;}if(v===undefined)un++;
   if(s.first[i]===q.k&&v!==q.k)loss++;if(s.first[i]!==q.k&&v===q.k)gain++;
   if(observed.includes(k)&&risky(k,i)){let tag=store.errors[q.id]||'Unclassified';tags[tag]=(tags[tag]||0)+1;if(tag!=='Resolved')mistakes.push([k,i,q.id])}});
  if(qs.length>=60)for(let j=0;j<qs.length;j+=30)trios.push(qs.slice(j,j+30).filter((q,i)=>s.answers[j+i]===q.k).length);
  return '<tr><td><button class="mini" onclick="openSet(\''+k+'\')">'+k+'</button></td><td>'+right+'/'+qs.length+'</td><td>'+un+'</td><td>'+(trios.join(' / ')||'–')+'</td><td>+'+gain+' / −'+loss+'</td><td>'+mmss(workingSeconds(s))+(s.pauseCount?' · paused ×'+s.pauseCount:'')+'</td></tr>'
 }).join('');
 const mocks=['M1','M2'].filter(k=>done(k+'A')&&done(k+'B')).map(k=>k+' &nbsp; '+(score(k+'A')+score(k+'B'))+'/180').join(' &nbsp; · &nbsp; ');
 window.retryList=mistakes;app.innerHTML='<div class="row"><h1>Review &amp; progress</h1><a class="btn" href="#settings">Backup &amp; restore</a></div>'+queueCard()+mockReport()+recurring()+atlasSummary()+priorities()+'<details><summary>All collections and practice history</summary>'+allStats()+'</details><h2 class="sep">Timed sets and retests</h2><p class="stats">'+mocks+'</p><p>Each set contributes once. A correct guess still needs review. A full mock appears after both papers have been submitted.</p><div class="card scroll"><h2>Domains by marks lost</h2><div class="grid">'+[['all','All sets'],['recent','Last two mixed papers or sets'],['mocks','Full mocks']].map(pair=>'<button class="mini '+(resultScope===pair[0]?'sel':'')+'" onclick="scopeFilter(\''+pair[0]+'\')">'+pair[1]+'</button>').join('')+'</div><p class="sub">'+(observed.length?'Included sets · '+observed.join(', '):'No eligible sets completed yet.')+'</p><p class="sub">The final column counts wrong, unflagged answers. A small sample can be misleading. Look for a recurring decision after at least 15 attempts.</p><table><tr><th>Domain</th><th>Correct</th><th>Lost</th><th>Unflagged misses</th></tr>'+counts.map((v,i)=>[...v,i]).filter(z=>z[0]).sort((a,b)=>(b[0]-b[1])-(a[0]-a[1])).map(([n,c,u,j])=>'<tr><td>'+data.names[j]+'</td><td>'+c+'/'+n+'</td><td>'+(n-c)+'</td><td>'+u+'</td></tr>').join('')+'</table></div><div class="card"><h2>Submitted sets</h2><p class="sub">Select a set to inspect its answers. The 30s column shows correct answers in each consecutive group of 30. Changes show marks gained and lost by switching answers.</p><div style="overflow:auto"><table><tr><th>Set</th><th>Score</th><th>Blank</th><th>30s</th><th>Changes</th><th>Time</th></tr>'+stats+'</table></div></div>'+
 '<div class="card"><h2>Missed or uncertain · '+mistakes.length+'</h2><p class="sub">'+Object.entries(tags).map(([x,n])=>html(x)+' '+n).join(' · ')+'</p><p>Choose a question to retry before viewing its explanation. Explain it unaided at both delayed checks to clear it. Your original score stays on record.</p><div class="grid">'+mistakes.map(([k,i,id],j)=>'<button class="mini" onclick="retry('+j+')">'+k+' · '+(i+1)+'</button>').join('')+'</div></div><div class="row"><button onclick="backup()">Save progress file</button><label>Restore progress <input type="file" accept=".json" onchange="restore(this)"></label></div>';
}
function retry(j){drill(1,'one',window.retryList[j][2])}
function allStats(){
 let total=questions.filter(q=>record(q.id).attempts),flags=questions.filter(q=>record(q.id).flag).length;
 return `<div class="row"><h1>Study progress</h1><a class="btn" href="#settings">Backup &amp; restore</a></div><section class="card"><div class="row"><h2>All collections</h2><button class="main" onclick="reviewFree()">Review errors and flags</button></div><p class="sub">${count(total.length)} attempted · ${count(flags)} flagged · ${count(questions.length)} available. Timed sets and untimed practice share the same question history.</p><div class="scroll"><table><tr><th>Source</th><th>Attempted</th><th>First correct</th><th>Latest correct</th><th>Flagged</th></tr>${Object.keys(books).map(b=>{const pool=questions.filter(q=>q.book===b),seen=pool.filter(q=>record(q.id).attempts);return '<tr><td><a href="#quiz/'+b+'">'+books[b]+'</a></td><td>'+seen.length+' / '+pool.length+'</td><td>'+seen.filter(q=>record(q.id).first===L[q.k]).length+'</td><td>'+seen.filter(q=>record(q.id).last===L[q.k]).length+'</td><td>'+pool.filter(q=>record(q.id).flag).length+'</td></tr>'}).join('')}</table></div></section>`
}

function pageURL(file,n=1){return '#reader/'+file+'/'+n}
function docRow(file){
 const d=library[file];return `<div class="row listing"><div><strong>${html(d.name)}</strong><span class="sub">${d.offset?'Original pp. '+(d.offset+1)+'–'+(d.offset+d.n):d.n+' pages'} · ${(d.bytes/1048576).toFixed(1)} MB</span></div><div class="grid"><a class="btn mini" href="${pageURL(file,study.notes[file]||1)}">${study.notes[file]?'Resume':'Read'}</a><a class="btn mini" target="_blank" rel="noopener" href="${file}">PDF ↗</a><a class="btn mini" href="${file}" download>Download</a></div></div>`
}
function resources(){
 app.innerHTML=`<div class="over">F Pros · ${Object.keys(library).length} PDFs</div><h1>Revision library</h1><p>Original books contain answers and future mock questions. Use the day’s targeted reading links first. The historical volumes use consecutive page numbers across both files.</p><input type="search" placeholder="Find a book or case" id="findBook" aria-label="Find a book"><div id="shelves"></div>`;
 const update=()=>{let value=document.getElementById('findBook').value.toLowerCase();let list=Object.keys(library).filter(f=>(f+' '+library[f].name+' '+library[f].group).toLowerCase().includes(value));
 document.getElementById('shelves').innerHTML=Array.from(new Set(list.map(f=>library[f].group))).map(group=>`<section class="card library-group"><h2>${group}</h2>${list.filter(f=>library[f].group===group).map(docRow).join('')}</section>${todayIndex>=43&&!after?'</details>':''}`).join('')||'<p>No documents matched.</p>'};
 document.getElementById('findBook').oninput=update;update()
}
let pagesPromise,pdfEngine,activePDF,pdfName,lastSearch='',textView=false;
function loadText(){
 if(!pagesPromise)pagesPromise=new Promise((resolve,reject)=>{
  const el=document.createElement('script');el.src='pages.js?v=1212pause1';el.onload=()=>resolve(window.PAGES);el.onerror=()=>{pagesPromise=null;reject(Error('Text index unavailable'))};document.head.append(el)
 });
 return pagesPromise
}
function originalFile(f){return f.startsWith('book1-')||f.startsWith('book2-')?'combined-sba.pdf':f}
function pdfPage(f,n){
 if(f==='book2-questions.pdf'&&n>235)return 912+n-235;
 if(f==='book2-answers.pdf'&&n>208)return 915+n-208;
 return ({'book1-answers.pdf':244,'book2-questions.pdf':469,'book2-answers.pdf':704}[f]||0)+n}
function openPage(f,n){
 let v=Number(n)||1;
 if(f.startsWith('historical-')){
  if(v>137){go('reader/historical-2.pdf/'+Math.min(136,v-137));return}
  f='historical-1.pdf';
 }
 go('reader/'+f+'/'+Math.max(1,Math.min(library[f].n,Math.round(v))))
}
function reader(f,n){
 const d=library[f];n=Math.min(d.n,Math.max(1,Math.floor(n)));let orig=n+d.offset,maximum=f.startsWith('historical-')?273:d.n;
 study.notes[f]=n;study.last=[f,n];save();
 const chapters=d.toc.filter(t=>t[2]>0&&t[2]<=d.n).map(([depth,title,v])=>`<option value="${v+d.offset}">${depth>1?' · ':''}${html(title)} · p. ${v+d.offset}</option>`).join('');
 app.innerHTML=`<div class="row"><h2>Chapter reader</h2><a href="#library">PDF library →</a></div>
 <div class="inputs"><label>Book<select id="bookChoice" onchange="go('reader/'+this.value+'/'+(study.notes[this.value]||1))">${optionList(Object.fromEntries(Object.entries(library).map(([k,s])=>[k,s.name])),f)}</select></label>
 ${chapters?`<label>Contents<select onchange="if(this.value)openPage('${f}',this.value)"><option value="">Go to chapter…</option>${chapters}</select></label>`:''}</div>
 <div class="reader-top"><input style="flex:1;min-width:140px" id="lookup" type="search" placeholder="Search pages, e.g. porcelain fracture" aria-label="Search text" value="${html(lastSearch)}"><button onclick="searchPages('${f}')">This book</button><button onclick="searchPages('')">All books</button></div>
 <div class="results" id="hits"></div>
 <div class="row nav"><div class="reader-top"><button aria-label="Previous page" onclick="openPage('${f}',${orig-1})" ${orig<=1?'disabled':''}>←</button><input type="number" id="pageNum" value="${orig}" aria-label="Page" min="1" max="${maximum}" onchange="openPage('${f}',this.value)"><span>/ ${maximum}</span><button aria-label="Next page" onclick="openPage('${f}',${orig+1})" ${orig>=maximum?'disabled':''}>→</button></div>
 <div class="grid"><button class="mini" onclick="textView=!textView;route()">${textView?'Original page':'Text view'}</button><button class="mini" onclick="document.querySelector('.sheet').classList.toggle('zoom')">Zoom</button><a class="btn mini" href="${f}#page=${n}" target="_blank" rel="noopener">PDF ↗</a></div></div>
 <div class="sheet" id="pageCanvas" aria-live="polite">Loading page ${orig}…</div>
 <div class="row"><button onclick="openPage('${f}',${orig-1})" ${orig<=1?'disabled':''}>Previous</button><span class="sub">Page ${orig} of ${maximum}</span><button onclick="openPage('${f}',${orig+1})" ${orig>=maximum?'disabled':''}>Next</button></div>
 <label class="field sep">My notes for p. ${orig}<textarea id="personal" rows="3" placeholder="What finding changes the decision?"></textarea></label>`;
 study.memo=study.memo||{};let memo=document.getElementById('personal');memo.value=study.memo[f+'@'+n]||'';
 memo.oninput=()=>{study.memo[f+'@'+n]=memo.value;save()};
 document.getElementById('lookup').onkeydown=e=>{if(e.key==='Enter')searchPages('')};
 renderPage(f,n,document.getElementById('pageCanvas'))
}
async function renderPage(f,n,el){
 if(textView||location.protocol==='file:')return showText(f,n,el,!textView);
 try{
  const pdf=await (pdfEngine??=import('./pdf-engine.js'));
  pdf.GlobalWorkerOptions.workerSrc=new URL('./pdf-worker.js',location.href).href;
  if(!el.isConnected)return;
  if(!activePDF||pdfName!==f){
   if(activePDF)activePDF.destroy().catch(()=>{});
   pdfName=f;activePDF=pdf.getDocument({url:new URL(f,location.href).href,useSystemFonts:true,useWasm:false,isEvalSupported:false,disableRange:true})
  }
  const doc=await activePDF.promise;
  if(!el.isConnected)return;
  const page=await doc.getPage(n);
  const w=page.getViewport({scale:1}).width;
  const v=page.getViewport({scale:Math.min(3,Math.max(1300,el.clientWidth*1.55)/w)});
  const canvas=document.createElement('canvas');canvas.width=Math.ceil(v.width);canvas.height=Math.ceil(v.height);canvas.setAttribute('aria-label',library[f].name+' page '+n);
  await page.render({canvasContext:canvas.getContext('2d'),viewport:v}).promise;
  if(el.isConnected)el.replaceChildren(canvas);
  page.cleanup()
 }catch(e){
  if(el.isConnected){console.warn('PDF view:',e);activePDF=null;await showText(f,n,el,true)}
 }
}
async function showText(f,n,el,failed){
 let msg=failed?'Open the PDF to see the original layout, tables and images.':'Text view follows the PDF extraction order. Use Original page for figures and tables.';
 el.innerHTML=`<p class="notice">${msg} <a href="${f}#page=${n}" target="_blank" rel="noopener">Open PDF ↗</a></p>`;
 try{
  let t=(await loadText())[originalFile(f)][pdfPage(f,n)-1];
  el.insertAdjacentHTML('beforeend','<div class="pageText">'+html(t||'Image page. Open the PDF to view it.')+'</div>')
 }catch(e){el.insertAdjacentHTML('beforeend','<p>Text index unavailable. Check pages.js or reconnect.</p>')}
}
async function searchPages(f){
 const hits=document.getElementById('hits');lastSearch=document.getElementById('lookup').value.trim();
 if(!lastSearch){hits.innerHTML='';return}
 hits.innerHTML='Searching…';
 try{
  const terms=lastSearch.toLowerCase().split(/\s+/);const pages=await loadText(),list=[];
  for(let file of f?[f]:Object.keys(pages)){
   const doc=library[file];
   for(let n=1;n<=doc.n;n++){
    const txt=pages[originalFile(file)][pdfPage(file,n)-1]?.replace(/\s+/g,' ')||'';
    const low=txt.toLowerCase();if(!terms.every(t=>low.includes(t)))continue;
    const pos=Math.max(0,low.indexOf(terms[0])-45);list.push(`<div class="listing"><a href="${pageURL(file,n)}"><strong>${html(doc.name)} · p. ${n+doc.offset}</strong></a><div class="sub">${html(txt.slice(pos,pos+160))}…</div></div>`)
   }
  }
  let show=to=>{hits.innerHTML=`<div class="row"><b>${count(list.length)} matching pages</b><button id="dismiss" class="mini">Close</button></div>`+list.slice(0,to).join('')+(list.length>to?'<button id="moreHits">Show more</button>':'');hits.querySelector('#dismiss').onclick=()=>{hits.innerHTML='';lastSearch='';document.querySelector('#lookup').value=''};if(list.length>to)hits.querySelector('#moreHits').onclick=()=>show(to+30)};
  show(30)
 }catch(e){hits.textContent='The index could not be opened. Check pages.js and your offline download.'}
}

function settings(){
 app.innerHTML=`<div class="over">Study tools</div><h1>Offline &amp; backups</h1>${activityStrip()}
 <section class="card"><h2>Save the website on this device</h2><p>On GitHub Pages, save the full collection including all PDFs, search data and images. Keep this tab open until the check finishes. Reopen the same address and browser when offline.</p><button class="main" id="downloadAll" onclick="cacheAll()">Save for offline use</button> <span id="cacheState" role="status"></span><div class="bar"><i id="savedBar" style="width:0%"></i></div><p class="sub">Allow about 90 MB. Your browser may clear saved files if storage runs low. Export your progress regularly.</p></section>
 <section class="card"><h2>Move progress between devices</h2><p>Answers, flags, notes and timed scores are stored in this browser. Use the progress file when switching between your computer and your phone. The import also accepts the November F Pros website and the 47-day standalone calendar.</p><button onclick="backup()">Export progress</button><p class="sub">Choose a saved JSON file to restore.</p><input type="file" accept=".json" onchange="restore(this)" aria-label="Restore progress"></section>
 <section class="card"><h2>Exam timing</h2><p>Allow 120 minutes per 90-question paper. Aim for Q30 by 36 minutes, Q60 by 72 and Q90 by 108. Use the remaining 12 minutes for review. Answer every question.</p><a href="plan.pdf" target="_blank" rel="noopener">Open the 47-day study guide ↗</a></section>`
}
function backup(){
 const url=URL.createObjectURL(new Blob([JSON.stringify({version:'FPros-20261212',store,study})],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='FPros-progress-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
}
function validatePlan(s){
 if(s?.coach){
  const x=s.coach;
  if(x.parkedRecall){let {ids,turn,pick}=x.parkedRecall;
   if(!Array.isArray(ids)||!ids.every(id=>scheduled.has(id))||!Number.isInteger(turn)||!ids[turn]||pick!==null&&(!Number.isInteger(pick)||!L[pick]))throw Error()
  }
  if(typeof x!=='object'||Array.isArray(x))throw Error();
  for(let [id,r] of Object.entries(x.tries||{}))if(!scheduled.has(id)||![1,2].includes(r.stage)||!Number.isFinite(r.failed)||!/^\d{4}-\d{2}-\d{2}$/.test(r.next)||!Number.isFinite(Date.parse(r.next)))throw Error();
 }
 if(!s||!s.ticks||!s.errors||typeof s.sets!=='object')throw Error();
 for(const [k,z] of Object.entries(s.sets)){
  if(!Object.hasOwn(bank,k)||!z.answers||!z.flags||!z.unsure||!z.first||!Number.isFinite(z.end)||!Number.isFinite(z.start)||!Number.isInteger(z.idx)||!bank[k][z.idx])throw Error();
  if(z.pausedAt!=null&&(!Number.isFinite(z.pausedAt)||z.done||z.end<=z.pausedAt))throw Error();
  if(z.breakMs!=null&&!Number.isFinite(z.breakMs)||z.pauseCount!=null&&(!Number.isSafeInteger(z.pauseCount)||z.pauseCount<0))throw Error();
  for(const [i,v] of Object.entries(z.answers))if(!bank[k][i]||!Number.isInteger(v)||!L[v])throw Error()
 }
 if(!Object.values(s.errors).every(v=>['Choose','Knowledge','Misread','Close options','Image or data','Time','Changed answer','Resolved'].includes(v)))throw Error()
}
function checkedStudy(x){
 if(typeof x?.records!=='object'||!x.records)throw Error();
 const records={};
 for(let [id,r] of Object.entries(x.records)){
  if(!index.has(id))continue;
  if(!Number.isInteger(r.attempts??0)||r.attempts<0||r.last&&!/^[A-E]$/.test(r.last))throw Error();
  records[id]={attempts:r.attempts||0,flag:!!r.flag,first:r.first,last:r.last}
 }
 const notes={};for(const [f,n] of Object.entries(x.notes||{}))if(library[f]&&Number.isInteger(n)&&n>=1&&n<=library[f].n)notes[f]=n;
 const cur=x.current;if(cur&&(!Array.isArray(cur.ids)||!cur.ids.every(id=>index.has(id))||!cur.ids[cur.idx]||!cur.choice||!cur.checked))throw Error();
 return {records,notes,memo:x.memo||{},current:cur||null}
}
async function restore(input){
 try{
  let v=JSON.parse(await input.files[0].text()),nextStudy=study,nextStore=store,kind;
  if(v.version==='FPros-20261212'){validatePlan(v.store);nextStudy=checkedStudy(v.study);nextStore=v.store;kind='the entire study record'}
  else if(v.version===storageKey){validatePlan(v.store);nextStore=v.store;kind='the timed calendar'}
  else if(/^2026-11-28-r/.test(v.version)){const old=checkedStudy(v);nextStudy={...study,records:{...old.records,...study.records}};kind='missing November question records'}
  else throw Error();
  if(confirm('Restore '+kind+' from this file? Export current progress first if you need a copy.')){
   study=nextStudy;store=nextStore;applySchedule();refresh();syncResults();go('results')
  }
 }catch(e){alert('Choose a valid F Pros progress JSON file. The selected file could not be verified.')}
 input.value=''
}
if('serviceWorker' in navigator&&['https:','http:'].includes(location.protocol)){
 navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{})
}
async function cacheAll(){
 const status=document.getElementById('cacheState'),button=document.getElementById('downloadAll'),bar=document.getElementById('savedBar');
 if(!('serviceWorker' in navigator)||!window.caches||location.protocol==='file:'){status.textContent='Open the HTTPS GitHub Pages site to save offline.';return}
 button.disabled=true;
 try{
  const reg=await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('Service worker unavailable')),18000))]);
  const port=new MessageChannel();
  status.textContent='Preparing files…';
  port.port1.onmessage=({data:m})=>{
   if(m.error){status.textContent='Could not save '+m.error+'. Check storage or reconnect and retry.';button.disabled=false;return}
   bar.style.width=(100*m.i/m.n)+'%';status.textContent=m.i===m.n?'Ready offline · '+m.n+' files verified':m.i+' / '+m.n+' saved';button.disabled=m.i!==m.n
  };
  reg.active.postMessage({type:'save'},[port.port2])
 }catch(e){status.textContent='Offline saving needs HTTPS. Check sw.js, then reload and retry.';button.disabled=false}
}

const caseList=[["01.01", "How do bisphosphonates influence dental treatment?", "historical-1", 5], ["01.02", "What is the correct approach to suspected medication-related osteonecrosis?", "historical-1", 5], ["01.03", "How do INR and warfarin alter extraction planning?", "historical-1", 6], ["01.05", "Which interactions matter when treating denture stomatitis in a patient taking warfarin?", "historical-1", 8], ["01.06", "What is the dental relevance of diabetes?", "historical-1", 10], ["01.07", "How should HIV status influence dental care?", "historical-1", 10], ["01.08", "How should periodontal severity be documented before definitive prosthodontics?", "historical-1", 11], ["01.10", "How is necrotising periodontal disease recognised and managed?", "historical-1", 13], ["01.11", "What are the important causes of drug-induced gingival enlargement?", "historical-1", 13], ["01.13", "What are key gingival recession classifications and management decisions?", "historical-1", 16], ["01.14", "What is the immediate response to suspected anaphylaxis in dental practice?", "historical-1", 16], ["01.16", "How should chest pain suggestive of angina or acute coronary syndrome be managed?", "historical-1", 18], ["01.17", "How do you distinguish syncope from local-anaesthetic toxicity or anaphylaxis?", "historical-1", 20], ["01.18", "Which ibuprofen contraindications and interactions are important?", "historical-1", 20], ["01.20", "How do Parkinson disease and frailty affect prosthodontic design?", "historical-1", 22], ["01.22", "How does cancer therapy alter oral rehabilitation?", "historical-1", 23], ["01.25", "What is the prosthodontic significance of salivary physiology?", "historical-1", 24], ["01.26", "How do you appraise a clinical paper without relying only on its p value?", "historical-1", 27], ["01.29", "What is the best structure for a comprehensive clinical case summary?", "historical-1", 31], ["02.01", "When are bitewings preferable to periapicals for caries?", "historical-1", 34], ["02.02", "When is CBCT justified in prosthodontic planning?", "historical-1", 34], ["02.04", "How do CBCT and medical CT differ?", "historical-1", 37], ["02.06", "How should a CBCT near an impacted mandibular third molar be interpreted?", "historical-1", 40], ["02.08", "How are unusual sinus radiopacities approached?", "historical-1", 40], ["02.09", "How do you choose and interpret tooth sensibility tests?", "historical-1", 42], ["03.01", "How should congenitally absent lateral incisors be managed?", "historical-1", 48], ["03.02", "When is a shortened dental arch a reasonable endpoint?", "historical-1", 48], ["03.03", "How do you manage supraeruption and tilting before space replacement?", "historical-1", 50], ["03.04", "How should severe hypodontia treatment be sequenced?", "historical-1", 50], ["03.07", "How do patient resources and maintenance capability change the plan?", "historical-1", 54], ["03.11", "What makes a distinction-level treatment-planning answer?", "historical-1", 55], ["03.12", "How do consent, safeguarding and professional governance affect case planning?", "historical-1", 57], ["04.01", "How should an enamel white-spot lesion be assessed?", "historical-1", 58], ["04.04", "How are deep carious lesions managed to preserve vitality?", "historical-1", 60], ["04.05", "What should be included in a caries-risk assessment?", "historical-1", 61], ["04.07", "How are incipient proximal caries lesions treated?", "historical-1", 63], ["04.08", "How is dentine hypersensitivity differentiated and treated?", "historical-1", 63], ["04.09", "Why are systemic antibiotics not routine adjuncts for periodontitis?", "historical-1", 64], ["04.10", "When do local antimicrobials have a role?", "historical-1", 64], ["04.12", "Which risk factors increase cervical/root caries in older adults?", "historical-1", 65], ["05.01", "What differentiates a cracked tooth from a vertical root fracture?", "historical-1", 67], ["05.04", "What is the ferrule effect and what is the clinical caveat?", "historical-1", 71], ["05.05", "Does a root-filled tooth automatically need a post?", "historical-1", 73], ["05.07", "What causes repeated post/core debonding?", "historical-1", 73], ["05.08", "How is a failed root post removed conservatively?", "historical-1", 75], ["05.09", "What are signs of a post-related vertical root fracture?", "historical-1", 75], ["05.10", "What should be checked when a crown margin is subgingival?", "historical-1", 75], ["05.11", "What are the key design principles of a resin-bonded bridge?", "historical-1", 76], ["05.14", "How is a metal RBB retainer conditioned?", "historical-1", 80], ["05.15", "When is an RBB preferable to a conventional bridge?", "historical-1", 81], ["05.16", "What are the limitations of distal cantilever fixed bridges?", "historical-1", 81], ["05.17", "How should a failing long-span bridge be assessed?", "historical-1", 84], ["05.20", "What causes porcelain chipping on a metal–ceramic bridge?", "historical-1", 85], ["05.23", "What is the relationship between occlusal guidance and restoration survival?", "historical-1", 86], ["05.24", "What is the significance of ICP–RCP discrepancy?", "historical-1", 86], ["05.25", "When is a conformative versus reorganised approach indicated?", "historical-1", 87], ["05.26", "What are the clinical steps of a facebow transfer?", "historical-1", 87], ["05.27", "Which features of a semi-adjustable articulator may be adjusted?", "historical-1", 87], ["05.28", "What are major considerations in selecting bridge abutments?", "historical-1", 88], ["05.29", "When does an endo–perio lesion require extraction rather than splinting?", "historical-1", 88], ["05.30", "What is the approach to a dark tooth with a well-functioning post and crown?", "historical-1", 88], ["05.31", "What are the causes of anterior open bite relevant to restorative planning?", "historical-1", 90], ["05.32", "When do lateral occlusal interferences damage a restoration?", "historical-1", 90], ["05.33", "How do you classify an endo–periodontal lesion?", "historical-1", 92], ["05.34", "How do you manage persistent apical pathology under an existing post?", "historical-1", 92], ["06.01", "What is the difference between retention, support and stability?", "historical-1", 94], ["06.03", "How does mandibular ridge resorption alter complete denture prognosis?", "historical-1", 96], ["06.05", "How should a painful new denture be assessed?", "historical-1", 96], ["06.06", "What is the neutral zone / piezographic technique?", "historical-1", 98], ["06.07", "When is a flabby ridge impression technique required?", "historical-1", 98], ["06.08", "What is the rationale for the altered cast technique?", "historical-1", 98], ["06.09", "How does an RPI assembly control distal-extension movement?", "historical-1", 99], ["06.10", "How does Kennedy classification help RPD design?", "historical-1", 101], ["06.11", "What are key design priorities for a free-end saddle RPD?", "historical-1", 101], ["06.14", "What is combination syndrome?", "historical-1", 105], ["06.16", "How can combination syndrome be prevented or managed?", "historical-1", 107], ["06.17", "What distinguishes a copy denture from a duplicate denture?", "historical-1", 107], ["06.19", "Outline the practical stages of making a copy denture.", "historical-1", 108], ["06.21", "How are complete dentures adapted for frail elderly or care-home residents?", "historical-1", 109], ["06.22", "How can denture-related gagging be addressed?", "historical-1", 109], ["06.23", "What are causes of denture-associated angular cheilitis?", "historical-1", 109], ["06.27", "What is an onlay denture and when might it be useful?", "historical-1", 111], ["07.01", "What must be assessed before implant placement?", "historical-1", 113], ["07.02", "What makes an anterior implant aesthetically high-risk?", "historical-1", 113], ["07.05", "How is a missing lateral incisor space assessed for implant restoration?", "historical-1", 117], ["07.06", "What differentiates peri-implant mucositis from peri-implantitis?", "historical-1", 117], ["07.08", "What is the recommended sequence for peri-implantitis management?", "historical-1", 120], ["07.10", "Screw-retained versus cement-retained implant prosthesis?", "historical-1", 121], ["07.11", "What causes repeated implant screw loosening?", "historical-1", 121], ["07.12", "How are implant complications classified?", "historical-1", 123], ["07.13", "What is the evidence-based role of two-implant mandibular overdentures?", "historical-1", 123], ["07.14", "Compare common implant overdenture attachments.", "historical-1", 125], ["07.17", "What is special about maxillary implant overdenture planning?", "historical-1", 128], ["07.18", "What is the difference between immediate placement and immediate loading?", "historical-1", 128], ["07.20", "When is bone augmentation justified?", "historical-1", 130], ["07.21", "How do periodontal disease and smoking alter implant prognosis?", "historical-1", 130], ["07.22", "How should implant occlusion be planned?", "historical-1", 132], ["07.23", "How is an implant restored in a narrow/concave anterior site?", "historical-1", 132], ["07.25", "Which abutment types can be selected for implant restorations?", "historical-1", 133], ["08.01", "How are common TMD presentations separated?", "historical-1", 135], ["08.03", "What is first-line management for most painful TMD?", "historical-1", 137], ["08.04", "What are the features of a Michigan stabilisation appliance?", "historical-1", 137], ["08.05", "What mechanisms might explain splint benefit?", "historical-2", 1], ["08.07", "How can trigeminal neuralgia be distinguished from TMD pain?", "historical-2", 1], ["08.08", "Which TMJ anatomy is most often examined?", "historical-2", 2], ["08.09", "What TMD features warrant investigation or referral?", "historical-2", 2], ["09.01", "How are erosion, attrition and abrasion differentiated?", "historical-2", 5], ["09.02", "What questions distinguish dietary acid exposure from reflux?", "historical-2", 5], ["09.03", "How is tooth wear severity documented?", "historical-2", 5], ["09.05", "What is dentoalveolar compensation?", "historical-2", 11], ["09.06", "What is the Dahl concept?", "historical-2", 11], ["09.09", "How is OVD determined in a worn dentition?", "historical-2", 13], ["09.10", "What alternatives create space for anterior restorations?", "historical-2", 15], ["09.11", "How should severe localised anterior tooth wear be treated?", "historical-2", 17], ["09.12", "How should generalised severe wear be approached?", "historical-2", 17], ["09.14", "What is the role of the shortened dental arch in worn dentitions?", "historical-2", 19], ["10.01", "How is fluorosis distinguished from early caries and AI?", "historical-2", 20], ["10.02", "What are the major amelogenesis imperfecta phenotypes?", "historical-2", 20], ["10.04", "How does dentinogenesis imperfecta differ from AI?", "historical-2", 23], ["10.05", "How should a single dark non-vital incisor be treated?", "historical-2", 25], ["10.07", "How should shade selection be performed?", "historical-2", 25], ["10.09", "When is intraoral ceramic repair preferable to remake?", "historical-2", 26], ["11.01", "How does porcelain bond to a metal framework?", "historical-2", 30], ["11.03", "What mechanical factors favour ceramic chipping?", "historical-2", 30], ["11.04", "What properties matter when selecting zirconia?", "historical-2", 31], ["11.06", "How do filler loading and particle size affect composite?", "historical-2", 33], ["11.07", "What is the C-factor in composite?", "historical-2", 33], ["11.08", "How does dentine bonding work?", "historical-2", 33], ["11.10", "Why is bonding to sclerotic dentine difficult?", "historical-2", 34], ["11.12", "What are common composite restoration evaluation criteria?", "historical-2", 35], ["11.13", "Why does high-copper amalgam creep less?", "historical-2", 35], ["11.14", "What is the significance of ceramic core and CAD/CAM choices?", "historical-2", 35], ["11.16", "How is a resilient silicone denture liner maintained?", "historical-2", 37], ["12.01", "What advice should be given immediately after avulsion of a permanent tooth?", "historical-2", 41], ["12.04", "How do trauma management decisions differ for a root fracture?", "historical-2", 43], ["12.06", "How is complicated crown fracture with pulp exposure managed?", "historical-2", 44], ["12.07", "How is an uncomplicated crown fracture managed?", "historical-2", 44], ["12.09", "How are internal and inflammatory external resorption managed?", "historical-2", 45], ["12.11", "What is the relevance of an immature open apex after trauma?", "historical-2", 46], ["12.12", "How should a traumatised dark tooth be investigated?", "historical-2", 46], ["12.15", "What are the long-term sequelae of dental trauma?", "historical-2", 47], ["13.01", "Which materials are commonly milled by CAD/CAM?", "historical-2", 48]];
const prompts=["Before applying a likelihood ratio, convert the pre-test probability to odds.", "A change in projection can change apparent lesion size. Compare stable landmarks.", "strategies Test the uncertainty that could invalidate the entire definitive plan.", "Have the patient demonstrate cleaning at the specific inflamed site.", "Examine both surfaces of a debonded retainer before changing the bonding protocol.", "Test a base with teeth apart, then under load. Different movements implicate different components.", "A stable 6 mm sulcus can be healthy. Compare inflammation, depth and crestal level over time.", "For the presenting pain, familiar pain on provocation outweighs an old painless click.", "Compare loss against the measurement limit and functional impact, even if BEWE is unchanged.", "An aesthetic mock-up must pass the speech, excursion and cleaning tests relevant to the case.", "Match each exposed repair surface to its conditioning protocol.", "Several teeth moving together suggest a displaced bony segment. Examine and stabilise the unit.", "Evaluate scan-to-scan and interarch relations independently of local surface quality."];
const scheduled=new Map(Object.entries(bank).flatMap(([k,v])=>v.map((q,i)=>[q.id,[k,i]])));
const planDays=JSON.parse(JSON.stringify(days));
const dateKey=(t=Date.now())=>{let d=new Date(t);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const addDay=(s,n)=>new Date(Date.parse(s)+n*86400000).toISOString().slice(0,10);
const labelDate=s=>new Date(s+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short'});
const opts=()=>store.coach??={};
const notes=()=>opts().notes??={};
const doneKeys=()=>Object.keys(bank).filter(k=>done(k)&&!locked(k)).sort((a,b)=>state(a).finished-state(b).finished);
const paired=()=>['M1','M2'].find(m=>done(m+'A')&&!done(m+'B'));
const reviewKeys={1:['A'],6:['A'],15:['X2'],22:['X6'],29:['M1A'],30:['M1B'],36:['M2A'],37:['M2B'],43:['X15']};
function applySchedule(){
 days.splice(0,days.length,...JSON.parse(JSON.stringify(planDays)));
 for(let b of [28,35])if(opts()['split'+b]){
  let m=b===28?'M1':'M2';
  Object.assign(days[b],{sets:[m+'A'],num:90,mins:120,title:'Full mock '+m[1]+' · paper A',task:'Complete one paper. Keep all answers closed until paper B tomorrow morning.'});
  Object.assign(days[b+1],{sets:[m+'B'],num:90,mins:120,title:'Full mock '+m[1]+' · paper B',task:'Restart the clock at zero. Submit this paper before opening either key.'});
  for(let j of [2,3]){
   let {title,task,mins}=planDays[b+j-1];Object.assign(days[b+j],{sets:[],num:0,title,task,mins});
  }
 }
 for(let i=0;i<days.length;i++){
  const d=days[i];if(d.sets.length===1&&/^X/.test(d.sets[0])&&opts()['skip'+i]&&!state(d.sets[0]))Object.assign(d,{title:'Clinic buffer',task:'Retrieve five previous errors, then stop. Keep the mock and its review days intact.',mins:20,num:0,sets:[]})
 }
}
function changePlan(i,split){
 let key=(split?'split':'skip')+i;
 if(split&&[...planDays[i].sets,...planDays[i+3].sets].some(k=>state(k))){alert('This rehearsal or its Tuesday set has already started. Keep the current schedule.');return}
 if(!confirm(opts()[key]?'Return to the original dates for this block?':split?'Sit A on Saturday and B on Sunday morning? Reviews move to Monday and Tuesday. The Tuesday mixed set is dropped.':'Replace this mixed set with a 20-minute catch-up?'))return;
 opts()[key]=!opts()[key];for(let j=i;j<=i+(split?3:0);j++)delete store.ticks[days[j].date];save();applySchedule();route()
}
function shortNote(key,label,ph='',rows=2){
 return '<label class="field">'+html(label)+'<textarea rows="'+rows+'" placeholder="'+html(ph)+'" oninput="notes()[\''+key+'\']=this.value;save()">'+html(notes()[key]||'')+'</textarea></label>'
}
const readLink=(f,n,title)=>'<a class="btn mini" target="_blank" rel="noopener" href="#reader/'+f+'.pdf/'+n+'">'+title+'</a>';
function readMap(d){
 return ['companion-i','companion-ii','notebook','supplement','advanced','historical-1'].map((f,j)=>{
 let n=data.starts[j][d-1],t=['Series I','Series II','Notebook','Document C','Advanced','Historical'][j]+' · '+n;
 return readLink(j===5&&n>137?'historical-2':f,j===5&&n>137?n-137:n,t)
 }).join(' ')
}
function scheduleCard(i){
 const d=days[i],finished=d.sets.length&&d.sets.every(done),isToday=d.date===today;
 return '<section id="d'+d.date+'" class="card '+(isToday?'selected-day':'')+'"><div class="row"><span class="eyebrow">'+d.day+(isToday?' · Today':'')+'</span><small>'+(d.mins?d.mins+' min'+(d.mins===240?' + break':''):'Exam day')+' &nbsp; '+(store.ticks[d.date]?'✓ Reviewed':finished?'Submitted':d.num?d.num+' SBAs':'')+'</small></div><h3>'+html(d.title)+'</h3><p>'+html(d.task)+'</p><div class="grid"><a class="btn main" href="#day/'+i+'">'+(store.ticks[d.date]?'Revisit':'Open session')+' →</a>'+d.sets.map(setButton).join(' ')+'</div></section>'
}
function home(w=week,date){
 clearView();nav('plan');refresh();week=w;
 history.replaceState(null,'','#plan/'+w+(date?'/'+date:''));
 const list=days.filter(z=>z.week===w),n=list.reduce((s,z)=>s+z.num,0),mins=list.reduce((s,z)=>s+z.mins,0);
 app.innerHTML='<div class="over">12 December – 28 January · London</div><div class="row"><h1>Revision plan</h1>'+readLink('plan',1,'Original plan ↗')+'</div><div class="wk">'+data.weeks.map((s,j)=>'<button class="'+(j===w?'sel':'')+'" onclick="go(\'plan/'+j+'\')">Week '+(j+1)+'</button>').join('')+'</div><h2>'+data.weeks[w]+'</h2><p>'+n+' SBAs · '+Math.floor(mins/60)+' h '+(mins%60)+' min · '+list.filter(z=>store.ticks[z.date]).length+' / '+list.length+' reviewed</p><p class="sub">'+html(data.details[w])+' Start begins the timer. Pause saves your place and stops the clock until you tap Resume.</p>'+([4,5].includes(w)?splitControl(w*7):'')+list.map(z=>scheduleCard(days.indexOf(z))).join('');
 if(date)document.getElementById('d'+date)?.scrollIntoView({block:'center'})
}
function splitControl(i){
 return '<div class="notice"><b>Two-hour daily limit?</b> Split the mock over Saturday and Sunday. Move reviews to Monday and Tuesday, dropping Tuesday’s mixed set. <button class="mini" onclick="changePlan('+i+',true)">'+(opts()['split'+i]?'Restore Saturday mock':'Split this mock')+'</button></div>'
}
function targets(i){
 for(let b of [28,35])if(opts()['split'+b]&&i>=b&&i<=b+3)return i>=b+2?reviewKeys[i-1]:[];
 return [...new Set([...(reviewKeys[i]||[]),...days[i].sets.filter(k=>done(k)&&!locked(k))])]
}
function focusTimer(minutes,label){
 let finish=Date.now()+minutes*60000;opts().timer={finish,label};save();updateTimer()
}
function remainingMs(s,now=Date.now()){return s.end-(s.pausedAt??now)}
function workingSeconds(s,now=Date.now()){
 return Math.max(0,Math.floor(((s.finished??s.pausedAt??now)-s.start-(s.breakMs||0))/1000))
}
function paperFrozen(k){return !!k&&state(k)?.pausedAt!=null}
function pausePaper(){
 const k=active||running(),s=state(k),t=Date.now();
 if(!s||s.done||paperFrozen(k))return;
 if(remainingMs(s,t)<=0){closePaper(k);afterPaper(k);return}
 s.pausedAt=t;
 s.pauseCount=(s.pauseCount||0)+1;
 save();
 if(location.hash==='#settings')history.replaceState(null,'','#plan');
 openSet(k)
}
function resumePaper(){
 const k=running(),s=state(k);if(!s||!paperFrozen(k))return;
 const delta=Date.now()-s.pausedAt;
 s.end+=delta;
 s.breakMs=(s.breakMs||0)+delta;
 delete s.pausedAt;
 save();
 if(location.hash==='#settings')history.replaceState(null,'','#plan');
 openSet(k)
}
function pauseScreen(title,position,summary,button,action,left=''){
 scrollTo(0,0);
 app.innerHTML='<section class="pausePanel card" aria-labelledby="pausedTitle"><div class="pauseMark" aria-hidden="true"><i></i><i></i></div><div class="over">'+html(title)+'</div><h1 id="pausedTitle">Session paused</h1>'+
 (left?'<div class="frozen"><b>'+html(left)+'</b> remaining</div>':'')+
 '<h2>'+html(position)+'</h2><p class="sub">'+html(summary)+'</p>'+
 '<button class="main" id="continueSession" onclick="'+action+'"><span aria-hidden="true">▶</span> '+html(button)+'</button>'+
 '<p class="sub">'+(document.querySelector('#warn').textContent?'Keep this tab open. Export your progress before closing.':'You can close this tab and return in the same browser on this device.')+'</p><button class="mini" onclick="backup()">Export progress</button></section>';
}
function pausedPaper(k){
 const s=state(k);
 pauseScreen('Timed SBA · '+k,'Question '+(s.idx+1)+' of '+bank[k].length,
 Object.keys(s.answers).length+' answered · '+Object.values(s.flags).filter(Boolean).length+' flagged · '+mmss(workingSeconds(s))+' active time',
 'Resume paper','resumePaper()',mmss(due(k)))
}
function pauseInfo(k){
 const s=state(k);
 if(!s?.pauseCount)return '';
 return '<p class="sub">'+s.pauseCount+' pause'+(s.pauseCount===1?'':'s')+' · '+mmss(Math.floor((s.breakMs||0)/1000))+' excluded from active time.</p>'
}
function savePractice(){
 const s=study.current;if(!s)return;
 s.parked=true;freezeFocus('practice');save();
 history.replaceState(null,'','#paused-practice');route()
}
function parkedPractice(){
 const s=study.current;if(!s?.parked)return practice();
 nav('quiz');
 pauseScreen('Untimed practice','Question '+(s.idx+1)+' of '+s.ids.length,Object.keys(s.checked).length+' checked · Your selections and flags are saved.','Resume practice','showStudy()')
}
let recallChoice=null;
function parkRecall(){
 opts().parkedRecall={ids:round.map(v=>v.id),turn,pick:answered?recallChoice:null};
 freezeFocus('recall');save();history.replaceState(null,'','#paused-recall');route()
}
function parkedRecall(){
 const p=opts().parkedRecall;if(!p)return queueView();
 nav('results');pauseScreen('Delayed retest','Recall '+(p.turn+1)+' of '+p.ids.length,'Your retest is saved. Original paper scores stay unchanged.','Resume retest','resumeRecall()')
}
function resumeRecall(){
 const p=opts().parkedRecall;if(!p)return queueView();
 const remaining=new Map(retests().map(v=>[v.id,v]));
 round=p.ids.map(id=>remaining.get(id));turn=p.turn;
 while(turn<round.length&&!round[turn])turn++;
 round=round.filter((v,i)=>i<turn||v);
 delete opts().parkedRecall;thawFocus('recall');save();
 history.replaceState(null,'','#retest');renderTrial();
 if(turn===p.turn&&p.pick!==null&&turn<round.length)trialAnswer(p.pick,true)
}
function parkedLinks(){
 return (study.current?.parked?'<a class="btn" href="#paused-practice">Resume practice · Q'+(study.current.idx+1)+'</a>':'')+
 (opts().parkedRecall?'<a class="btn" href="#paused-recall">Resume retest</a>':'')
}
function freezeFocus(owner){
 const t=opts().timer,now=Date.now();
 if(t&&t.left==null&&t.finish>now){t.left=t.finish-now;t.owner=owner;save();updateTimer()}
}
function thawFocus(owner){
 const t=opts().timer;if(!t||t.left==null||t.owner!==owner)return;
 t.finish=Date.now()+t.left;delete t.left;delete t.owner;save();updateTimer()
}
function switchFocus(){
 const t=opts().timer;if(!t)return;
 if(t.left!=null)thawFocus(t.owner);else freezeFocus('timer')
}
function updateTimer(){
 const t=opts().timer;let box=document.getElementById('focusClock');
 if(!t){box?.remove();return}
 if(!box){
  box=document.createElement('div');box.id='focusClock';
  box.innerHTML='<b></b> <button class="mini" id="toggleFocus" onclick="switchFocus()"></button> <button class="mini" onclick="delete opts().timer;save();updateTimer()">End</button>';
  document.body.append(box)
 }
 box.hidden=!!(active&&!review);
 const left=t.left??(t.finish-Date.now()),toggle=box.querySelector('#toggleFocus');
 box.querySelector('b').textContent=t.label+' · '+(left>0?mmss(Math.ceil(left/1000)):'Time up');
 toggle.hidden=left<=0;toggle.textContent=t.left==null?'Pause':'Resume'
}
function activityStrip(){
 const k=running();
 if(!k)return '';
 return '<div class="notice row"><b>'+html(k)+' · '+(paperFrozen(k)?'Paused':'Clock running')+'</b><div class="grid">'+
 (paperFrozen(k)?'<button class="main" onclick="resumePaper()">Resume paper</button>':'<button class="pauseBtn" onclick="pausePaper()">Pause</button><a href="#plan">Return to paper</a>')+'</div></div>'
}

const timerButton=(n,label)=>'<button class="mini" onclick="focusTimer('+n+',\''+label+'\')">'+label+' · '+n+' min</button>';
function dayPage(i){
 nav('plan');let d=days[i],tasks=targets(i),src=tasks.filter(k=>done(k)&&!locked(k)),complete=d.sets.every(done),mock=d.sets.some(k=>k[0]==='M'),topic=d.sets.some(k=>k[0]==='T'),atlas=d.sets[0]?.[0]==='V',long=d.num===90||mock;
 let x='<div class="row"><a href="#plan/'+d.week+'">← Week '+(d.week+1)+'</a><div class="grid">'+(i?'<a class="btn mini" href="#day/'+(i-1)+'">Previous</a>':'')+(i<47?'<a class="btn mini" href="#day/'+(i+1)+'">Next day →</a>':'')+'</div></div><div class="over sep">'+d.day+' · '+(d.mins?d.mins+' minutes'+(d.mins===240?' + break':''):'London')+'</div><h1>'+html(d.title)+'</h1><p>'+html(d.task)+'</p>';
 if([28,35].includes(i)&&!state(d.sets[0]))x+=splitControl(i);
 if(d.sets.length){
  x+='<section class="card"><h2>'+d.num+' timed SBAs</h2><p class="sub">'+(mock?'Take a short break between papers. Both scores stay hidden until submission of B.':topic?'Sit T for 40 minutes. After a break, check misses and guesses, then take C before opening the reference books.':d.num===60?'Aim for Q30 in 36 minutes and Q60 in 72. Keep eight minutes for checks.':d.num===30?'Use 36 minutes for the first pass and four to check.':'Aim for Q30, Q60 and Q90 at 36, 72 and 108 minutes.')+' Tap Pause before leaving to freeze the timer and save your place. Otherwise the clock keeps running.</p><div class="grid">'+d.sets.map(setButton).join(' ')+'</div></section>'
 }
 if(mock&&paired())x+=pairCard();
 if(!long&&i<44&&![13,20,27,34,41].includes(i)){
  if(d.num===30||topic)x+='<div class="grid">'+timerButton(5,'Break')+timerButton(40,'Review')+timerButton(10,'Lookup')+timerButton(15,'Retest')+'</div><p class="sub">Use up to 20 minutes for references, including set C where scheduled. Cap each lookup at ten minutes. Shorten review to fit today’s total.</p>';
  if([36,37,38].includes(i))x+=recurring();
  if(atlas&&complete)x+=atlasSummary();
  if(tasks.length)x+='<section class="card"><h2>Review the decisions</h2>'+tasks.map(k=>src.includes(k)?paperSummary(k):'<p class="sub">'+k+' · '+(done(k)?'Complete both papers first.':'Awaiting submission.')+'</p>').join('')+'</section>';
  if(i===1)x+='<p><a class="btn" target="_blank" rel="noopener" href="https://dsfe.org.uk/prosthodontics/">Five official samples ↗</a></p>';
  if(i===8&&complete)x+='<div class="grid">'+readLink('mandibular-overdenture',1,'Mandibular decisions')+readLink('maxillary-overdenture',1,'Maxillary correction · CD041')+'</div>';
  if(topic&&complete)x+=[...new Set(d.sets.flatMap(k=>bank[k].map(q=>q.dom)))].map(n=>'<details><summary>'+data.names[n-1]+' · compare the closest alternatives</summary><div class="grid">'+readMap(n)+'</div></details>').join('');
  if(i===15||src.some(k=>k.endsWith('B')&&k.startsWith('M')))x+='<p><a class="btn" href="#cases">Rework two historical cases →</a></p>';
  if([1,6,19,22,24,29,30,31,32,36,37,38,39].includes(i))x+=priorities();
 }
 if([27,34].includes(i))x+='<section class="card"><h2>Pre-mock check</h2><p>Allow two hours per paper, a quiet room and a short break. Check the download on this device now.</p><a class="btn" href="#settings">Verify offline files</a></section>';
 if(i===47)x+='<section class="card"><h2>Each paper starts at zero</h2><p>Q30 · 36 minutes &nbsp; / &nbsp; Q60 · 72 &nbsp; / &nbsp; Q90 · 108</p><p>Use the last 12 minutes for blanks and flags. Follow your candidate instructions for check-in and permitted materials.</p></section>';
 if(!long&&i<47&&![27,34,45].includes(i))x+=queueCard(i);
 if(!long&&i<44&&![13,20,27,34].includes(i))x+=shortNote('day'+i,atlas?'What is visible? What can this view alone never prove?':i===1?'Two costliest errors and the rule for each':'Decision to carry forward','Finding → best action → why the rival loses');
 if(i>=40&&i<47)x+='<div class="grid sep"><a class="btn" href="#sheet">London decision sheet</a>'+readLink('companion-i',35,'Series I · 35')+readLink('companion-ii',72,'Series II · 72')+'</div>';
 if(i===41||i>=44&&i<47)x+=['Candidate instructions and reporting time','London centre and route','ID and booking details','Travel and local sleep plan'].map((t,j)=>'<p><label><input type="checkbox" '+(opts()['travel'+j]?'checked':'')+' onchange="opts().travel'+j+'=this.checked;save()"> '+t+'</label></p>').join('');
 if(i!==47)x+='<div class="row sep"><button class="main" '+(!complete||tasks.some(k=>!done(k)||locked(k))?'disabled':'')+' onclick="tick(\''+d.date+'\',this)">'+(store.ticks[d.date]?'✓ Reviewed':'Mark reviewed')+'</button>'+(/^X/.test(planDays[i].sets[0]||'')&&!state(planDays[i].sets[0])&&(d.num||opts()['skip'+i])?'<button onclick="changePlan('+i+',false)">'+(opts()['skip'+i]?'Restore mixed set':'Clinic day · swap for 20 min')+'</button>':'')+'</div>';
 app.innerHTML=x
}
function pairCard(){let m=paired();return m?'<section class="card"><h2>Paper A submitted · take a break</h2><p>Answers and scores stay closed. Start paper B after a short break or tomorrow morning if splitting the rehearsal.</p><div class="grid">'+setButton(m+'B')+timerButton(5,'Break')+'<a href="#settings">Back up progress</a></div></section>':''}
function checkpoints(k){
 const s=state(k),n=bank[k].length,rows=[];
 for(let j=30;j<=n;j+=30){
  const t=s.at?.[j-1],seg=bank[k].slice(j-30,j).filter((q,i)=>s.answers[i+j-30]===q.k).length;
  rows.push('<tr><td>Q'+j+'</td><td>'+mmss(72*j)+'</td><td class="'+(t>72*j?'hot':'')+'">'+(t==null?'Blank':mmss(t))+'</td><td>'+seg+'/30</td></tr>')
 }
 let at=Object.values(s.at||{}).filter(t=>Number.isFinite(t));
 const finish=at.length===n?'All first choices recorded by '+mmss(Math.max(...at)):'First pass incomplete';
 return rows.length?'<p class="sub">'+finish+'</p><table><tr><th>Item</th><th>Target</th><th>First pick</th><th>Block</th></tr>'+rows.join('')+'</table>':''
}
function marks(k){
 let s=state(k);return bank[k].map((q,i)=>({q,i,k,id:q.id,miss:s.answers[i]!==q.k,blank:s.answers[i]===undefined,flag:s.flags[i]||s.unsure[i],tag:store.errors[q.id],slow:s.at?.[i]-(i?(s.at?.[i-1]??s.at?.[i]):0)>80})).filter(m=>m.miss||m.flag)
}
function paperSummary(k){
 const m=marks(k),s=state(k),bl=m.filter(y=>y.blank).length,g=m.filter(y=>!y.miss).length;
 const tags={};for(let z of m.filter(y=>y.miss)){let label=opts().reason?.[z.id]||z.tag||'Untagged';if(label==='Choose')label='Untagged';tags[label]=(tags[label]||0)+1}
 let slow=bank[k].map((_,i)=>i).filter(i=>s.at?.[i]-(i?s.at?.[i-1]:0)>80);
 let switchLoss=bank[k].filter((q,i)=>s.first[i]===q.k&&s.answers[i]!==q.k).length;
 const link=i=>'<button class="mini" onclick="openSet(\''+k+'\','+i+')">Q'+(i+1)+'</button>';
 return '<div class="block"><h3>'+k+' · '+score(k)+' / '+bank[k].length+'</h3>'+pauseInfo(k)+'<p class="sub">'+bl+' blank · '+g+' lucky correct · '+m.filter(y=>!y.flag&&!y.blank).length+' unflagged misses · '+switchLoss+' lost on change</p>'+checkpoints(k)+'<p class="sub">Lost marks · '+(Object.entries(tags).sort((a,b)=>b[1]-a[1]).map(([a,n])=>html(a)+' '+n).join(' · ')||'None')+'</p><div class="grid">'+(m.length?'<button class="main" onclick="openSet(\''+k+'\','+(m.find(y=>!y.tag||y.tag==='Choose')||m[0]).i+')">Review misses &amp; guesses</button>':'')+setButton(k)+'</div>'+(slow.length?'<details><summary>Slow first choices · '+slow.length+'</summary><p class="sub">Over 80 seconds between adjacent first picks. Skips and revisits can distort this estimate.</p><div class="grid">'+slow.map(link).join(' ')+'</div></details>':'')+'</div>'
}
function mockReport(){
 return ['M1','M2'].filter(m=>done(m+'A')&&done(m+'B')).map(m=>'<details><summary>'+m+' · '+(score(m+'A')+score(m+'B'))+' / 180 · compare A and B</summary>'+paperSummary(m+'A')+paperSummary(m+'B')+'</details>').join('')
}
const recentKeys=()=>doneKeys().filter(k=>/^(M|X|A)/.test(k)).slice(-2);
function ranked(){
 const keys=recentKeys();
 return data.names.map((name,j)=>{
  let n=0,lost=0,un=0,codes=new Map(),repeat=false,examples=[];
  for(const k of keys)bank[k].forEach((q,i)=>{
   if(q.dom!==j+1)return;n++;
   if(state(k).answers[i]===q.k)return;
   lost++;if(!state(k).unsure[i]&&state(k).answers[i]!=null)un++;
   if(q.es&&codes.has(q.es)&&codes.get(q.es)!==k)repeat=true;
   codes.set(q.es,k);examples.push([k,i])
  });
  return {name,d:j+1,n,lost,un,repeat,examples}
 }).sort((a,b)=>b.lost-a.lost||b.un-a.un)
}
function unused(d){return questions.filter(q=>q.dom===d&&!scheduled.has(q.id)&&!record(q.id).attempts)}
function extra(d){
 if(running()||paired())return route();
 const pool=unused(d);if(!pool.length)return;
 if(study.current&&!confirm('Replace the open practice set? Checked attempts are saved.'))return;
 for(let j=pool.length-1;j>0;j--){let h=Math.floor(Math.random()*(j+1));[pool[j],pool[h]]=[pool[h],pool[j]]}
 study.current={ids:pool.slice(0,5).map(q=>q.id),idx:0,choice:{},checked:{}};save();history.replaceState(null,'','#quiz');clearView();nav('quiz');showStudy()
}
function priorities(){
 const keys=recentKeys(),all=ranked(),top=all.filter(r=>r.lost&&(r.n>=15||r.repeat)).slice(0,2);
 if(!keys.length)return '<p class="sub">Submit a mixed set to see your first review priorities.</p>';
 return '<section class="card"><div class="over">Last mixed work · '+keys.join(' + ')+'</div><h2>Where to spend review time</h2><p class="sub">Ranked by lost marks. A domain needs 15 questions or a missed outcome in both sets. Check whether the same decision caused each miss.</p>'+
 (top.length?top.map(r=>'<div class="block"><div class="row"><b>'+r.name+' · '+r.lost+' lost from '+r.n+'</b>'+timerButton(20,'Domain '+r.d)+'</div><p class="sub">'+r.un+' unflagged misses'+(r.repeat?' · repeated outcome':'')+'</p><div class="grid">'+r.examples.slice(0,4).map(([k,i])=>'<button class="mini" onclick="openSet(\''+k+'\','+i+')">'+k+' · Q'+(i+1)+'</button>').join(' ')+'</div><details><summary>Targeted reading</summary><div class="grid">'+readMap(r.d)+'</div></details></div>').join(''):'<p>No clear priority yet. Check a small sample before drawing conclusions.</p>')+
 '<details><summary>Small samples · try five unused questions</summary><p class="sub">These are outside the full 1,480-question schedule. Each mini-set is recorded separately from timed scores.</p>'+all.filter(r=>r.n<15&&!r.repeat).map(r=>'<div class="row listing"><span>'+r.name+' · '+r.lost+' lost / '+r.n+'</span><button class="mini" onclick="extra('+r.d+')" '+(!unused(r.d).length?'disabled':'')+'>Try '+Math.min(5,unused(r.d).length)+'</button></div>').join('')+'</details></section>'
}
function retests(){
 const history=opts().tries||{};
 return doneKeys().flatMap(k=>marks(k)).filter(v=>v.tag!=='Resolved').map(v=>{
  let base=dateKey(state(v.k).finished??state(v.k).end),t=history[v.id]||{};
  let dueDate=t.next||addDay(base,2);
  return {...v,dueDate,ready:dueDate<=today,stage:t.stage||1,failed:t.failed||0,base}
 }).sort((a,b)=>Number(b.ready)-Number(a.ready)||b.failed-a.failed||Number(a.flag||a.blank)-Number(b.flag||b.blank)||a.dueDate.localeCompare(b.dueDate))
}
function queueCard(i=-1){
 let r=retests(),dueN=r.filter(y=>y.ready).length;
 const n=i===43?15:5,buffer=[13,20,41,43,44,46].includes(i)||opts()['skip'+i];
 const mode=i===13?'confident':i===41?'repeat':i===43?'miss':'all';
 return '<section class="card"><div class="row"><h2>Delayed retests</h2><a href="#retest">View queue →</a></div><p>'+dueN+' due · '+(r.length-dueN)+' scheduled'+(r.length&&!dueN?' · next '+labelDate(r[0].dueDate):'')+'</p><p class="sub">Recall without notes after two days and again after a week. A correct guess stays in the queue.</p><div class="grid">'+(dueN||buffer&&r.length?'<button class="main" onclick="drill('+n+',\''+(buffer?mode:'due')+'\')">Try up to '+n+'</button>':'')+(i<0&&r.length?'<button onclick="drill(5,\'all\');focusTimer(20,\'Clinic\')">Busy clinic · 20 min</button>':'')+'</div></section>'
}
let round=[],turn=0,answered=false;
function queueView(){
 nav('results');let r=retests();
 app.innerHTML='<div class="row"><h1>Retest queue</h1>'+parkedLinks()+'<a href="#results">Study progress</a></div>'+queueCard()+'<p>Prioritise repeat errors and unflagged misses. Early practice keeps the scheduled date. A failed recall returns in two days. After the first successful recall, the next check is at least seven days from the paper and at least one day later.</p><div class="grid">'+['due','confident','repeat','all'].map((v,j)=>'<button onclick="drill(5,\''+v+'\')">'+['Due now','Unflagged misses','Repeat misses','Any five'][j]+'</button>').join('')+'</div><div class="card">'+(r.length?r.map(v=>'<div class="row listing"><b>'+v.k+' · Q'+(v.i+1)+'</b><span class="sub">'+(v.ready?'Due':'Next')+' '+labelDate(v.dueDate)+' · check '+v.stage+' / 2</span><button class="mini" onclick="drill(1,\'one\',\''+v.id+'\')">Try</button></div>').join(''):'No open misses or guesses yet.')+'</div>'
}
function drill(n,mode,id){
 if(opts().parkedRecall&&!confirm('Replace the paused retest with a new one?'))return;
 const r=retests();round=r.filter(v=>mode==='one'?v.id===id:mode==='due'?v.ready:mode==='confident'?v.miss&&!v.blank&&!v.flag:mode==='repeat'?v.failed||v.miss&&r.some(t=>t.id!==v.id&&t.miss&&v.q.es&&t.q.es===v.q.es):mode==='miss'?v.miss:true).slice(0,n);
 if(!round.length){alert('No matching items. Keep the session light.');return}
 if(opts().parkedRecall){delete opts().parkedRecall;thawFocus('recall');save()}turn=0;history.replaceState(null,'','#retest');renderTrial()
}
function renderTrial(){
 clearView();nav('results');answered=false;recallChoice=null;
 if(turn>=round.length){queueView();app.insertAdjacentHTML('afterbegin','<div class="notice">Finished '+round.length+' retests. Your paper scores are unchanged.</div>');return}
 const v=round[turn],q=v.q;
 app.innerHTML='<div class="paper"><div class="row nav"><b>Recall '+(turn+1)+' / '+round.length+'</b><button class="pauseBtn" id="pauseRecall" onclick="parkRecall()">Pause</button><a href="#retest" onclick="event.preventDefault();route()">End</a></div><div class="card">'+question(q)+'<p class="sub">Choose unaided. Name the decisive finding and the strongest alternative before you reveal the answer.</p><div class="choices">'+q.o.map((t,j)=>'<button onclick="trialAnswer('+j+')"><b>'+L[j]+'</b><span>'+html(t)+'</span></button>').join('')+'</div><div id="feedback"></div></div></div>'
}
function trialAnswer(j,replay=false){
 if(answered)return;answered=true;recallChoice=j;
 const v=round[turn],q=v.q,ok=j===q.k;
 document.querySelectorAll('.choices button').forEach((b,i)=>{b.disabled=true;if(i===q.k)b.classList.add('correct');else if(i===j)b.classList.add('miss')});
 if(!replay){logAnswer(q,j,true);if(!ok)recordTrial(v,false);save()}
 let box=document.getElementById('feedback');box.innerHTML='<h3>'+(ok?'Correct':'Revisit this decision')+' · '+L[q.k]+'</h3><p class="why">'+html(q.a)+'</p>'+answerLinks(q)+shortNote('rule'+q.id,'Decisive finding and closest rival')+'<div class="grid sep">'+(ok?'<button class="main" onclick="advanceTrial(true)">I can explain it unaided</button><button onclick="advanceTrial(false)">Guessed</button>':'<button class="main" onclick="advanceTrial()">Next →</button>')+'</div>';
 box.scrollIntoView({block:'nearest'})
}
function recordTrial(v,ok){
 const tries=opts().tries??={};
 if(!ok)tries[v.id]={next:addDay(today,2),stage:1,failed:v.failed+1};
 else if(v.ready&&v.stage===1)tries[v.id]={next:[addDay(v.base,7),addDay(today,1)].sort().pop(),stage:2,failed:v.failed};
 else if(v.ready&&v.stage===2){store.errors[v.id]='Resolved';study.records[v.id].flag=false}
 save()
}
function advanceTrial(ok){if(!answered)return;if(ok!==undefined)recordTrial(round[turn],ok);turn++;renderTrial()}
function caseDesk(){
 nav('plan');let chosen=opts().cases??=[0,1];if(!Array.isArray(chosen)||chosen.length!==2||!chosen.every(n=>Number.isInteger(n)&&caseList[n]))chosen=opts().cases=[0,1];
 app.innerHTML='<a href="#plan">← Plan</a><h1>Historical decisions</h1><p>Choose two reconstructed cases. Turn each prompt into a single next-step question. Commit to one action and a plausible alternative before opening the model answer.</p>'+chosen.map((n,j)=>{
 const a=caseList[n]||caseList[j];return '<section class="card"><label>Case '+(j+1)+'<select onchange="opts().cases['+j+']=+this.value;save();caseDesk()">'+caseList.map((o,i)=>'<option value="'+i+'" '+(i===n?'selected':'')+'>'+html(o[0])+' · '+html(o[1].slice(0,55))+'</option>').join('')+'</select></label><h3 class="sep">'+html(a[1])+'</h3>'+shortNote('case'+n,'Your next step, rival and deciding finding','',3)+'<details><summary>Check my decision</summary>'+readLink(a[2],a[3],'Read the model answer · p. '+(a[3]+library[a[2]+'.pdf'].offset))+'</details></section>'
 }).join('')
}
function london(){
 nav('plan');
 app.innerHTML='<div class="row"><h1>London decision sheet</h1><button onclick="window.print()">Print / Save PDF</button></div><div class="grid">'+readLink('companion-i',35,'Series I · 35')+readLink('companion-ii',72,'Series II · 72')+'</div><p>Keep one short decision per domain. Cover your notes and recall the finding that changes the answer.</p><button onclick="app.classList.toggle(\'conceal\')">Hide / reveal my rules</button><section class="card sheetRules">'+data.names.map((s,j)=>'<div class="line"><b>'+(j+1)+' · '+s+'</b><small>'+html(prompts[j])+'</small><input type="text" maxlength="110" aria-label="'+s+'" placeholder="My rule" value="'+html(notes()['d'+j]||'')+'" oninput="notes().d'+j+'=this.value;save();this.nextElementSibling.textContent=this.value"><span class="printOnly">'+html(notes()['d'+j]||'')+'</span></div>').join('')+'<p><b>Q30 · 36 min &nbsp; / &nbsp; Q60 · 72 &nbsp; / &nbsp; Q90 · 108 &nbsp; / &nbsp; Submit · 120</b></p>'+shortNote('leads','Two lead-ins I misread','First action vs definitive management')+'</section><details><summary>My saved decision notes</summary>'+Object.entries(notes()).filter(([k,v])=>/^(rule|day)/.test(k)&&v).map(([k,v])=>'<p><b>'+html(k.startsWith('day')?days[+k.slice(3)]?.day:k.slice(4))+'</b> · '+html(v)+'</p>').join('')+'</details>'
}
function pacing(k){
 const s=state(k),n=bank[k].length,elapsed=Math.max(0,workingSeconds(s));
 if(n<30)return 'Answer every question. Flag uncertain choices.';
 let next=[30,60,90].find(j=>j<=n&&s.at?.[j-1]==null);
 if(!next||elapsed>=n*72)return 'Review · '+(n-Object.keys(s.answers).length)+' blank · '+Object.values(s.flags).filter(Boolean).length+' flagged';
 return 'Q'+next+' by '+mmss(next*72)+' · '+mmss(elapsed)+' elapsed · '+(elapsed<=next*72?mmss(next*72-elapsed)+' to target':'behind target')
}
function weeklyActions(){
 return '<div class="grid quick">'+parkedLinks()+'<a class="btn" href="#retest">Retests · '+retests().filter(v=>v.ready).length+' due</a><a class="btn" href="#sheet">London sheet</a><a class="btn" href="#cases">Historical cases</a>'+readLink('plan',1,'47-day PDF')+'</div>'
}
function alignDate(){
 let t=dateKey();if(t===today)return;today=t;todayIndex=Math.min(47,days.filter(d=>d.date<today).length);week=Math.floor(todayIndex/7);if(!active&&['','#home'].includes(location.hash))route()
}
setInterval(()=>{updateTimer();alignDate()},1000);
window.addEventListener('pageshow',e=>{
 if(!e.persisted)return;
 store=readSaved(storageKey,store);study=readSaved(newKey,study);route()
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){alignDate();if(active&&!review)clock()}});
function recurring(){
 if(!done('M1B')||!done('M2B')||locked('M2B')||locked('M1B'))return '';
 let lists=['M1','M2'].map(m=>[...marks(m+'A'),...marks(m+'B')].filter(y=>y.miss));
 const shared=Array.from(new Set(lists[0].map(y=>y.q.es))).filter(es=>es&&lists[1].some(y=>y.q.es===es));
 return '<details><summary>Repeated missed outcomes · '+shared.length+'</summary><p>Look for the same clinical decision in both rehearsals. A shared outcome alone does not prove a repeated mistake.</p>'+shared.map(es=>'<div class="row listing"><b>ES '+html(es)+'</b><div class="grid">'+lists.flat().filter(y=>y.q.es===es).map(y=>'<button class="mini" onclick="openSet(\''+y.k+'\','+y.i+')">'+y.k+' · Q'+(y.i+1)+'</button>').join('')+'</div></div>').join('')+'</details>'
}
function atlasSummary(){
 let keys=doneKeys().filter(k=>k.startsWith('V'));if(!keys.length)return '';
 return '<details><summary>Atlas only · '+keys.reduce((n,k)=>n+score(k),0)+' / '+(keys.length*30)+'</summary><p>These items share ten cases. Separate the visible finding from the new history. Image or data errors tagged · '+keys.flatMap(marks).filter(v=>(opts().reason?.[v.id]||v.tag)==='Image or data').length+'</p>'+keys.map(paperSummary).join('')+'</details>'
}
function datesPanel(){
 let pending=days.map((d,i)=>[d,i]).filter(([d,i])=>i<todayIndex&&d.sets.some(k=>!done(k)));
 if(!pending.length||todayIndex>=43)return '';
 return '<details><summary>Earlier timed sessions still open · '+pending.length+'</summary><p>Protect both rehearsals and reviews. If clinic runs late, open an ordinary mixed day and swap it for five retests. Avoid doubling tomorrow’s workload.</p><div class="grid">'+pending.map(([d,i])=>'<a class="btn mini" href="#day/'+i+'">'+d.day+' · '+d.sets.join(' + ')+'</a>').join('')+'</div></details>'
}

function planTotal(){return days.reduce((sum,d)=>sum+d.num,0)}
function afterPaper(k){
 clearView();nav('plan');let i=days.findIndex(d=>d.sets.includes(k));
 if(locked(k)){history.replaceState(null,'','#day/'+i);app.innerHTML=pairCard();return}
 if(i<0)return results();
 history.replaceState(null,'','#day/'+i);
 dayPage(i);
 app.insertAdjacentHTML('afterbegin','<div class="notice row"><b>'+k+' · submitted · '+score(k)+' / '+bank[k].length+'</b><a href="#results">View progress →</a></div>'+(bank[k].length===90?checkpoints(k):'')+(k.startsWith('M')?mockReport():''))
}
applySchedule();

window.addEventListener('hashchange',route);
refresh();syncResults();route();