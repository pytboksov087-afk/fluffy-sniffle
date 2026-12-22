(function(){
// ================== НАСТРОЙКА ==================
const DB_URL='https://woho-drive-default-rtdb.europe-west1.firebasedatabase.app/';
const QUEUE_TIME=5000;   // сколько ждём живого соперника (мс)
const SYNC_RATE=100;     // частота синхронизации позиций (мс)

let db,offset=0,M=null,mm=null,dragMatch=null;

// ================== ПОДКЛЮЧЕНИЕ ==================
function connect(){
 if(db)return true;
 if(!window.firebase){toast('Firebase не загрузился');return false}
 if(DB_URL.startsWith('ВСТАВ')){toast('Впишите адрес базы в mp.js');return false}
 if(!firebase.apps.length)firebase.initializeApp({databaseURL:DB_URL});
 db=firebase.database();
 db.ref('.info/serverTimeOffset').on('value',s=>offset=s.val()||0);
 return true;
}
const now=()=>Date.now()+offset;
const clean=s=>String(s||'Игрок').replace(/[<>&"']/g,'').slice(0,12);
const myId=()=>String(tg&&tg.initDataUnsafe&&tg.initDataUnsafe.user?tg.initDataUnsafe.user.id:'guest_'+Math.random().toString(36).slice(2,8));
const myData=()=>({n:clean(tg&&tg.initDataUnsafe&&tg.initDataUnsafe.user&&tg.initDataUnsafe.user.first_name),car:S.cur,paint:skin(S.cur).paint});
const hide=()=>{const m=$('modal');if(m)m.style.display='none'};

// ================== РУЧНАЯ КОМНАТА (ДРИФТ) ==================
function menu(){
 tick();
 if(S.fuel<1)return toast('Нет топлива');
 modal(`<h2>👥 Игра с другом</h2>
  <button class="big" id="mpNew" style="margin-top:12px">Создать комнату</button>
  <input type="text" inputmode="numeric" maxlength="4" id="mpCode" placeholder="Код комнаты">
  <button class="btn acc" id="mpJoin" style="width:100%;margin-top:8px">Войти по коду</button>`);
 $('mpNew').onclick=()=>create().catch(()=>toast('Нет связи с сервером'));
 $('mpJoin').onclick=()=>join().catch(()=>toast('Нет связи с сервером'));
}

async function create(){
 if(!connect())return;
 const code=String(1000+Math.floor(Math.random()*9000)),ref=db.ref('rooms/'+code);
 const res=await ref.transaction(v=>(v&&now()-v.created<3600000)?undefined:{created:now(),mode:'drift',p:{a:myData()}});
 if(!res.committed)return toast('Код занят, нажмите ещё раз');
 enter(res.snapshot.ref,'a',`<h2>Код: ${code}</h2><p style="margin-top:10px">Отправьте код другу и ждите.</p>`);
}

async function join(){
 const code=$('mpCode').value.trim();
 if(!/^\d{4}$/.test(code))return toast('Введите 4 цифры');
 if(!connect())return;
 const ref=db.ref('rooms/'+code),host=(await ref.child('p/a').get()).val();
 if(!host||host.gone)return toast('Комната не найдена');
 const res=await ref.child('p/b').transaction(v=>v?undefined:myData());
 if(!res.committed)return toast('Комната занята');
 enter(ref,'b','<h2>Подключаемся…</h2>');
}

function enter(ref,role,html){
 const m=M={ref,role,other:role==='a'?'b':'a',foe:null,started:false,sent:false};
 ref.child('p/'+role).onDisconnect().update({gone:true});
 modal(html);
 $('modal').querySelector('[data-a=close]').addEventListener('click',()=>leave(m));

 ref.child('p/'+m.other).on('value',s=>{
  const v=s.val();
  if(v&&!v.gone){
   m.foe=v;
   if(role==='a'&&!m.sent){m.sent=true;ref.child('startAt').set(now()+4000)}
  }else if(m.foe){
   if(P&&P.mp===m){P.win=true;endPlay('Соперник вышел')}
   else if(!m.started){toast('Соперник вышел');leave(m);hide()}
  }
 });
 ref.child('startAt').on('value',s=>{if(s.val()&&!m.started)start(m,s.val())});
 ref.child('winner').on('value',s=>{
  const v=s.val();
  if(!v||!P||P.mp!==m)return;
  P.win=v===role;
  endPlay(P.win?'Соперник сдался':'Соперник финишировал первым');
 });
}

async function start(m,at){
 m.started=true;
 if(!m.foe)m.foe=(await m.ref.child('p/'+m.other).get()).val();
 hide();
 startDrift(true);
 if(!P||!m.foe)return leave(m);
 const T=TRACK,f=m.foe,side=m.role==='a'?-3:3;
 const pos=k=>({x:T.p[0][0]+T.n[0][0]*k,z:T.p[0][1]+T.n[0][1]*k});
 const id=car(f.car)&&!car(f.car).moto?f.car:'v1';
 P.mp=m;P.name=clean(f.n);P.botD=0;P.sent=0;P.lastN=0;
 P.count=Math.max(.5,(at-now())/1000);
 Object.assign(P,pos(side));Object.assign(P.me,pos(side));
 P.foe=Object.assign({m:model3d(id),paint:/^#[0-9a-f]{6}$/i.test(f.paint)?f.paint:'#2f6bff',spin:0,brake:false,h:T.h[0]},pos(-side));
}

// ================== ПЕРЕХВАТ ДВИЖЕНИЯ БОТА (ДРИФТ) ==================
const botMove=moveBot;
moveBot=function(p,dt){
 if(!p.mp)return botMove(p,dt);
 const m=p.mp,s=m.foe&&m.foe.s,f=p.foe;
 if(s){
  const k=Math.min(1,10*dt);
  f.x+=(s.x-f.x)*k;f.z+=(s.z-f.z)*k;f.h+=wrap(s.h-f.h)*k;
  f.spin-=s.v*dt*3;p.botD=s.d;
  p.botPrev=s.k?skid(p,f,p.botPrev):null;
 }
 const t=performance.now();
 if(t-p.sent>SYNC_RATE){
  p.sent=t;
  m.ref.child('p/'+m.role+'/s').set({x:+p.x.toFixed(2),z:+p.z.toFixed(2),h:+p.h.toFixed(3),v:+p.v.toFixed(1),
   d:+(p.prog/TRACK.N*TRACK.len).toFixed(1),k:p.drifting?1:0});
 }
};

// ================== ПЕРЕХВАТ ФИНИША (ДРИФТ) ==================
const soloEnd=endPlay;
endPlay=function(why){
 const p=P;
 if(!p||!p.mp)return soloEnd(why);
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
 if(m.started)setTimeout(()=>m.ref.remove(),15000);
 else(m.role==='a'?m.ref:m.ref.child('p/b')).remove();
 if(M===m)M=null;
}

// ================== АВТОПОДБОР (ДРИФТ + ДРАГ) ==================
function mmMenu(mode){
 tick();
 if(S.fuel<1)return toast('Нет топлива');
 const title=mode==='drag'?'🏁 Быстрый драг':'💨 Быстрый дрифт';
 modal(`<h2>${title}</h2>
  <p class="mut" style="margin:8px 0">Ищем живого соперника. Если никого нет — гонка с ботом.</p>
  <button class="big" id="mmGo" style="margin-top:12px">🔍 НАЙТИ СОПЕРНИКА</button>`);
 $('mmGo').onclick=()=>mmStart(mode);
}

async function mmStart(mode){
 if(!connect())return;
 if(S.fuel<1)return toast('Нет топлива');

 const uid=myId(),name=clean(tg&&tg.initDataUnsafe&&tg.initDataUnsafe.user&&tg.initDataUnsafe.user.first_name);
 const qref=db.ref('mm/'+mode+'/'+uid);

 await qref.set({id:uid,n:name,car:S.cur,paint:skin(S.cur).paint,mode,ts:now()});
 qref.onDisconnect().remove();
 mm={uid,ref:qref,mode,timer:null};

 modal(`<h2>🔍 Поиск…</h2><p class="mut" id="mmSt" style="margin:10px 0">Ждём живого игрока…</p>
  <button class="btn" id="mmCancel" style="width:100%;margin-top:8px">Отмена</button>`);
 $('mmCancel').onclick=()=>mmCancel();

 const listRef=db.ref('mm/'+mode);
 listRef.on('value',snap=>{
  if(!mm)return;
  const val=snap.val()||{};
  const foe=Object.values(val).find(p=>p.id!==uid&&now()-p.ts<12000);
  if(!foe)return;

  const matchId=[uid,foe.id].sort().join('_');
  const roomRef=db.ref('rooms/'+mode+'_'+matchId);
  const iAmHost=uid<foe.id;
  const role=iAmHost?'a':'b',other=iAmHost?'b':'a';

  roomRef.transaction(v=>{
   if(v)return v;
   return{created:now(),mode,p:{[role]:myData(),[other]:{n:clean(foe.n),car:foe.car,paint:foe.paint}},startAt:now()+3000};
  }).then(res=>{
   if(!res.committed)return;
   listRef.off();
   qref.remove();
   db.ref('mm/'+mode+'/'+foe.id).remove();
   clearTimeout(mm.timer);
   const oldMode=mm.mode;
   mm=null;
   if(oldMode==='drift')enter(res.snapshot.ref,role,'<h2>Соперник найден!</h2>');
   else enterDrag(res.snapshot.ref,role,'<h2>Соперник найден!</h2>');
  });
 });

 mm.timer=setTimeout(()=>{
  if(!mm)return;
  listRef.off();
  qref.remove();
  const oldMode=mm.mode;
  mm=null;
  hide();
  if(oldMode==='drift')startDrift(true);
  else startRace(false);
 },QUEUE_TIME);
}

function mmCancel(){
 if(!mm)return;
 clearTimeout(mm.timer);
 mm.ref.remove();
 mm=null;
 hide();
}

// ================== ДРАГ ЧЕРЕЗ КОМНАТУ ==================
function enterDrag(ref,role,html){
 const m=dragMatch={ref,role,other:role==='a'?'b':'a',foe:null,started:false,sent:false,foeS:null};
 ref.child('p/'+role).onDisconnect().update({gone:true});
 modal(html);
 $('modal').querySelector('[data-a=close]').addEventListener('click',()=>leaveDrag(m));

 ref.child('p/'+m.other).on('value',s=>{
  const v=s.val();
  if(v&&!v.gone){
   m.foe=v;
   if(role==='a'&&!m.sent){m.sent=true;ref.child('startAt').set(now()+3000)}
  }else if(m.foe){
   if(R&&R.mp===m){endDragRace(true)}
   else if(!m.started){toast('Соперник вышел');leaveDrag(m);hide()}
  }
 });
 ref.child('startAt').on('value',s=>{
  if(s.val()&&!m.started){m.started=true;hide();startDragRace(m)}
 });
 ref.child('winner').on('value',s=>{
  const v=s.val();
  if(!v||!R||R.mp!==m)return;
  endDragRace(v===role);
 });
}

async function startDragRace(m){
 if(!m.foe)m.foe=(await m.ref.child('p/'+m.other).get()).val();
 if(!m.foe)return leaveDrag(m);

 startRace(false);
 if(!R)return;

 R.mp=m;
 R.name=clean(m.foe.n);
 const fc=car(m.foe.car)||car('v1');
 $('foe').innerHTML='<b>'+R.name+'</b>'+vSVG(fc,{paint:m.foe.paint||fc.col},true);
 $('foe').className='lane'+(fc.moto?' moto':'');
 $('rName').textContent='vs '+R.name;

 // Слушаем позицию соперника
 m.ref.child('p/'+m.other+'/s').on('value',s=>{
  const v=s.val();
  if(!v||!R||R.mp!==m)return;
  m.foeS=v;
 });
}

function endDragRace(win){
 if(!R||!R.mp)return;
 const m=R.mp;
 const claim=win?m.role:m.other;
 m.ref.child('winner').transaction(v=>v||claim).then(res=>{
  const isWin=res.snapshot.val()===m.role;
  if(R&&R.mp===m){
   R.foe.d=isWin?0:DIST+1;
  }
  endRace(isWin);
  leaveDrag(m);
 });
}

function leaveDrag(m){
 ['p/'+m.other,'startAt','winner','p/'+m.other+'/s'].forEach(c=>m.ref.child(c).off());
 m.ref.child('p/'+m.role).onDisconnect().cancel();
 setTimeout(()=>m.ref.remove(),15000);
 if(dragMatch===m)dragMatch=null;
}

// ================== ПЕРЕХВАТ frame ДЛЯ ДРАГА ==================
const soloFrame=frame;
frame=function(dt){
 if(!R||!R.mp)return soloFrame(dt);

 const{me,foe}=R;
 R.t+=dt;
 step(me,dt);

 const s=R.mp.foeS;
 if(s){
  foe.d=s.d;foe.v=s.v;foe.g=s.g||foe.g;
 }else{
  // Ждём данные соперника — не двигаем бота
  foe.v=0;
 }

 drawRace();

 if(me.d>=DIST||foe.d>=DIST){
  const x=me.d>=DIST?(DIST-(me.d-me.v*dt))/Math.max(1,me.v):2;
  const y=foe.d>=DIST?(DIST-(foe.d-foe.v*dt))/Math.max(1,foe.v):2;
  endRace(x<=y);
  return;
 }

 const t=performance.now();
 if(t-(R.mp.sent||0)>SYNC_RATE){
  R.mp.sent=t;
  R.mp.ref.child('p/'+R.mp.role+'/s').set({
   d:+me.d.toFixed(1),v:+me.v.toFixed(1),g:me.g,t:+R.t.toFixed(2)
  });
 }
};

// ================== ПЕРЕХВАТ endRace ==================
const soloEndRace=endRace;
endRace=function(win){
 const p=R;
 if(!p||!p.mp)return soloEndRace(win);
 const m=p.mp;
 leaveDrag(m);
 p.mp=null;
 soloEndRace(win);
};

// ================== КНОПКИ НА ЭКРАНЕ ==================
const soloRender=render;
render=function(){
 soloRender();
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
