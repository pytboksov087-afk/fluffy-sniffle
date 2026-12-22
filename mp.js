(function(){
// ================== НАСТРОЙКА ==================
const DB_URL='https://woho-drive-default-rtdb.europe-west1.firebasedatabase.app/';
const QUEUE_TIME=5000;
const SYNC_RATE=100;
const ADMIN_IDS=[1304104739]; // твой Telegram ID

let db,offset=0,M=null,mm=null,dragMatch=null,onlineRef=null,userRef=null;
let banned=false,cloudReady=false;

// ================== ПОДКЛЮЧЕНИЕ ==================
function connect(){
 if(db)return true;
 if(!window.firebase){toast('Firebase не загрузился');return false}
 if(!firebase.apps.length)firebase.initializeApp({databaseURL:DB_URL});
 db=firebase.database();
 db.ref('.info/serverTimeOffset').on('value',s=>offset=s.val()||0);
 return true;
}
const now=()=>Date.now()+offset;
const clean=s=>String(s||'Игрок').replace(/[<>&"']/g,'').slice(0,12);
const myId=()=>String(tg&&tg.initDataUnsafe&&tg.initDataUnsafe.user?tg.initDataUnsafe.user.id:'guest_'+Math.random().toString(36).slice(2,8));
const myName=()=>clean(tg&&tg.initDataUnsafe&&tg.initDataUnsafe.user&&tg.initDataUnsafe.user.first_name);
const myData=()=>({n:myName(),car:S.cur,paint:skin(S.cur).paint});
const hide=()=>{const m=$('modal');if(m)m.style.display='none'};

// ================== 40 БОССОВ ==================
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
try{if(typeof BOSSES!=='undefined'){BOSSES.length=0;EXTRA_BOSSES.forEach(b=>BOSSES.push(b))}}catch(e){}
try{if(typeof S!=='undefined'&&!localStorage.getItem('nq_boss_reset_v2')){S.boss=0;save();localStorage.setItem('nq_boss_reset_v2','1')}}catch(e){}

// ================== ОБЛАЧНОЕ СОХРАНЕНИЕ ==================
function loadCloud(){
 if(!connect())return;
 const uid=myId();if(!uid||uid.startsWith('guest_'))return;
 userRef=db.ref('users/'+uid);
 userRef.once('value').then(s=>{
  const v=s.val();
  if(v&&v.save){
   try{
    const cloud=JSON.parse(v.save);
    Object.assign(S,cloud);
    localStorage.setItem('nq_save',v.save);
    cloudReady=true;
    render();
    toast('☁️ Прогресс загружен из облака');
   }catch(e){cloudReady=true}
  }else{
   cloudReady=true;
   pushSave(S);
  }
  if(onlineRef)onlineRef.update({n:myName(),cash:Math.round(S.cash),cups:S.cups,ts:now()});
 }).catch(()=>{cloudReady=true});
}
function pushSave(state){
 if(!db||!cloudReady||banned)return;
 const uid=myId();if(!uid||uid.startsWith('guest_'))return;
 db.ref('users/'+uid+'/save').set(JSON.stringify(state));
 if(onlineRef)onlineRef.update({cash:Math.round(state.cash),cups:state.cups,ts:now()});
}
window.__pushSave=pushSave;
setInterval(()=>{
 if(!db||!cloudReady||banned)return;
 const uid=myId();if(!uid||uid.startsWith('guest_'))return;
 db.ref('users/'+uid+'/save').set(JSON.stringify(S));
},10000);

// ================== ОНЛАЙН ==================
function startOnline(){
 if(!connect())return;
 const uid=myId(),ref=db.ref('online/'+uid);
 ref.set({n:myName(),ts:now(),cash:Math.round(S.cash),cups:S.cups});
 ref.onDisconnect().remove();
 onlineRef=ref;
 setInterval(()=>{
  if(banned||!onlineRef)return;
  onlineRef.update({cash:Math.round(S.cash),cups:S.cups,ts:now()});
 },5000);
}
function stopOnline(){if(onlineRef){onlineRef.onDisconnect().cancel();onlineRef.remove();onlineRef=null}}

// ================== БАН ==================
function checkBan(){
 if(!connect())return;
 const uid=myId();
 db.ref('banned/'+uid).on('value',s=>{
  banned=!!s.val();
  if(banned){
   document.body.innerHTML='<div style="padding:40px;text-align:center;font-family:system-ui"><h1>⛔ Аккаунт заблокирован</h1><p style="opacity:.7;margin-top:10px">Обратитесь к администратору.</p></div>';
   stopOnline();
  }
 });
}

// ================== РУЧНАЯ КОМНАТА ==================
function menu(){
 tick();if(S.fuel<1)return toast('Нет топлива');
 modal(`<h2>👥 Игра с другом</h2>
  <button class="big" id="mpNew" style="margin-top:12px">Создать комнату</button>
  <input type="text" inputmode="numeric" maxlength="4" id="mpCode" placeholder="Код комнаты">
  <button class="btn acc" id="mpJoin" style="width:100%;margin-top:8px">Войти по коду</button>`);
 $('mpNew').onclick=()=>create().catch(()=>toast('Нет связи'));
 $('mpJoin').onclick=()=>join().catch(()=>toast('Нет связи'));
}
async function create(){
 if(!connect())return;
 const code=String(1000+Math.floor(Math.random()*9000)),ref=db.ref('rooms/'+code);
 const res=await ref.transaction(v=>(v&&now()-v.created<3600000)?undefined:{created:now(),mode:'drift',p:{a:myData()}});
 if(!res.committed)return toast('Код занят');
 enter(res.snapshot.ref,'a',`<h2>Код: ${code}</h2><p style="margin-top:10px">Отправьте другу.</p>`);
}
async function join(){
 const code=$('mpCode').value.trim();
 if(!/^\d{4}$/.test(code))return toast('Введите 4 цифры');
 if(!connect())return;
 const ref=db.ref('rooms/'+code),host=(await ref.child('p/a').get()).val();
 if(!host||host.gone)return toast('Комната не найдена');
 const res=await ref.child('p/b').transaction(v=>v?undefined:myData());
 if(!res.committed)return toast('Занята');
 enter(ref,'b','<h2>Подключаемся…</h2>');
}
function enter(ref,role,html){
 const m=M={ref,role,other:role==='a'?'b':'a',foe:null,started:false,sent:false};
 ref.child('p/'+role).onDisconnect().update({gone:true});
 modal(html);
 $('modal').querySelector('[data-a=close]').addEventListener('click',()=>leave(m));
 ref.child('p/'+m.other).on('value',s=>{
  const v=s.val();
  if(v&&!v.gone){m.foe=v;if(role==='a'&&!m.sent){m.sent=true;ref.child('startAt').set(now()+4000)}}
  else if(m.foe){if(P&&P.mp===m){P.win=true;endPlay('Соперник вышел')}else if(!m.started){toast('Соперник вышел');leave(m);hide()}}
 });
 ref.child('startAt').on('value',s=>{if(s.val()&&!m.started)start(m,s.val())});
 ref.child('winner').on('value',s=>{const v=s.val();if(!v||!P||P.mp!==m)return;P.win=v===role;endPlay(P.win?'Соперник сдался':'Соперник финишировал')});
}
async function start(m,at){
 m.started=true;if(!m.foe)m.foe=(await m.ref.child('p/'+m.other).get()).val();
 hide();startDrift(true);if(!P||!m.foe)return leave(m);
 const T=TRACK,f=m.foe,side=m.role==='a'?-3:3;
 const pos=k=>({x:T.p[0][0]+T.n[0][0]*k,z:T.p[0][1]+T.n[0][1]*k});
 const id=car(f.car)&&!car(f.car).moto?f.car:'v1';
 P.mp=m;P.name=clean(f.n);P.botD=0;P.sent=0;P.lastN=0;P.count=Math.max(.5,(at-now())/1000);
 Object.assign(P,pos(side));Object.assign(P.me,pos(side));
 P.foe=Object.assign({m:model3d(id),paint:/^#[0-9a-f]{6}$/i.test(f.paint)?f.paint:'#2f6bff',spin:0,brake:false,h:T.h[0]},pos(-side));
}
const botMove=moveBot;
moveBot=function(p,dt){
 if(!p.mp)return botMove(p,dt);
 const m=p.mp,s=m.foe&&m.foe.s,f=p.foe;
 if(s){const k=Math.min(1,10*dt);f.x+=(s.x-f.x)*k;f.z+=(s.z-f.z)*k;f.h+=wrap(s.h-f.h)*k;f.spin-=s.v*dt*3;p.botD=s.d;p.botPrev=s.k?skid(p,f,p.botPrev):null}
 const t=performance.now();
 if(t-p.sent>SYNC_RATE){p.sent=t;m.ref.child('p/'+m.role+'/s').set({x:+p.x.toFixed(2),z:+p.z.toFixed(2),h:+p.h.toFixed(3),v:+p.v.toFixed(1),d:+(p.prog/TRACK.N*TRACK.len).toFixed(1),k:p.drifting?1:0})}
};
const soloEnd=endPlay;
endPlay=function(why){
 const p=P;if(!p||!p.mp)return soloEnd(why);
 P=null;$('play').style.display='none';
 const m=p.mp,claim=p.quit?m.other:p.win?m.role:null;
 const show=win=>{
  const pay=p.quit?0:Math.round(win?reward():40),cups=win?26:-10;
  S.cash+=pay;S.races++;if(win)S.wins++;S.cups=Math.max(0,S.cups+cups);
  save();render();leave(m);
  modal(`<span class="tag ${win?'':'red'}">${win?'ПОБЕДА':'ПОРАЖЕНИЕ'}</span><h2 style="margin:12px 0">+${money(pay)}</h2><p>${why}</p><p class="mut">🏆 ${cups>0?'+':''}${cups}</p>`);
 };
 if(!claim)return show(false);
 m.ref.child('winner').transaction(v=>v||claim).then(r=>show(r.snapshot.val()===m.role)).catch(()=>show(false));
};
function leave(m){
 ['p/'+m.other,'startAt','winner'].forEach(c=>m.ref.child(c).off());
 m.ref.child('p/'+m.role).onDisconnect().cancel();
 if(m.started)setTimeout(()=>m.ref.remove(),15000);else(m.role==='a'?m.ref:m.ref.child('p/b')).remove();
 if(M===m)M=null;
}

// ================== АВТОПОДБОР ==================
function mmMenu(mode){
 tick();if(S.fuel<1)return toast('Нет топлива');
 modal(`<h2>${mode==='drag'?'🏁 Быстрый драг':'💨 Быстрый дрифт'}</h2>
  <p class="mut" style="margin:8px 0">Ищем живого соперника. Нет — бот.</p>
  <button class="big" id="mmGo" style="margin-top:12px">🔍 НАЙТИ</button>`);
 $('mmGo').onclick=()=>mmStart(mode);
}
async function mmStart(mode){
 if(!connect())return;if(S.fuel<1)return toast('Нет топлива');
 const uid=myId(),qref=db.ref('mm/'+mode+'/'+uid);
 await qref.set({id:uid,n:myName(),car:S.cur,paint:skin(S.cur).paint,mode,ts:now()});
 qref.onDisconnect().remove();
 mm={uid,ref:qref,mode,timer:null};
 modal(`<h2>🔍 Поиск…</h2><p class="mut" style="margin:10px 0">Ждём…</p><button class="btn" id="mmCancel" style="width:100%">Отмена</button>`);
 $('mmCancel').onclick=()=>mmCancel();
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
  if(old==='drift')startDrift(true);else startRace(false);
 },QUEUE_TIME);
}
function mmCancel(){if(!mm)return;clearTimeout(mm.timer);mm.ref.remove();mm=null;hide()}

// ================== ДРАГ ==================
function enterDrag(ref,role,html){
 const m=dragMatch={ref,role,other:role==='a'?'b':'a',foe:null,started:false,sent:false,foeS:null};
 ref.child('p/'+role).onDisconnect().update({gone:true});
 modal(html);
 $('modal').querySelector('[data-a=close]').addEventListener('click',()=>leaveDrag(m));
 ref.child('p/'+m.other).on('value',s=>{
  const v=s.val();
  if(v&&!v.gone){m.foe=v;if(role==='a'&&!m.sent){m.sent=true;ref.child('startAt').set(now()+3000)}}
  else if(m.foe){if(R&&R.mp===m)endDragRace(true);else if(!m.started){toast('Соперник вышел');leaveDrag(m);hide()}}
 });
 ref.child('startAt').on('value',s=>{if(s.val()&&!m.started){m.started=true;hide();startDragRace(m)}});
 ref.child('winner').on('value',s=>{const v=s.val();if(!v||!R||R.mp!==m)return;endDragRace(v===role)});
}
async function startDragRace(m){
 if(!m.foe)m.foe=(await m.ref.child('p/'+m.other).get()).val();
 if(!m.foe)return leaveDrag(m);
 startRace(false);if(!R)return;
 R.mp=m;R.name=clean(m.foe.n);
 const fc=car(m.foe.car)||car('v1');
 $('foe').innerHTML='<b>'+R.name+'</b>'+vSVG(fc,{paint:m.foe.paint||fc.col},true);
 $('foe').className='lane'+(fc.moto?' moto':'');$('rName').textContent='vs '+R.name;
 m.ref.child('p/'+m.other+'/s').on('value',s=>{const v=s.val();if(v&&R&&R.mp===m)m.foeS=v});
}
function endDragRace(win){
 if(!R||!R.mp)return;const m=R.mp,claim=win?m.role:m.other;
 m.ref.child('winner').transaction(v=>v||claim).then(res=>{
  const isWin=res.snapshot.val()===m.role;
  if(R&&R.mp===m)R.foe.d=isWin?0:DIST+1;
  endRace(isWin);leaveDrag(m);
 });
}
function leaveDrag(m){
 ['p/'+m.other,'startAt','winner','p/'+m.other+'/s'].forEach(c=>m.ref.child(c).off());
 m.ref.child('p/'+m.role).onDisconnect().cancel();
 setTimeout(()=>m.ref.remove(),15000);if(dragMatch===m)dragMatch=null;
}
const soloFrame=frame;
frame=function(dt){
 if(!R||!R.mp)return soloFrame(dt);
 const{me,foe}=R;R.t+=dt;step(me,dt);
 const s=R.mp.foeS;
 if(s){foe.d=s.d;foe.v=s.v;foe.g=s.g||foe.g}else foe.v=0;
 drawRace();
 if(me.d>=DIST||foe.d>=DIST){
  const x=me.d>=DIST?(DIST-(me.d-me.v*dt))/Math.max(1,me.v):2;
  const y=foe.d>=DIST?(DIST-(foe.d-foe.v*dt))/Math.max(1,foe.v):2;
  endRace(x<=y);return;
 }
 const t=performance.now();
 if(t-(R.mp.sent||0)>SYNC_RATE){
  R.mp.sent=t;R.mp.ref.child('p/'+R.mp.role+'/s').set({d:+me.d.toFixed(1),v:+me.v.toFixed(1),g:me.g,t:+R.t.toFixed(2)});
 }
};
const soloEndRace=endRace;
endRace=function(win){
 const p=R;if(!p||!p.mp)return soloEndRace(win);
 const m=p.mp;leaveDrag(m);p.mp=null;soloEndRace(win);
};

// ================== АДМИН-МЕНЮ ==================
function isAdmin(){const u=tg&&tg.initDataUnsafe&&tg.initDataUnsafe.user;return u&&ADMIN_IDS.includes(u.id)}

function adminMenu(){
 if(!isAdmin())return toast('Нет доступа');
 modal(`<h2>🛠 Админ-панель</h2>
  <button class="big" id="admUsers">👥 Активные пользователи</button>
  <button class="big alt" id="admSelf">+$10 000 себе</button>`);
 $('admSelf').onclick=()=>{S.cash+=10000;save();render();toast('+$10 000')};
 $('admUsers').onclick=adminUsers;
}

function adminUsers(){
 if(!connect())return;
 modal(`<h2>👥 Онлайн</h2><div id="admList" style="max-height:50vh;overflow-y:auto;text-align:left">Загрузка…</div>`);
 db.ref('online').on('value',snap=>{
  const list=document.getElementById('admList');if(!list)return;
  const val=snap.val()||{};
  const arr=Object.entries(val).map(([id,u])=>({id,...u})).sort((a,b)=>b.ts-a.ts);
  if(!arr.length){list.innerHTML='<p class="mut">Никого нет онлайн</p>';return}
  list.innerHTML=arr.map(u=>`<button class="btn" style="width:100%;margin-top:6px;text-align:left" data-a="admPick" data-v="${u.id}">${u.n||'Игрок'} · ID ${u.id.slice(0,8)}… · ${money(u.cash||0)} · 🏆 ${u.cups||0}</button>`).join('');
 });
}

function adminPlayer(id){
 if(!isAdmin()||!connect())return;
 modal(`<h2>Игрок ${id.slice(0,8)}…</h2>
  <input type="text" inputmode="numeric" id="admSum" placeholder="Сумма $" style="margin-top:8px">
  <button class="btn acc" id="admAdd" style="width:100%;margin-top:8px">➕ Добавить деньги</button>
  <button class="btn" id="admSub" style="width:100%;margin-top:6px">➖ Забрать деньги</button>
  <button class="btn red" id="admReset" style="width:100%;margin-top:6px">🗑 Обнулить аккаунт</button>
  <button class="btn red" id="admBan" style="width:100%;margin-top:6px">⛔ Бан</button>
  <button class="btn acc" id="admUnban" style="width:100%;margin-top:6px">✅ Разбан</button>`);
 $('admAdd').onclick=()=>{
  const s=Math.floor(+$('admSum').value);if(!(s>0))return toast('Сумма');
  db.ref('users/'+id+'/save').transaction(str=>{
   if(!str)return str;
   try{const o=JSON.parse(str);o.cash=(o.cash||0)+s;return JSON.stringify(o)}catch(e){return str}
  }).then(()=>toast('Начислено +'+money(s)));
 };
 $('admSub').onclick=()=>{
  const s=Math.floor(+$('admSum').value);if(!(s>0))return toast('Сумма');
  db.ref('users/'+id+'/save').transaction(str=>{
   if(!str)return str;
   try{const o=JSON.parse(str);o.cash=Math.max(0,(o.cash||0)-s);return JSON.stringify(o)}catch(e){return str}
  }).then(()=>toast('Списано -'+money(s)));
 };
 $('admReset').onclick=()=>{db.ref('users/'+id+'/save').remove().then(()=>db.ref('admin/reset/'+id).set(now())).then(()=>toast('Обнулён'))};
 $('admBan').onclick=()=>{db.ref('banned/'+id).set(now()).then(()=>toast('Забанен'))};
 $('admUnban').onclick=()=>{db.ref('banned/'+id).remove().then(()=>toast('Разбанен'))};
}

// ================== СЛУШАТЕЛИ ==================
function listenReset(){
 if(!connect())return;const uid=myId();if(!uid||uid.startsWith('guest_'))return;
 db.ref('admin/reset/'+uid).on('value',s=>{
  const v=s.val();if(v){localStorage.removeItem('nq_save');location.reload()}
 });
}
function listenCloudSave(){
 if(!connect())return;const uid=myId();if(!uid||uid.startsWith('guest_'))return;
 db.ref('users/'+uid+'/save').on('value',s=>{
  const str=s.val();if(!str||!cloudReady)return;
  try{
   const o=JSON.parse(str);
   if(o.cash!==S.cash){S.cash=o.cash;save();render();toast('💰 Баланс обновлён: '+money(S.cash))}
   if(o.cups!==S.cups){S.cups=o.cups;save();render()}
  }catch(e){}
 });
}

// ================== СТАРТ ==================
setTimeout(()=>{
 checkBan();
 startOnline();
 loadCloud();
 listenReset();
 listenCloudSave();
 if(isAdmin()&&!document.getElementById('admBtn')){
  const h=document.querySelector('header');
  if(h){h.insertAdjacentHTML('beforeend','<button class="chip" id="admBtn">🛠</button>');document.getElementById('admBtn').onclick=adminMenu}
 }
},1500);

// ================== КНОПКИ / СЧЁТЧИК БОССОВ ==================
const soloRender=render;
render=function(){
 soloRender();
 document.querySelectorAll('.tag.red').forEach(el=>{if(/^БОСС \d+\/5$/.test(el.textContent))el.textContent=el.textContent.replace('/5','/'+BOSSES.length)});
 if(page==='race'&&!car(S.cur).moto){
  if(tab==='drift'){
   $('main').insertAdjacentHTML('beforeend','<button class="big alt" id="mmDrift">⚡ БЫСТРЫЙ ДРИФТ</button>');
   $('mmDrift').onclick=()=>mmMenu('drift');
   $('main').insertAdjacentHTML('beforeend','<button class="big" id="mpBtn">👥 ИГРАТЬ С ДРУГОМ</button>');
   $('mpBtn').onclick=menu;
  }
  if(tab==='drag'){
   $('main').insertAdjacentHTML('beforeend','<button class="big alt" id="mmDrag" style="margin-top:8px">⚡ БЫСТРЫЙ ДРАГ</button>');
   $('mmDrag').onclick=()=>mmMenu('drag');
  }
 }
};
render();
})();
