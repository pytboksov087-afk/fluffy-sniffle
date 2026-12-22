(function(){
const DB_URL='https://woho-drive-default-rtdb.europe-west1.firebasedatabase.app/';
let db,offset=0,M=null;

function connect(){
 if(db)return true;
 if(!window.firebase){toast('Firebase не загрузился');return false}
 if(DB_URL.startsWith('ВСТАВ')){toast('Впишите адрес базы в mp.js');return false}
 firebase.initializeApp({databaseURL:DB_URL});
 db=firebase.database();
 db.ref('.info/serverTimeOffset').on('value',s=>offset=s.val()||0);
 return true;
}
const now=()=>Date.now()+offset;
const clean=s=>String(s||'Игрок').replace(/[<>&"']/g,'').slice(0,12);
const myData=()=>({n:clean(tg&&tg.initDataUnsafe&&tg.initDataUnsafe.user&&tg.initDataUnsafe.user.first_name),car:S.cur,paint:skin(S.cur).paint});
const hide=()=>$('modal').style.display='none';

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
 const res=await ref.transaction(v=>(v&&now()-v.created<3600000)?undefined:{created:now(),p:{a:myData()}});
 if(!res.committed)return toast('Код занят, нажмите ещё раз');
 enter(ref,'a',`<h2>Код: ${code}</h2><p style="margin-top:10px">Отправьте код другу и ждите.</p>`);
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

// Вместо бота двигаем машину соперника и отправляем свою позицию 10 раз в секунду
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
 if(t-p.sent>100){
  p.sent=t;
  m.ref.child('p/'+m.role+'/s').set({x:+p.x.toFixed(2),z:+p.z.toFixed(2),h:+p.h.toFixed(3),v:+p.v.toFixed(1),
   d:+(p.prog/TRACK.N*TRACK.len).toFixed(1),k:p.drifting?1:0});
 }
};

// Финиш: победитель тот, кто первым записал себя в базу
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

// Кнопка на вкладке «Дрифт»
const soloRender=render;
render=function(){
 soloRender();
 if(page==='race'&&tab==='drift'&&!car(S.cur).moto){
  $('main').insertAdjacentHTML('beforeend','<button class="big" id="mpBtn">👥 ИГРАТЬ С ДРУГОМ</button>');
  $('mpBtn').onclick=menu;
 }
};
render();
})();
