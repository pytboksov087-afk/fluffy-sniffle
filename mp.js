// ================== mp.js — БОССЫ + АДМИНКА + МУЛЬТИПЛЕЕР ==================
(function(){
const H = window.__NQ_HOOK__;
if(!H){ console.warn('Нет __NQ_HOOK__ в index.html'); return; }

const DB_URL='https://woho-drive-default-rtdb.europe-west1.firebasedatabase.app/';
const QUEUE_TIME=5000;
const SYNC_RATE=100;
const ADMIN_IDS=[1304104739];

let db,offset=0,M=null,mm=null,dragMatch=null,onlineRef=null,cloudReady=false,banned=false;

function connect(){
 if(db)return true;
 if(!window.firebase){console.warn('Firebase не загружен');return false}
 if(!firebase.apps.length)firebase.initializeApp({databaseURL:DB_URL});
 db=firebase.database();
 db.ref('.info/serverTimeOffset').on('value',s=>offset=s.val()||0);
 return true;
}
const now=()=>Date.now()+offset;
const clean=s=>String(s||'Игрок').replace(/[<>&"']/g,'').slice(0,12);
function getUserId(){
 let uid=window.Telegram&&Telegram.WebApp&&Telegram.WebApp.initDataUnsafe&&Telegram.WebApp.initDataUnsafe.user&&Telegram.WebApp.initDataUnsafe.user.id;
 if(!uid&&window.Telegram&&Telegram.WebApp&&Telegram.WebApp.initData){
  const m=Telegram.WebApp.initData.match(/user=([^&]+)/);
  if(m){try{uid=JSON.parse(decodeURIComponent(m[1])).id}catch(e){}}
 }
 return uid;
}
const myId=()=>String(getUserId()||'guest_'+Math.random().toString(36).slice(2,8));
const myName=()=>clean(window.Telegram&&Telegram.WebApp&&Telegram.WebApp.initDataUnsafe&&Telegram.WebApp.initDataUnsafe.user&&Telegram.WebApp.initDataUnsafe.user.first_name);
const getS=()=>H.S||{cash:0,cups:0,fuel:12,cur:'v1'};
const myData=()=>({n:myName(),car:getS().cur||'v1',paint:(H.skin?H.skin(getS().cur).paint:'#b5172f')});
const hide=()=>{const m=H.$('modal');if(m)m.style.display='none'};
const toastMsg=s=>{if(H.toast)H.toast(s);else alert(s)};

// ---------- 40 БОССОВ ----------
const EXTRA_BOSSES=[
 ['Дворовый Король','v1',100,145,600],['Ржавый Дэн','m412',110,150,800],['Шестёрка','v6',125,158,1000],
 ['Семёрка','v7',140,165,1300],['УАЗ-Танк','uaz',155,170,1600],['Восьмёрка','v8',170,175,2000],
 ['Нива-Зверь','niva',185,180,2400],['Волга-Гроза','volga',200,185,2800],['Четырка','v14',215,190,3200],
 ['Десятка','v10',230,195,3600],['Приора-Спорт','pr',245,200,4000],['Гранта-Боец','granta',260,205,4500],
 ['Веста-Ракета','vesta',275,210,5000],['Нексия-Тень','nexia',290,215,5600],['Солярис-Вихрь','solaris',305,220,6200],
 ['Рио-Молния','rio',320,225,6800],['AE86-Дрифтер','ae86',335,230,7500],['E30-Классик','e30',350,235,8200],
 ['Камри-Турбо','camry',365,240,9000],['Гольф-GTI','golf',380,245,9800],['W124-Легенда','w124',400,250,10600],
 ['Сильвия-Змей','s15',420,255,11500],['Сивик-Тайфун','civic',440,260,12400],['RX7-Самурай','rx7',460,265,13300],
 ['Марк-2-Дрифт','mark2',480,270,14200],['Эво-Ураган','evo',500,275,15100],['WRX-Шторм','wrx',520,280,16000],
 ['Супра-Демон','sup',540,285,17000],['R34-Бог','r34',560,290,18000],['Мустанг','mustang',600,295,19000],
 ['Хеллкэт-Ад','hellcat',650,300,21000],['M5-Бизнес','m5',700,305,23000],['G63-Кувалда','g63',750,310,25000],
 ['GT-R-Монстр','gtr',800,315,27000],['911-Турбо','p911',900,320,30000],['R8-Пилот','r8',1000,325,34000],
 ['Уракан-Огонь','huracan',1100,330,38000],['Макларен-Космос','mclaren',1250,340,45000],
 ['SF90-Феникс','sf90',1500,350,60000],['Хозяин Ночи','chiron',1900,420,100000]
];
try{const B=H.BOSSES;if(B){B.length=0;EXTRA_BOSSES.forEach(x=>B.push(x));}}catch(e){}
try{const S=H.S;if(S&&!localStorage.getItem('nq_boss_reset_v3')){S.boss=0;H.save();localStorage.setItem('nq_boss_reset_v3','1');}}catch(e){}

// ---------- ОБЛАКО ----------
const origSet=Storage.prototype.setItem;
Storage.prototype.setItem=function(k,v){
 origSet.call(this,k,v);
 if(k==='nq_save'&&db&&cloudReady&&!banned){
  const uid=myId();
  if(uid&&!uid.startsWith('guest_'))db.ref('users/'+uid+'/save').set(v);
 }
};
function loadCloud(){
 if(!connect())return;
 const uid=myId();if(!uid||uid.startsWith('guest_'))return;
 db.ref('users/'+uid+'/save').once('value').then(s=>{
  const v=s.val();
  if(v){try{Object.assign(H.S,JSON.parse(v));origSet.call(localStorage,'nq_save',v);cloudReady=true;H.render();toastMsg('☁️ Прогресс загружен');}catch(e){cloudReady=true}}
  else cloudReady=true;
 }).catch(()=>{cloudReady=true});
}

// ---------- ОНЛАЙН / БАН ----------
function startOnline(){
 if(!connect())return;
 const uid=myId(),ref=db.ref('online/'+uid),S=getS();
 ref.set({n:myName(),ts:now(),cash:Math.round(S.cash||0),cups:S.cups||0});
 ref.onDisconnect().remove();
 onlineRef=ref;
 setInterval(()=>{const s=getS();if(onlineRef&&!banned)onlineRef.update({cash:Math.round(s.cash||0),cups:s.cups||0,ts:now()})},5000);
}
function stopOnline(){if(onlineRef){onlineRef.onDisconnect().cancel();onlineRef.remove();onlineRef=null}}
function checkBan(){
 if(!connect())return;
 const uid=myId();
 db.ref('banned/'+uid).on('value',s=>{
  banned=!!s.val();
  if(banned){document.body.innerHTML='<div style="padding:40px;text-align:center;font-family:system-ui"><h1>⛔ Аккаунт заблокирован</h1></div>';stopOnline();}
 });
}

// ---------- РУЧНАЯ КОМНАТА (ДРИФТ) ----------
function menu(){
 if(H.tick)H.tick();
 if(getS().fuel<1)return toastMsg('Нет топлива');
 const modal=H.$('modal');if(!modal)return;
 modal.innerHTML=`<div class="card"><h2>👥 Игра с другом</h2>
  <button class="big" id="mpNew" type="button" style="margin-top:12px">Создать комнату</button>
  <input type="text" inputmode="numeric" maxlength="4" id="mpCode" placeholder="Код комнаты">
  <button class="btn acc" id="mpJoin" type="button" style="width:100%;margin-top:8px">Войти по коду</button>
  <div class="row" style="margin-top:14px"><button class="btn" id="mpClose" type="button" style="flex:1">Закрыть</button></div></div>`;
 modal.style.display='flex';
 H.$('mpClose').onclick=hide;
 H.$('mpNew').onclick=()=>create().catch(()=>toastMsg('Нет связи'));
 H.$('mpJoin').onclick=()=>join().catch(()=>toastMsg('Нет связи'));
}
async function create(){
 if(!connect())return;
 const code=String(1000+Math.floor(Math.random()*9000)),ref=db.ref('rooms/'+code);
 const res=await ref.transaction(v=>(v&&now()-v.created<3600000)?undefined:{created:now(),mode:'drift',p:{a:myData()}});
 if(!res.committed)return toastMsg('Код занят');
 enter(res.snapshot.ref,'a',`<h2>Код: ${code}</h2><p style="margin-top:10px">Отправьте другу.</p>`);
}
async function join(){
 const code=H.$('mpCode').value.trim();
 if(!/^\d{4}$/.test(code))return toastMsg('Введите 4 цифры');
 if(!connect())return;
 const ref=db.ref('rooms/'+code),host=(await ref.child('p/a').get()).val();
 if(!host||host.gone)return toastMsg('Комната не найдена');
 const res=await ref.child('p/b').transaction(v=>v?undefined:myData());
 if(!res.committed)return toastMsg('Занята');
 enter(ref,'b','<h2>Подключаемся…</h2>');
}
function enter(ref,role,html){
 const m=M={ref,role,other:role==='a'?'b':'a',foe:null,started:false,sent:false};
 ref.child('p/'+role).onDisconnect().update({gone:true});
 const modal=H.$('modal');if(!modal)return;
 modal.innerHTML=`<div class="card">${html}<div class="row" style="margin-top:14px"><button class="btn" id="mpClose2" type="button" style="flex:1">Закрыть</button></div></div>`;
 modal.style.display='flex';
 H.$('mpClose2').onclick=()=>leave(m);
 ref.child('p/'+m.other).on('value',s=>{
  const v=s.val();
  if(v&&!v.gone){m.foe=v;if(role==='a'&&!m.sent){m.sent=true;ref.child('startAt').set(now()+4000)}}
  else if(m.foe){if(H.P&&H.P.mp===m){H.P.win=true;H.endPlay('Соперник вышел')}else if(!m.started){toastMsg('Соперник вышел');leave(m);hide()}}
 });
 ref.child('startAt').on('value',s=>{if(s.val()&&!m.started)start(m,s.val())});
 ref.child('winner').on('value',s=>{const v=s.val();if(!v||!H.P||H.P.mp!==m)return;H.P.win=v===role;H.endPlay(H.P.win?'Соперник сдался':'Соперник финишировал')});
}
async function start(m,at){
 m.started=true;if(!m.foe)m.foe=(await m.ref.child('p/'+m.other).get()).val();
 hide();H.startDrift(true);if(!H.P||!m.foe)return leave(m);
 const T=H.TRACK,f=m.foe,side=m.role==='a'?-3:3;
 const pos=k=>({x:T.p[0][0]+T.n[0][0]*k,z:T.p[0][1]+T.n[0][1]*k});
 const id=(H.car(f.car)&&!H.car(f.car).moto)?f.car:'v1';
 H.P.mp=m;H.P.name=clean(f.n);H.P.botD=0;H.P.sent=0;H.P.lastN=0;H.P.count=Math.max(.5,(at-now())/1000);
 Object.assign(H.P,pos(side));Object.assign(H.P.me,pos(side));
 H.P.foe=Object.assign({m:H.model3d(id),paint:/^#[0-9a-f]{6}$/i.test(f.paint)?f.paint:'#2f6bff',spin:0,brake:false,h:T.h[0]},pos(-side));
}
function leave(m){
 ['p/'+m.other,'startAt','winner'].forEach(c=>m.ref.child(c).off());
 m.ref.child('p/'+m.role).onDisconnect().cancel();
 if(m.started)setTimeout(()=>m.ref.remove(),15000);else(m.role==='a'?m.ref:m.ref.child('p/b')).remove();
 if(M===m)M=null;
}
if(H.moveBot){
 const botMove=H.moveBot;
 H.moveBot=function(p,dt){
  if(!p.mp)return botMove(p,dt);
  const m=p.mp,s=m.foe&&m.foe.s,f=p.foe;
  if(s){const k=Math.min(1,10*dt);f.x+=(s.x-f.x)*k;f.z+=(s.z-f.z)*k;f.h+=H.wrap(s.h-f.h)*k;f.spin-=s.v*dt*3;p.botD=s.d;p.botPrev=s.k?H.skid(p,f,p.botPrev):null}
  const t=performance.now();
  if(t-p.sent>SYNC_RATE){p.sent=t;m.ref.child('p/'+m.role+'/s').set({x:+p.x.toFixed(2),z:+p.z.toFixed(2),h:+p.h.toFixed(3),v:+p.v.toFixed(1),d:+(p.prog/H.TRACK.N*H.TRACK.len).toFixed(1),k:p.drifting?1:0})}
 };
}
if(H.endPlay){
 const soloEnd=H.endPlay;
 H.endPlay=function(why){
  const p=H.P;if(!p||!p.mp)return soloEnd(why);
  H.P=null;H.$('play').style.display='none';
  const m=p.mp,claim=p.quit?m.other:p.win?m.role:null;
  const show=win=>{
   const pay=p.quit?0:Math.round(win?reward():40),cups=win?26:-10;
   H.S.cash+=pay;H.S.races++;if(win)H.S.wins++;H.S.cups=Math.max(0,H.S.cups+cups);
   H.save();H.render();leave(m);
   const modal=H.$('modal');
   if(modal){modal.innerHTML=`<div class="card"><span class="tag ${win?'':'red'}">${win?'ПОБЕДА':'ПОРАЖЕНИЕ'}</span><h2 style="margin:12px 0">+${H.money(pay)}</h2><p>${why}</p><p class="mut">🏆 ${cups>0?'+':''}${cups}</p></div>`;modal.style.display='flex'}
  };
  if(!claim)return show(false);
  m.ref.child('winner').transaction(v=>v||claim).then(r=>show(r.snapshot.val()===m.role)).catch(()=>show(false));
 };
}

// ---------- АВТОПОДБОР ----------
function mmMenu(mode){
 if(H.tick)H.tick();
 if(getS().fuel<1)return toastMsg('Нет топлива');
 const modal=H.$('modal');if(!modal)return;
 modal.innerHTML=`<div class="card"><h2>${mode==='drag'?'🏁 Быстрый драг':'💨 Быстрый дрифт'}</h2>
  <p class="mut" style="margin:8px 0">Ищем живого соперника. Нет — бот.</p>
  <button class="big" id="mmGo" type="button" style="margin-top:12px">🔍 НАЙТИ</button>
  <div class="row" style="margin-top:14px"><button class="btn" id="mmClose" type="button" style="flex:1">Закрыть</button></div></div>`;
 modal.style.display='flex';
 H.$('mmClose').onclick=hide;
 H.$('mmGo').onclick=()=>mmStart(mode);
}
async function mmStart(mode){
 if(!connect())return;if(getS().fuel<1)return toastMsg('Нет топлива');
 const uid=myId(),qref=db.ref('mm/'+mode+'/'+uid);
 await qref.set({id:uid,n:myName(),car:getS().cur||'v1',paint:(H.skin?H.skin(getS().cur).paint:'#b5172f'),mode,ts:now()});
 qref.onDisconnect().remove();
 mm={uid,ref:qref,mode,timer:null};
 const modal=H.$('modal');if(!modal)return;
 modal.innerHTML=`<div class="card"><h2>🔍 Поиск…</h2><p class="mut" style="margin:10px 0">Ждём…</p><button class="btn" id="mmCancel" type="button" style="width:100%">Отмена</button></div>`;
 modal.style.display='flex';
 H.$('mmCancel').onclick=()=>mmCancel();
 const listRef=db.ref('mm/'+mode);
 listRef.on('value',snap=>{
  if(!mm)return;const val=snap.val()||{};
  const foe=Object.values(val).find(p=>p.id!==uid&&now()-p.ts<12000);
  if(!foe)return;
  const matchId=[uid,foe.id].sort().join('_'),roomRef=db.ref('rooms/'+mode+'_'+matchId);
  const iAmHost=uid<foe.id,role=iAmHost?'a':'b',other=iAmHost?'b':'a';
  roomRef.transaction(v=>v||{created:now(),mode,p:{[role]:myData(),[other]:{n:clean(foe.n),car:foe.car,paint:foe.paint}},startAt:now()+3000}).then(res=>{
   if(!res.committed)return;
   listRef.off();qref.remove();db.ref('mm/'+mode+'/'+foe.id).remove();clearTimeout(mm.timer);
   const old=mm.mode;mm=null;
   if(old==='drift')enter(res.snapshot.ref,role,'<h2>Соперник найден!</h2>');
   else enterDrag(res.snapshot.ref,role,'<h2>Соперник найден!</h2>');
  });
 });
 mm.timer=setTimeout(()=>{
  if(!mm)return;listRef.off();qref.remove();const old=mm.mode;mm=null;hide();
  if(old==='drift')H.startDrift(true);else H.startRace(false);
 },QUEUE_TIME);
}
function mmCancel(){if(!mm)return;clearTimeout(mm.timer);mm.ref.remove();mm=null;hide()}

// ---------- ДРАГ МП ----------
function enterDrag(ref,role,html){
 const m=dragMatch={ref,role,other:role==='a'?'b':'a',foe:null,started:false,sent:false,foeS:null};
 ref.child('p/'+role).onDisconnect().update({gone:true});
 const modal=H.$('modal');if(!modal)return;
 modal.innerHTML=`<div class="card">${html}<div class="row" style="margin-top:14px"><button class="btn" id="dragClose" type="button" style="flex:1">Закрыть</button></div></div>`;
 modal.style.display='flex';
 H.$('dragClose').onclick=()=>leaveDrag(m);
 ref.child('p/'+m.other).on('value',s=>{
  const v=s.val();
  if(v&&!v.gone){m.foe=v;if(role==='a'&&!m.sent){m.sent=true;ref.child('startAt').set(now()+3000)}}
  else if(m.foe){if(H.R&&H.R.mp===m)endDragRace(true);else if(!m.started){toastMsg('Соперник вышел');leaveDrag(m);hide()}}
 });
 ref.child('startAt').on('value',s=>{if(s.val()&&!m.started){m.started=true;hide();startDragRace(m)}});
 ref.child('winner').on('value',s=>{const v=s.val();if(!v||!H.R||H.R.mp!==m)return;endDragRace(v===role)});
}
async function startDragRace(m){
 if(!m.foe)m.foe=(await m.ref.child('p/'+m.other).get()).val();
 if(!m.foe)return leaveDrag(m);
 H.startRace(false);if(!H.R)return;
 H.R.mp=m;H.R.name=clean(m.foe.n);
 const fc=H.car(m.foe.car)||{col:'#2f6bff',moto:false};
 const foeEl=H.$('foe');if(foeEl&&H.vSVG)foeEl.innerHTML='<b>'+H.R.name+'</b>'+H.vSVG(fc,{paint:m.foe.paint||fc.col},true);
 const rName=H.$('rName');if(rName)rName.textContent='vs '+H.R.name;
 m.ref.child('p/'+m.other+'/s').on('value',s=>{const v=s.val();if(v&&H.R&&H.R.mp===m)m.foeS=v});
}
function endDragRace(win){
 if(!H.R||!H.R.mp)return;const m=H.R.mp,claim=win?m.role:m.other;
 m.ref.child('winner').transaction(v=>v||claim).then(res=>{
  const isWin=res.snapshot.val()===m.role;
  if(H.R&&H.R.mp===m)H.R.foe.d=isWin?0:H.DIST+1;
  H.endRace(isWin);leaveDrag(m);
 });
}
function leaveDrag(m){
 ['p/'+m.other,'startAt','winner','p/'+m.other+'/s'].forEach(c=>m.ref.child(c).off());
 m.ref.child('p/'+m.role).onDisconnect().cancel();
 setTimeout(()=>m.ref.remove(),15000);if(dragMatch===m)dragMatch=null;
}
if(H.frame&&H.endRace&&!window.__dragFramePatched){
 window.__dragFramePatched=true;
 const soloFrame=H.frame;
 H.frame=function(dt){
  if(!H.R||!H.R.mp)return soloFrame(dt);
  const{me,foe}=H.R;H.R.t+=dt;H.step(me,dt);
  const s=H.R.mp.foeS;
  if(s){foe.d=s.d;foe.v=s.v;foe.g=s.g||foe.g}else foe.v=0;
  H.drawRace();
  if(me.d>=H.DIST||foe.d>=H.DIST){
   const x=me.d>=H.DIST?(H.DIST-(me.d-me.v*dt))/Math.max(1,me.v):2;
   const y=foe.d>=H.DIST?(H.DIST-(foe.d-foe.v*dt))/Math.max(1,foe.v):2;
   H.endRace(x<=y);return;
  }
  const t=performance.now();
  if(t-(H.R.mp.sent||0)>SYNC_RATE){
   H.R.mp.sent=t;H.R.mp.ref.child('p/'+H.R.mp.role+'/s').set({d:+me.d.toFixed(1),v:+me.v.toFixed(1),g:me.g,t:+H.R.t.toFixed(2)});
  }
 };
 const soloEndRace=H.endRace;
 H.endRace=function(win){
  const p=H.R;if(!p||!p.mp)return soloEndRace(win);
  const m=p.mp;leaveDrag(m);p.mp=null;soloEndRace(win);
 };
}

// ---------- АДМИНКА ----------
function isAdmin(){const uid=getUserId();return uid&&ADMIN_IDS.map(String).includes(String(uid))}

function adminMenu(){
 if(!isAdmin())return toastMsg('Нет доступа');
 const modal=H.$('modal');if(!modal)return;
 modal.innerHTML=`<div class="card"><h2>🛠 Админ-панель</h2>
  <button class="big" id="admUsers" type="button">👥 Активные пользователи</button>
  <button class="big alt" id="admSelf" type="button">+$10 000 себе</button>
  <div class="row" style="margin-top:14px"><button class="btn" id="admClose" type="button" style="flex:1">Закрыть</button></div></div>`;
 modal.style.display='flex';
 H.$('admClose').onclick=hide;
 H.$('admSelf').onclick=()=>{H.S.cash+=10000;H.save();H.render();toastMsg('+$10 000')};
 H.$('admUsers').onclick=()=>{ adminUsers(); };
}

function adminUsers(){
 if(!window.firebase){
  return toastMsg('Firebase SDK не загружен');
 }
 if(!connect()){
  return toastMsg('Firebase не подключён');
 }
 const modal=H.$('modal');
 if(!modal){
  return toastMsg('Окно modal не найдено');
 }
 modal.innerHTML='<div class="card"><h2>👥 Онлайн</h2><div id="admList" style="max-height:50vh;overflow-y:auto;text-align:left">Загрузка…</div><div class="row" style="margin-top:14px"><button class="btn" id="admClose2" type="button" style="flex:1">Закрыть</button></div></div>';
 modal.style.display='flex';
 H.$('admClose2').onclick=hide;

 db.ref('online').once('value').then(snap=>{
  renderOnlineList(snap.val());
 }).catch(err=>{
  const list=H.$('admList');
  if(list) list.innerHTML='<p class="mut">Ошибка чтения: '+err.message+'</p>';
 });

 db.ref('online').on('value',snap=>{
  renderOnlineList(snap.val());
 });
}

function renderOnlineList(val){
 const list=H.$('admList');
 if(!list) return;
 val=val||{};
 const arr=Object.entries(val).map(([id,u])=>({id,...u})).sort((a,b)=>(b.ts||0)-(a.ts||0));
 if(!arr.length){
  list.innerHTML='<p class="mut">Никого нет онлайн</p>';
  return;
 }
 list.innerHTML=arr.map(u=>`<button class="btn" type="button" style="width:100%;margin-top:6px;text-align:left" data-admpick="${u.id}">${u.n||'Игрок'} · ID ${String(u.id).slice(0,8)}… · ${H.money?H.money(u.cash||0):'$'+(u.cash||0)} · 🏆 ${u.cups||0}</button>`).join('');
 list.querySelectorAll('[data-admpick]').forEach(btn=>{
  btn.onclick=()=>adminPlayer(btn.getAttribute('data-admpick'));
 });
}

function adminPlayer(id){
 if(!isAdmin()||!connect())return;
 const modal=H.$('modal');if(!modal)return;
 modal.innerHTML=`<div class="card"><h2>Игрок ${id.slice(0,8)}…</h2>
  <input type="text" inputmode="numeric" id="admSum" placeholder="Сумма $" style="margin-top:8px">
  <button class="btn acc" id="admAdd" type="button" style="width:100%;margin-top:8px">➕ Добавить деньги</button>
  <button class="btn" id="admSub" type="button" style="width:100%;margin-top:6px">➖ Забрать деньги</button>
  <button class="btn red" id="admReset" type="button" style="width:100%;margin-top:6px">🗑 Обнулить аккаунт</button>
  <button class="btn red" id="admBan" type="button" style="width:100%;margin-top:6px">⛔ Бан</button>
  <button class="btn acc" id="admUnban" type="button" style="width:100%;margin-top:6px">✅ Разбан</button>
  <div class="row" style="margin-top:14px"><button class="btn" id="admClose3" type="button" style="flex:1">Закрыть</button></div></div>`;
 modal.style.display='flex';
 H.$('admClose3').onclick=hide;
 H.$('admAdd').onclick=()=>{const s=Math.floor(+H.$('admSum').value);if(!(s>0))return toastMsg('Сумма');db.ref('users/'+id+'/save').transaction(str=>{if(!str)return str;try{const o=JSON.parse(str);o.cash=(o.cash||0)+s;return JSON.stringify(o)}catch(e){return str}}).then(()=>toastMsg('Начислено +'+(H.money?H.money(s):s)))};
 H.$('admSub').onclick=()=>{const s=Math.floor(+H.$('admSum').value);if(!(s>0))return toastMsg('Сумма');db.ref('users/'+id+'/save').transaction(str=>{if(!str)return str;try{const o=JSON.parse(str);o.cash=Math.max(0,(o.cash||0)-s);return JSON.stringify(o)}catch(e){return str}}).then(()=>toastMsg('Списано -'+(H.money?H.money(s):s)))};
 H.$('admReset').onclick=()=>{db.ref('users/'+id+'/save').remove().then(()=>db.ref('admin/reset/'+id).set(now())).then(()=>toastMsg('Обнулён'))};
 H.$('admBan').onclick=()=>{db.ref('banned/'+id).set(now()).then(()=>toastMsg('Забанен'))};
 H.$('admUnban').onclick=()=>{db.ref('banned/'+id).remove().then(()=>toastMsg('Разбанен'))};
}

function listenReset(){
 if(!connect())return;const uid=myId();if(!uid||uid.startsWith('guest_'))return;
 db.ref('admin/reset/'+uid).on('value',s=>{const v=s.val();if(v){origSet.call(localStorage,'nq_save','');localStorage.removeItem('nq_save');location.reload()}});
}
function addAdminBtn(){
 if(!isAdmin())return;
 const h=document.querySelector('header');
 if(h&&!H.$('admBtn')){
  h.insertAdjacentHTML('beforeend','<button class="chip" id="admBtn">🛠</button>');
  H.$('admBtn').onclick=adminMenu;
 }
}
setTimeout(()=>{checkBan();startOnline();loadCloud();listenReset();addAdminBtn();},1500);
setTimeout(addAdminBtn,3000);
setTimeout(addAdminBtn,6000);

// ---------- КНОПКИ ----------
if(H.render){
 const oldRender=H.render;
 H.render=function(){
  oldRender();
  addAdminBtn();
  document.querySelectorAll('.tag.red').forEach(el=>{if(/^БОСС \d+\/5$/.test(el.textContent))el.textContent=el.textContent.replace('/5','/'+H.BOSSES.length)});
  if(H.page==='race'&&H.tab==='drift'&&!H.$('mmDrift')){
   const main=H.$('main');if(main){
    main.insertAdjacentHTML('beforeend','<button class="big alt" id="mmDrift" type="button">⚡ БЫСТРЫЙ ДРИФТ</button><button class="big" id="mpBtn" type="button">👥 ИГРАТЬ С ДРУГОМ</button>');
    H.$('mmDrift').onclick=()=>mmMenu('drift');
    H.$('mpBtn').onclick=menu;
   }
  }
  if(H.page==='race'&&H.tab==='drag'&&!H.$('mmDrag')){
   const main=H.$('main');if(main){
    main.insertAdjacentHTML('beforeend','<button class="big alt" id="mmDrag" type="button" style="margin-top:8px">⚡ БЫСТРЫЙ ДРАГ</button>');
    H.$('mmDrag').onclick=()=>mmMenu('drag');
   }
  }
 };
 H.render();
}
})();
