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
  if(active&&!review&&(!next.sets[active]||next.sets[active].done)){store=next;route();return}
  store=next
 }
});
const stamp=new Date();
const today=[stamp.getFullYear(),String(stamp.getMonth()+1).padStart(2,'0'),String(stamp.getDate()).padStart(2,'0')].join('-');
const todayIndex=Math.min(47,days.filter(d=>d.date<today).length);
week=Math.floor(todayIndex/7);
const count=n=>n.toLocaleString('en-GB');
const running=()=>Object.keys(store.sets).find(k=>!done(k));
function go(hash){if(location.hash==='#'+hash)route();else location.hash=hash}
function nav(k){document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('active',a.hash==='#'+k))}
function clearView(){++viewId;clearInterval(interval);active='';review=false;window.scrollTo(0,0)}
function route(){
 clearView();refresh();
 let [page='home',key,num]=location.hash.slice(1).split(/[/?]/);page=page||'home';nav(page);
 if(page==='quiz'||page==='sba')practice(books[key]?key:'');
 else if(page==='reader'||page==='notes')reader(library[key]?key:'supplement.pdf',Number(num)||1);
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
 const action=selected?'<button class="main" onclick="openSet(\''+selected+'\')">'+(state(selected)?'Resume':'Start')+' '+(selected==='A'?'Paper A':selected)+' &nbsp; →</button>':'<a href="#'+(wrong?'results':'quiz')+'" class="main btn">'+(wrong?'Review results':'Open practice')+' →</a>';
 const title=selected?(state(selected)?'Continue your paper':day.title):after?'Mixed SBA practice':day.sets.length?'Session complete':day.title;
 const description=selected?bank[selected].length+' questions &nbsp; · &nbsp; '+(state(selected)?mmss(Math.max(0,due(selected)))+' remaining':(bank[selected].length*80%60?mmss(bank[selected].length*80)+' min':bank[selected].length*80/60+' minutes'))+'<br>'+ (state(selected)?'Your timer is running. Answers are saved as you go.':html(day.task)):after?'Choose a collection or return to a flagged question.':day.sets.length?'Check the questions you flagged before moving on.':html(day.task);
 app.innerHTML=`<div class="row datebar"><strong>${new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</strong><span class="count"><i></i>London · 28 Jan 2027 ${remain?' &nbsp; / &nbsp; '+remain+' days left':''}</span></div>
 <section class="hero"><img class="arch" src="arch.svg" alt=""><div><div class="over">DSFE Prosthodontics &nbsp; / &nbsp; Part 1</div><h1>${html(title)}</h1><p>${description}</p><div class="grid">${action}<a href="#plan/${day.week}">View study plan →</a></div></div></section>
 <section class="two"><div class="card"><div class="row"><h2>Week ${day.week+1} of 7</h2><a href="#plan/${day.week}">Full week →</a></div><div class="sub">${data.weeks[day.week]}</div><div class="weekstrip">${thisWeek.map(z=>`<button title="${html(z.title)}" class="day ${z.date===today?'today':store.ticks[z.date]||(z.sets.length&&z.sets.every(done))?'complete':''}" onclick="go('plan/${day.week}/${z.date}')">${z.day.slice(0,3)}<b>${z.day.slice(4,6)}</b><i></i></button>`).join('')}</div><span class="sub">${thisWeek.filter(z=>store.ticks[z.date]).length} days reviewed &nbsp; · &nbsp; ${thisWeek.reduce((s,d)=>s+d.num,0)} scheduled questions</span></div>
 <div class="card"><div class="row"><h2>Plan progress</h2><a href="#results">Results →</a></div><div class="kpi">${count(n)} <small>/ 1,480 submitted</small></div><div class="bar"><i style="width:${n/14.8}%"></i></div><p class="sub">Across all practice &nbsp;·&nbsp; ${count(seen)} attempted<br>${count(wrong)} to revisit &nbsp;·&nbsp; ${seen?Math.round(100*correct/seen)+'% latest accuracy':'No score yet'}</p></div></section>
 <div class="row"><h2>Practice collections</h2><a href="#quiz">All ${count(questions.length)} SBAs →</a></div>
 <section class="tiles">${Object.keys(books).map((code,j)=>`<a class="tile" href="#quiz/${code}"><b class="book" style="--cover:${colours[j]}">${['I','II','III','A','C₁','C₂','T'][j]}</b><span>${books[code]}<small>${count(questions.filter(q=>q.book===code).length)} questions</small></span><em>›</em></a>`).join('')}</section>
 <div class="row"><h2>Reference books</h2><a href="#library">All ${Object.keys(library).length} PDFs →</a></div><section class="card">${['notebook.pdf','supplement.pdf','advanced.pdf','historical-1.pdf','plan.pdf'].map(docRow).join('')}</section>`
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
const covered=id=>reserved.has(id)&&Object.keys(data.codes).some(k=>k.startsWith('M')&&data.codes[k].includes(id)&&done(k)&&!locked(k));
const hold=id=>reserved.has(id)&&!covered(id);
let filter={book:'',domain:'',mode:'all',es:'',term:'',protect:true};
let pool=[],offset=0;
function practice(code='',preserve=false){
 clearView();nav('quiz');
 if(!preserve)filter={book:code,domain:'',mode:'all',es:'',term:'',protect:!code};
 const ids=Object.fromEntries(data.names.map((n,i)=>[i+1,(i+1)+'. '+n]));
 let resume=study.current?'<button onclick="showStudy()">Resume practice · '+(study.current.idx+1)+' / '+study.current.ids.length+'</button>':'';
 app.innerHTML=`<div class="row"><div><div class="over">Question bank · ${count(questions.length)} items</div><h1>SBA practice</h1></div>${resume}</div>
 <p class="sub">Select an answer and check the reasoning as you go. The <a href="#plan">study plan</a> contains the timed sets and two full mocks.</p>
 <section class="card"><div class="inputs"><label>Collection<select id="book">${optionList({'':'All collections',...books},filter.book)}</select></label><label>Domain<select id="domain">${optionList({'':'All 13 domains',...ids},filter.domain)}</select></label><label>Outcome<select id="es"></select></label><label>History<select id="mode">${optionList({all:'All questions',new:'Unseen',flag:'Flagged',wrong:'Incorrect',review:'Incorrect or flagged',seen:'Attempted'},filter.mode)}</select></label></div>
 <label class="field">Question, ID or keyword<input type="search" id="term" placeholder="e.g. ferrule, Q0001, III-254" value="${html(filter.term)}"></label>
 <div class="row filters"><label class="sub"><input id="protect" type="checkbox" ${filter.protect?'checked':''}> Reserve unsubmitted full mocks</label><button class="flat" onclick="allQuestions()">Show all 2,825</button></div>
 <div class="row"><div id="poolsize" role="status"></div><div class="grid"><select id="length" aria-label="Set length" style="width:auto">${optionList({'10':'10 SBAs','30':'30 SBAs','60':'60 SBAs','90':'90 SBAs','180':'180 SBAs','0':'All matches'},'30')}</select><select id="order" aria-label="Order" style="width:auto"><option>Shuffle</option><option>In order</option></select><button class="main" id="startFree" onclick="startFree()">Start practice →</button></div></div></section>
 <div class="row"><h2>Browse questions</h2><span class="sub">Select any item to start there.</span></div><section id="pool" class="card"></section>`;
 for(const name of Object.keys(filter)){
  const el=document.getElementById(name);el.oninput=()=>{filter[name]=name==='protect'?el.checked:el.value;if(name==='domain'){filter.es='';fillEs()}listPool(0)};
 }
 fillEs();listPool(0);
}
function allQuestions(){filter={book:'',domain:'',mode:'all',es:'',term:'',protect:false};practice('',true)}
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
 document.getElementById('pool').innerHTML=n?pool.slice(start,start+20).map((q,j)=>`<div class="row listing"><div><b>${q.id}</b> <span class="sub">${html(q.s.slice(0,122))}${q.s.length>122?'…':''}</span></div><button onclick="startFree(${j+start})">${record(q.id).attempts?'Retry':'Open'}</button></div>`).join('')+`<div class="row sep"><button ${start?'':'disabled'} onclick="listPool(${start-20});scrollTo(0,0)">Previous</button> ${start+1}–${Math.min(start+20,n)} / ${n} <button ${start+20>=n?'disabled':''} onclick="listPool(${start+20});scrollTo(0,0)">Next</button></div>`:'No matches. Check the collection or turn off mock reservation to include every item.';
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
 let s=study.current,q=index.get(s.ids[s.idx]),i=s.idx,v=s.choice[i],checked=s.checked[i],r=record(q.id);
 const answered=Object.keys(s.checked).length;
 const correct=Object.keys(s.checked).filter(j=>s.choice[j]===index.get(s.ids[j]).k).length;
 app.innerHTML=`<div class="paper"><div class="row nav"><button onclick="practice('',true)">← Bank</button><b>${i+1} / ${s.ids.length}</b><button class="${r.flag?'tag':''}" onclick="toggleFlag()">${r.flag?'Flagged ✓':'Flag'}</button></div><p class="sub">${q.id} &nbsp; · &nbsp; ${correct} correct from ${answered} checked</p><div class="card">${question(q)}<div class="choices">${q.o.map((o,j)=>`<button class="${checked?(j===q.k?'correct':v===j?'miss':''):v===j?'sel':''}" onclick="selectFree(${j})"><b>${L[j]}</b><span>${html(o)}${checked&&j===v?' · Your choice':''}</span></button>`).join('')}</div>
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
function reviewFree(){filter={book:'',domain:'',mode:'review',es:'',term:'',protect:false};history.replaceState(null,'','#quiz');practice('',true)}

function state(k){return store.sets[k]}
function done(k){return !!state(k)?.done}
function score(k){return bank[k].filter((q,i)=>state(k).answers[i]===q.k).length}
function due(k){return Math.ceil((state(k).end-Date.now())/1000)}
function mmss(v){return Math.floor(v/60)+':'+String(v%60).padStart(2,'0')}
const risky=(k,i)=>state(k).answers[i]!==bank[k][i].k||state(k).flags[i]||state(k).unsure[i];
function locked(k){return k.startsWith('M')&&!['A','B'].every(s=>done(k.slice(0,2)+s))}
function closePaper(k){let s=state(k);if(!s||s.done)return;s.done=true;s.finished=Math.min(Date.now(),s.end);finishRecord(k);save()}
function refresh(){for(const k of Object.keys(store.sets))if(!done(k)&&due(k)<=0)closePaper(k)}
function launch(k){let n=bank[k].length,t=n*80;return k+' · '+n+' Q · '+mmss(t)}
function setButton(k){let completed=done(k);return '<button class="'+(completed?'':'main')+'" onclick="openSet(\''+k+'\')">'+(completed?(locked(k)?k+' · Submitted':k+' · Review '+score(k)+'/'+bank[k].length):state(k)?'Resume '+k+' · '+mmss(Math.max(0,due(k))):'Start '+launch(k))+'</button>'}
function home(w=week,date){
 nav('plan');
 if(!location.hash.startsWith('#plan'))history.replaceState(null,'','#plan/'+w);
 else if(!date)history.replaceState(null,'','#plan/'+w);
 clearView();week=w;refresh();
 let list=days.filter(z=>z.week==week),n=list.reduce((s,z)=>s+z.num,0),complete=Object.keys(bank).filter(done).reduce((s,k)=>s+bank[k].length,0);
 let running=Object.keys(store.sets).filter(k=>!done(k));
 app.innerHTML='<div class="eyebrow">12 Dec 2026 – 28 Jan 2027 &nbsp; / &nbsp; London</div><h1>Single best answer practice</h1><div class="row"><span>'+complete+' / 1,480 questions submitted</span><span class="sub">90 questions · 120 minutes per paper</span></div><div class="bar"><i style="width:'+complete/14.8+'%"></i></div>'+
 (running.length?'<div class="card"><b class="hot">Your timer is running.</b> '+running.map(setButton).join(' ')+'</div>':'')+
 '<div class="wk">'+data.weeks.map((s,j)=>'<button class="'+(j===week?'sel':'')+'" onclick="go(\'plan/'+j+'\')">Week '+(j+1)+'</button>').join('')+'</div><h2>'+data.weeks[week]+' · '+n+' questions</h2><p>'+data.details[week]+'</p><p class="sub">Start opens the timed questions immediately. The timer keeps running if you leave. Flag guesses for delayed retesting.</p>'+
 list.map(z=>'<section class="card" id="d'+z.date+'"><div class="row"><span class="eyebrow">'+z.day+(z.date===today?' · Today':'')+'</span><small>'+(z.mins?z.mins+' min'+(z.mins===240?' + break':''):'Exam day')+'</small></div><h3>'+z.title+'</h3><p>'+html(z.task)+'</p><div class="row"><div class="grid">'+z.sets.map(setButton).join(' ')+(z.date==='2026-12-13'?'<a href="https://dsfe.org.uk/prosthodontics/" target="_blank" rel="noopener">Official sample questions</a>':'')+'</div><button class="mini" onclick="tick(\''+z.date+'\',this)">'+(store.ticks[z.date]?'✓ Reviewed':'Mark reviewed')+'</button></div></section>').join('')+
 '<details><summary>Practice guide and offline saving</summary><p>Each set starts immediately when you press Start. The clock keeps running when you leave a set or close the browser. Select one answer and flag uncertain choices. Submit both halves of a full mock to unlock the answers. You can revisit any item within a live paper.</p><p>Sets A, T, C, V and X correspond to Book III Paper A, topic drills, Series II, the Atlas and mixed practice. M1 and M2 are the two full mocks. The revision PDF has the reading map. Use Results to see your weak domains and retry errors. Images are from your Atlas v2 and can be enlarged by clicking.</p><p>Practice questions are from the F Pros package. Scores are for revision. Browser storage is local to this browser and device. Back up regularly using Results, particularly before moving the file or changing browser.</p></details>';
 if(date){const target=document.getElementById('d'+date);if(target){target.classList.add('selected-day');target.scrollIntoView({block:'center'})}}
}
function tick(k,b){store.ticks[k]=!store.ticks[k];b.textContent=store.ticks[k]?'✓ Reviewed':'Mark reviewed';save()}
function openSet(k,pos=0){
 if(!bank[k])return;
 nav('plan');
 refresh();let running=Object.keys(store.sets).find(a=>!done(a)&&a!==k);
 if(running){alert('Finish '+running+' first. Its timer is still running.');return}
 if(done(k)&&locked(k)){alert('Complete the other paper of this mock to unlock the score and commentary.');return}
 if(!state(k)){let now=Date.now();store.sets[k]={start:now,end:now+bank[k].length*80000,answers:{},flags:{},unsure:{},first:{},at:{},idx:0};save()}
 clearView();week=days.find(d=>d.sets.includes(k)).week;active=k;review=done(k);idx=review?pos:state(k).idx;draw();if(!review){clock();interval=setInterval(clock,500)}
}
function clock(){if(!active||review)return;let secs=due(active);if(secs<=0){closePaper(active);home();return}let t=document.getElementById('clock');if(t){t.textContent=mmss(secs);t.classList.toggle('hot',secs<=120)}}
function jump(j){if(j<0||j>=bank[active].length)return;idx=j;if(!review){state(active).idx=j;save()}draw();window.scrollTo(0,0)}
function choose(j){if(review)return;if(due(active)<=0){clock();return}let s=state(active);if(s.first[idx]===undefined){s.first[idx]=j;s.at[idx]=Math.floor((Date.now()-s.start)/1000)}s.answers[idx]=j;save();draw()}
function flag(){let s=state(active);s.flags[idx]=!s.flags[idx];s.unsure[idx]=true;save();draw()}
function submit(){let k=active,n=bank[k].length-Object.keys(state(k).answers).length;if(!confirm('Submit '+k+' with '+n+' unanswered? Answers will be locked.'))return;resultScope='all';closePaper(k);if(locked(k))home();else results()}
function question(q){
 let pics=q.images?'<div class="pics">'+q.images.map((v,i)=>'<figure onclick="this.classList.toggle(\'big\')"><img alt="'+html(q.caps[i])+'" src="'+window.PHOTOS[v]+'"><figcaption>'+html(q.caps[i])+'</figcaption></figure>').join('')+'</div>':'';
 return pics+'<p class="stem">'+html(q.s)+'</p>'+(q.table?'<table>'+q.table.map((r,j)=>'<tr>'+r.map(cell=>j?'<td>'+html(cell)+'</td>':'<th>'+html(cell)+'</th>').join('')+'</tr>').join('')+'</table>':'');
}
function draw(){
 let k=active,s=state(k),qs=bank[k],n=qs.length,q=qs[idx],v=s.answers[idx],flagged=s.flags[idx],doneN=Object.keys(s.answers).length,rr=review;
 let grid=qs.map((o,j)=>'<button class="'+(rr?(s.answers[j]===o.k?'correct':'miss'):(s.answers[j]!==undefined?'sel':''))+(s.flags[j]?' flagged':'')+(j===idx?' current':'')+'" onclick="jump('+j+')">'+(j+1)+'</button>').join('');
 app.innerHTML='<div class="paper"><div class="row nav"><b>'+k+' &nbsp; '+(idx+1)+' / '+n+'</b><div class="timer" id="clock">'+(rr?'Review':mmss(Math.max(0,due(k))))+'</div>'+(rr?'<button onclick="results()">Results</button>':'<button class="'+(flagged?'tag':'')+'" onclick="flag()">'+(flagged?'Flagged ✓':'Flag')+'</button>')+'</div><div class="sub">'+(rr?html(q.id)+(q.es?' · ES '+q.es:'')+' · '+data.names[q.dom-1]:doneN+' answered · '+(n-doneN)+' blank · '+Object.values(s.flags).filter(Boolean).length+' flagged')+'</div><div class="card">'+question(q)+
 '<div class="choices">'+q.o.map((t,j)=>'<button '+(rr?'tabindex="-1"':'onclick="choose('+j+')"')+' class="'+(rr?(j===q.k?'correct':j===v?'miss':''):j===v?'sel':'')+'"><b>'+L[j]+'</b><span>'+html(t)+(rr&&j===v?'  · Your choice':'')+'</span></button>').join('')+'</div>'+
 (rr?'<div class="eyebrow">Best answer '+L[q.k]+' &nbsp; / &nbsp; '+(v===undefined?'Unanswered':v===q.k?'Correct':'Review')+'</div><p class="why">'+html(q.a)+'</p>'+answerLinks(q)+'<label>Reason for review <select onchange="store.errors[qid()]=this.value;save()">'+['Choose','Knowledge','Misread','Close options','Image or data','Time','Changed answer','Resolved'].map(t=>'<option '+(store.errors[q.id]===t?'selected':'')+'>'+t+'</option>').join('')+'</select></label>':'')+'</div>'+
 '<div class="row"><button '+(idx?'':'disabled')+' onclick="jump(idx-1)">Previous</button>'+(rr?'<button onclick="nextRisk()">Next error or guess</button>':'<button onclick="nextBlank()">Next blank</button>')+'<button class="main" '+(idx+1===n?'disabled':'')+' onclick="jump(idx+1)">Next</button></div><details '+(idx+1===n?'open':'')+'><summary>Question navigator · amber line marks flags</summary><div class="grid" style="margin-top:10px">'+grid+'</div></details>'+(rr?'':'<button onclick="submit()">Submit paper</button>')+'</div>'
}
function qid(){return bank[active][idx].id}
function nextWhere(test){for(let j=1;j<=bank[active].length;j++){let t=(j+idx)%bank[active].length;if(test(t)){jump(t);return}}alert('No matching items in this set.')}
function nextRisk(){nextWhere(i=>risky(active,i))}
function nextBlank(){nextWhere(i=>state(active).answers[i]===undefined)}
let resultScope='all';function scopeFilter(s){resultScope=s;results()}
function results(){
 nav('results');if(location.hash!=='#results')history.replaceState(null,'','#results');
 clearView();refresh();let keys=days.flatMap(z=>z.sets).filter(k=>done(k)&&!locked(k)),counts=data.names.map(()=>[0,0,0]),mistakes=[],tags={};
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
  return '<tr><td><button class="mini" onclick="openSet(\''+k+'\')">'+k+'</button></td><td>'+right+'/'+qs.length+'</td><td>'+un+'</td><td>'+(trios.join(' / ')||'–')+'</td><td>+'+gain+' / −'+loss+'</td><td>'+mmss(Math.floor((s.finished-s.start)/1000))+'</td></tr>'
 }).join('');
 const mocks=['M1','M2'].filter(k=>done(k+'A')&&done(k+'B')).map(k=>k+' &nbsp; '+(score(k+'A')+score(k+'B'))+'/180').join(' &nbsp; · &nbsp; ');
 window.retryList=mistakes;app.innerHTML=allStats()+'<h2 class="sep">Timed sets and retests</h2><p class="stats">'+mocks+'</p><p>Each set contributes once. A correct guess still needs review. A full mock appears after both papers have been submitted.</p><div class="card"><h2>Domains by marks lost</h2><div class="grid">'+[['all','All sets'],['recent','Last two mixed papers or sets'],['mocks','Full mocks']].map(pair=>'<button class="mini '+(resultScope===pair[0]?'sel':'')+'" onclick="scopeFilter(\''+pair[0]+'\')">'+pair[1]+'</button>').join('')+'</div><p class="sub">'+(observed.length?'Included sets · '+observed.join(', '):'No eligible sets completed yet.')+'</p><p class="sub">The final column counts wrong, unflagged answers. A small sample can be misleading. Look for a recurring decision after at least 15 attempts.</p><table><tr><th>Domain</th><th>Correct</th><th>Lost</th><th>Unflagged misses</th></tr>'+counts.map((v,i)=>[...v,i]).filter(z=>z[0]).sort((a,b)=>(b[0]-b[1])-(a[0]-a[1])).map(([n,c,u,j])=>'<tr><td>'+data.names[j]+'</td><td>'+c+'/'+n+'</td><td>'+(n-c)+'</td><td>'+u+'</td></tr>').join('')+'</table></div><div class="card"><h2>Submitted sets</h2><p class="sub">Select a set to inspect its answers. The 30s column shows correct answers in each consecutive group of 30. Changes show marks gained and lost by switching answers.</p><div style="overflow:auto"><table><tr><th>Set</th><th>Score</th><th>Blank</th><th>30s</th><th>Changes</th><th>Time</th></tr>'+stats+'</table></div></div>'+
 '<div class="card"><h2>Missed or uncertain · '+mistakes.length+'</h2><p class="sub">'+Object.entries(tags).map(([x,n])=>html(x)+' '+n).join(' · ')+'</p><p>Choose a question to retry before viewing its explanation. Mark it resolved after a successful delayed retest. Your original score stays on record.</p><div class="grid">'+mistakes.map(([k,i,id],j)=>'<button class="mini" onclick="retry('+j+')">'+k+' · '+(i+1)+'</button>').join('')+'</div></div><div class="row"><button onclick="backup()">Save progress file</button><label>Restore progress <input type="file" accept=".json" onchange="restore(this)"></label></div>';
}
function retry(j){
 let [k,i]=window.retryList[j],q=bank[k][i];app.innerHTML='<div class="paper"><div class="row"><h2>Delayed retest</h2><button onclick="results()">Back</button></div><div class="card">'+question(q)+'<div class="choices">'+q.o.map((t,n)=>'<button onclick="assess('+j+','+n+')"><b>'+L[n]+'</b>'+html(t)+'</button>').join('')+'</div><div id="feedback"></div></div></div>';window.scrollTo(0,0)
}
function assess(j,n){let [k,i]=window.retryList[j],q=bank[k][i];document.querySelectorAll('.choices button').forEach(b=>b.disabled=true);document.getElementById('feedback').innerHTML='<b>'+(n===q.k?'Correct':'Revisit this decision')+' · '+L[q.k]+'</b><p class="why">'+html(q.a)+'</p>'+answerLinks(q)+(n===q.k?'<button onclick="resolveRetry('+j+')">Mark resolved</button> ':'')+'<button onclick="results()">Keep for review</button>'}
function resolveRetry(j){let id=window.retryList[j][2];store.errors[id]='Resolved';logAnswer(index.get(id),index.get(id).k,false);study.records[id].flag=false;save();results()}

function allStats(){
 let total=questions.filter(q=>record(q.id).attempts),flags=questions.filter(q=>record(q.id).flag).length;
 return `<div class="row"><h1>Study progress</h1><a class="btn" href="#settings">Backup &amp; restore</a></div><section class="card"><div class="row"><h2>All collections</h2><button class="main" onclick="reviewFree()">Review errors and flags</button></div><p class="sub">${count(total.length)} attempted · ${count(flags)} flagged · ${count(questions.length)} available. Timed sets and untimed practice share the same question history.</p><div class="scroll"><table><tr><th>Source</th><th>Attempted</th><th>First correct</th><th>Latest correct</th><th>Flagged</th></tr>${Object.keys(books).map(b=>{const pool=questions.filter(q=>q.book===b),seen=pool.filter(q=>record(q.id).attempts);return '<tr><td><a href="#quiz/'+b+'">'+books[b]+'</a></td><td>'+seen.length+' / '+pool.length+'</td><td>'+seen.filter(q=>record(q.id).first===L[q.k]).length+'</td><td>'+seen.filter(q=>record(q.id).last===L[q.k]).length+'</td><td>'+pool.filter(q=>record(q.id).flag).length+'</td></tr>'}).join('')}</table></div></section>`
}

function pageURL(file,n=1){return '#reader/'+file+'/'+n}
function docRow(file){
 const d=library[file];return `<div class="row listing"><div><strong>${html(d.name)}</strong><span class="sub">${d.offset?'Original pp. '+(d.offset+1)+'–'+(d.offset+d.n):d.n+' pages'} · ${(d.bytes/1048576).toFixed(1)} MB</span></div><div class="grid"><a class="btn mini" href="${pageURL(file,study.notes[file]||1)}">${study.notes[file]?'Resume':'Read'}</a><a class="btn mini" target="_blank" rel="noopener" href="${file}">PDF ↗</a><a class="btn mini" href="${file}" download>Download</a></div></div>`
}
function resources(){
 app.innerHTML=`<div class="over">F Pros · ${Object.keys(library).length} PDFs</div><h1>Revision library</h1><p>Open a book in the reader or save its original pages. The historical volumes use consecutive page numbers across both files.</p><input type="search" placeholder="Find a book or case" id="findBook" aria-label="Find a book"><div id="shelves"></div>`;
 const update=()=>{let value=document.getElementById('findBook').value.toLowerCase();let list=Object.keys(library).filter(f=>(f+' '+library[f].name+' '+library[f].group).toLowerCase().includes(value));
 document.getElementById('shelves').innerHTML=Array.from(new Set(list.map(f=>library[f].group))).map(group=>`<section class="card library-group"><h2>${group}</h2>${list.filter(f=>library[f].group===group).map(docRow).join('')}</section>`).join('')||'<p>No documents matched.</p>'};
 document.getElementById('findBook').oninput=update;update()
}
let pagesPromise,pdfEngine,activePDF,pdfName,lastSearch='',textView=false;
function loadText(){
 if(!pagesPromise)pagesPromise=new Promise((resolve,reject)=>{
  const el=document.createElement('script');el.src='pages.js?v=1212c';el.onload=()=>resolve(window.PAGES);el.onerror=()=>{pagesPromise=null;reject(Error('Text index unavailable'))};document.head.append(el)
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
 app.innerHTML=`<div class="over">Study tools</div><h1>Offline &amp; backups</h1>
 <section class="card"><h2>Save the website on this device</h2><p>On GitHub Pages, save the full collection including all PDFs, search data and images. Keep this tab open until the check finishes. Reopen the same address and browser when offline.</p><button class="main" id="downloadAll" onclick="cacheAll()">Save for offline use</button> <span id="cacheState" role="status"></span><div class="bar"><i id="savedBar" style="width:0%"></i></div><p class="sub">Allow about 90 MB. Your browser may clear saved files if storage runs low. Export your progress regularly.</p></section>
 <section class="card"><h2>Move progress between devices</h2><p>Answers, flags, notes and timed scores are stored in this browser. Use the progress file when switching between your computer and your phone. The import also accepts the November F Pros website and the 47-day standalone calendar.</p><button onclick="backup()">Export progress</button><p class="sub">Choose a saved JSON file to restore.</p><input type="file" accept=".json" onchange="restore(this)" aria-label="Restore progress"></section>
 <section class="card"><h2>Exam timing</h2><p>Allow 120 minutes per 90-question paper. Aim for Q30 by 36 minutes, Q60 by 72 and Q90 by 108. Use the remaining 12 minutes for review. Answer every question.</p><a href="plan.pdf" target="_blank" rel="noopener">Open the 47-day study guide ↗</a></section>`
}
function backup(){
 const url=URL.createObjectURL(new Blob([JSON.stringify({version:'FPros-20261212',store,study})],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='FPros-progress-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
}
function validatePlan(s){
 if(!s||!s.ticks||!s.errors||typeof s.sets!=='object')throw Error();
 for(const [k,z] of Object.entries(s.sets)){
  if(!Object.hasOwn(bank,k)||!z.answers||!z.flags||!z.unsure||!z.first||!Number.isFinite(z.end)||!Number.isFinite(z.start)||!Number.isInteger(z.idx)||!bank[k][z.idx])throw Error();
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
   study=nextStudy;store=nextStore;refresh();syncResults();go('results')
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

window.addEventListener('hashchange',route);
refresh();syncResults();route();