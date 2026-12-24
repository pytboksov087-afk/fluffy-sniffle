(function(){
'use strict';
const CFG={apiKey:'AIzaSyAxo4LWngAAIUqg9yiQdd36hhtQtXMwGOM',databaseURL:'https://woho-drive-default-rtdb.europe-west1.firebasedatabase.app/'};
const ADMIN_TG=1304104739;
const user=(tg&&tg.initDataUnsafe&&tg.initDataUnsafe.user)||{};

// ===== 40 боссов =====
const NAMES=['Ржавый Дэн','Шнурок','Батя','Валера Жига','Серый','Кирпич','Таксист Гоги','Студент','Дядя Миша','Лёха Турбо','Марго','Физрук','Цыган','Барон','Клаксон','Шумахер с района','Ведьма','Молот','Самурай','Японец','Крот','Фантом','Гроза МКАДа','Кобра','Доктор','Немец','Профессор','Валькирия','Танкист','Итальянец','Шторм','Банкир','Пуля','Химера','Монарх','Призрак','Император','Легенда','Тень','Хозяин ночи'];
const pool=CARS.filter(c=>!c.moto);
BOSSES.splice(0,BOSSES.length,...NAMES.map((n,i)=>{
 const hp=Math.round(100+i*1800/39),v=Math.round(150+i*270/39),prize=Math.round((600+i*i*40)/100)*100;
 const c=pool.reduce((a,b)=>Math.abs(b.hp-hp)<Math.abs(a.hp-hp)?b:a);
 return[n,c.id,hp,v,prize];
}));
const soloDrag=vDrag;
vDrag=()=>soloDrag().replace(/БОСС (\d+)\/5</,'БОСС $1/'+BOSSES.length+'<');

let db=null,uid=null,offset=0,banned=false,lastSig='',subs=[],banBanner=null;
const now=()=>Date.now()+offset;
const dayKey=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const num=v=>Number(v)||0;
const myName=()=>String(user.first_name||user.username||('Игрок '+String(uid||'').slice(0,4))).slice(0,16);
const me=()=>({n:myName(),car:S.cur,paint:skin(S.cur).paint,uid:uid});
const isAdmin=()=>Number(user.id)===ADMIN_TG;
const playerKey=()=>String(user.id||uid||('a'+Math.random().toString(36).slice(2,8)));
function publishPresence(){
 if(!db||!uid||banned)return;
 const ref=db.ref('online/'+playerKey());
 ref.onDisconnect().remove().catch(()=>{});
 ref.set({n:myName(),uid:uid,t:now()}).catch(()=>{});
}

try{
 firebase.initializeApp(CFG);
 db=firebase.database();
 db.ref('.info/serverTimeOffset').on('value',s=>offset=s.val()||0);
 firebase.auth().onAuthStateChanged(u=>{
  subs.forEach(r=>r.off());subs=[];
  if(!u){uid=null;firebase.auth().signInAnonymously().catch(()=>toast('Онлайн недоступен'));return}
  uid=u.uid;lastSig='';banned=false;
  listen();publish();publishPresence();
 });
}catch(e){db=null;toast('Firebase не подключился')}

function sub(path,fn){const r=db.ref(path);r.on('value',fn,()=>{});subs.push(r)}

// ===== Бан =====
function showBanScreen(){
 document.body.innerHTML=`
  <style>
   @keyframes fadeInBan{from{opacity:0;transform:scale(.96)}to{opacity:1;transform:scale(1)}}
   @keyframes pulseBan{0%,100%{box-shadow:0 0 0 0 rgba(255,46,82,.6)}50%{box-shadow:0 0 0 16px rgba(255,46,82,0)}}
  </style>
  <div style="position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:24px;background:radial-gradient(circle at 50% 20%,#2a0a12 0%,#12040a 60%,#05060a 100%);font-family:system-ui,-apple-system,Roboto,sans-serif;color:#fff;text-align:center;animation:fadeInBan .4s ease-out">
   <div style="max-width:360px;width:100%;background:linear-gradient(160deg,#2a0f18,#14060c);border:1px solid #5a1a2a;border-radius:28px;padding:32px 22px;animation:pulseBan 2.4s infinite">
    <div style="width:88px;height:88px;margin:0 auto 18px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ff6b81,#b8002e);display:flex;align-items:center;justify-content:center;font-size:44px;box-shadow:0 0 40px rgba(255,46,82,.55)">⛔</div>
    <h1 style="font-size:26px;font-weight:900;letter-spacing:.5px;margin-bottom:10px">Вы забанены администратором</h1>
    <p style="color:#c9a4ad;font-size:14px;line-height:1.5;margin-bottom:18px">Доступ к игре ограничен. Если считаете бан ошибкой — свяжитесь с администратором.</p>
    <div style="display:inline-block;background:#12060a;border:1px solid #5a1a2a;border-radius:14px;padding:10px 16px;font-size:13px;color:#ff8a9a">Ваш ID: ${esc(user.id||'—')}</div>
   </div>
  </div>`;
}
function showBanBanner(){
 if(banBanner)return;
 banBanner=document.createElement('div');
 banBanner.id='banBanner';
 banBanner.style.cssText=`position:fixed;left:12px;right:12px;top:calc(12px + env(safe-area-inset-top,0px));z-index:9998;display:flex;align-items:center;gap:12px;padding:14px 16px;border-radius:18px;background:linear-gradient(135deg,#ff2e52,#b8002e);color:#fff;font-weight:800;font-size:14px;box-shadow:0 10px 30px rgba(255,46,82,.45);border:1px solid #ff8a9a;animation:banSlide .3s ease-out;`;
 banBanner.innerHTML=`<span style="font-size:22px">⛔</span><div>Вы забанены администратором</div>`;
 const st=document.createElement('style');
 st.textContent='@keyframes banSlide{from{opacity:0;transform:translateY(-20px)}to{opacity:1;transform:translateY(0)}}';
 document.head.appendChild(st);
 document.body.appendChild(banBanner);
 setTimeout(showBanScreen,1200);
}
function listen(){
 const id=playerKey();
 sub('ban/'+id,s=>{
  banned=!!s.val();
  if(banned){
   if(document.body.dataset.banScreen==='1')return;
   document.body.dataset.banScreen='1';
   if(document.getElementById('app')&&document.getElementById('main'))showBanBanner();
   else showBanScreen();
  }
 });
 sub('gifts/'+id,s=>{
  const g=s.val();if(!g)return;
  db.ref('gifts/'+id).remove().then(()=>{
   if(g.resetAll){
    const fresh={cash:1500,own:{v1:{up:{},paint:'#b5172f'},alpha50:{up:{},paint:'#c8102e'}},cur:'v1',cups:0,wins:0,races:0,boss:0,fuel:12,fuelT:Date.now(),trip:null,day:'',q:{},done:{},hist:[1.38,4.12,1.08,2.04],bet:100,auto:'2,00',autoOn:true,sound:S.sound,bestD:0,bestS:0};
    Object.keys(fresh).forEach(k=>S[k]=fresh[k]);
    save();if(!R&&!P)render();
    toast('🔄 Аккаунт обнулён администратором');
    return;
   }
   S.cash+=num(g.cash);if(g.fuel)S.fuel=12;if(g.resetCups)S.cups=0;S.cups+=num(g.cups);
   save();if(!R&&!P)render();toast('🎁 Изменения от администратора');
  }).catch(()=>{});
 });
 sub('announce',s=>{
  const a=s.val();if(!a||!a.text||a.t===S.seenAnnounce)return;
  S.seenAnnounce=a.t;save();
  setTimeout(()=>toast('📢 '+String(a.text).slice(0,120)),2500);
 });
}

// ===== Топ =====
function publish(){
 if(!uid||banned)return;
 const key=playerKey(),d={n:myName(),username:String(user.username||''),cups:S.cups,wins:S.wins,bestD:S.bestD,bestS:S.bestS,t:now()};
 const sig=JSON.stringify(d);if(sig===lastSig)return;lastSig=sig;
 db.ref('players/'+key).set(d).catch(()=>{lastSig=''});
 if(uid&&playerKey()!==uid)db.ref('players/'+uid).remove().catch(()=>{});
}
setInterval(publish,5000);
setInterval(publishPresence,30000);

function players(){
 // Read the complete server snapshot (not a possibly stale local get() cache).
 return db.ref('players').once('value').then(s=>{
  const l=[];
  s.forEach(c=>{
   const value=c.val(),p=value&&typeof value==='object'?value:{};
   l.push(Object.assign({},p,{id:c.key,n:p.n||('Игрок '+c.key)}));
  });
  l.sort((a,b)=>num(b.cups)-num(a.cups));
  return l;
 });
}
function loadTop(){
 const box=$('topBox');if(!box)return;
 if(!uid){box.textContent='Нет связи с сервером.';return}
 publish();
 players().then(l=>{
  if(!$('topBox'))return;
  const allPlayers=l;
  $('topBox').innerHTML=(allPlayers.map((p,i)=>`<div class="row" style="padding:10px 6px;${p.id===playerKey()?'color:#e4ff1a':''}"><b>${i+1}. ${esc(p.n)}</b><b>🏆 ${num(p.cups)}</b></div><div class="mut" style="padding:0 6px">ID: ${esc(p.id)} · побед ${num(p.wins)} · дрифт ${num(p.bestD)} · стант ${num(p.bestS)}</div>`).join(''))||'Пока никого нет';
 }).catch(()=>{if($('topBox'))$('topBox').textContent='Не удалось загрузить топ'});
}
vTop=()=>{setTimeout(loadTop,0);return '<div class="card" id="topBox">Загрузка…</div>'};

// ===== Подбор =====
let busy=false;
function find(mode,bot,online){
 if(busy)return;if(!db||!uid||banned)return bot();
 busy=true;
 const q=db.ref('queue/'+mode),room=db.ref('rooms').push().key;
 let ref=db.ref('rooms/'+room),role='a',done=false,hosting=false,timers=[],left=5;
 modal('<h2>🔎 Ищем соперника…</h2><p id="mpSec" style="font-size:40px;margin-top:10px">5</p>');
 const close=$('modal').querySelector('[data-a=close]');close.textContent='Отмена';
 const stop=()=>{done=true;busy=false;timers.forEach(clearTimeout);clearInterval(tick5);ref.child('startAt').off();if(hosting){q.onDisconnect().cancel();q.transaction(v=>v&&v.room===room?null:v).catch(()=>{})}};
 const abandon=()=>ref.child('p/'+role).update({gone:true}).catch(()=>{});
 const toBot=()=>{if(done)return;stop();abandon();$('modal').style.display='none';bot()};
 close.addEventListener('click',()=>{if(done)return;stop();abandon()});
 const tick5=setInterval(()=>{if(left>0)left--;if($('mpSec'))$('mpSec').textContent=left},1000);
 const begin=at=>{if(done)return;stop();const other=role==='a'?'b':'a';ref.child('p/'+other).get().then(s=>{const foe=s.val();$('modal').style.display='none';if(!foe||foe.gone||!foe.car){abandon();return bot()}ref.child('p/'+role).onDisconnect().update({gone:true});online({ref,role,other,foe,at})}).catch(()=>{$('modal').style.display='none';bot()})};
 timers.push(setTimeout(toBot,9000));
 ref.child('p/a').set(me()).then(()=>{
  if(done)return;
  let taken=null;
  return q.transaction(v=>{if(v&&v.uid!==uid&&now()-v.t<8000){taken=v;return null}taken=null;return{uid:uid,room:room,t:now()}}).then(res=>{
   if(done){if(!taken)q.transaction(v=>v&&v.room===room?null:v);return}
   if(!res.committed)return toBot();
   if(taken){ref=db.ref('rooms/'+taken.room);role='b';const at=now()+3500;return ref.child('p/b').set(me()).then(()=>ref.child('startAt').set(at)).then(()=>begin(at))}
   hosting=true;q.onDisconnect().remove();ref.child('startAt').on('value',s=>{if(s.val())begin(s.val())});
   timers.push(setTimeout(()=>{let mine=false;q.transaction(v=>{mine=!!(v&&v.room===room);return mine?null:v}).then(()=>{if(done)return;if(mine)toBot();else timers.push(setTimeout(toBot,2500))}).catch(toBot)},5000));
  });
 }).catch(toBot);
}

// ===== Общая логика =====
function watch(m,clock,end){
 m.mine=null;m.fin=null;m.over=false;m.sent=0;m.end=end;
 m.ref.child('p/'+m.other).on('value',s=>{if(s.val())m.foe=s.val()});
 m.ref.child('fin/'+m.other).on('value',s=>{m.fin=s.val()});
 m.timer=setInterval(()=>{
  const gone=!!m.foe.gone;
  if(m.mine!==null){
   if(m.fin!==null)decide(m,m.mine<m.fin||(m.mine===m.fin&&m.role==='a'),'Финиш');
   else if(gone||(m.foe.s&&m.foe.s.t>m.mine)||Date.now()-m.doneAt>8000)decide(m,true,'Вы финишировали первым');
  }else{
   const t=clock();if(t===null)return;
   if(m.fin!==null&&t>=m.fin)decide(m,false,'Соперник финишировал первым');
   else if(gone)decide(m,true,'Соперник вышел');
  }
 },200);
}
function finished(m,t){m.mine=+t.toFixed(3);m.doneAt=Date.now();m.ref.child('fin/'+m.role).set(m.mine).catch(()=>{})}
function drop(m){if(m.over)return;m.over=true;clearInterval(m.timer);m.ref.child('p/'+m.role).update({gone:true}).catch(()=>{});clean(m)}
function clean(m){m.ref.child('p/'+m.other).off();m.ref.child('fin/'+m.other).off();m.ref.child('p/'+m.role).onDisconnect().cancel();setTimeout(()=>m.ref.remove().catch(()=>{}),30000)}
function decide(m,win,why){if(m.over)return;m.over=true;clearInterval(m.timer);clean(m);m.end(win,why)}
function send(m,s){const t=performance.now();if(t-m.sent<100)return;m.sent=t;m.ref.child('p/'+m.role+'/s').set(s).catch(()=>{})}

const foeCar=(f,fallback)=>{const c=car(f.car);if(c)return c;const myHp=stats().hp,minHp=myHp*0.7,maxHp=myHp*1.3;let list=CARS.filter(x=>!x.moto&&x.hp>=minHp&&x.hp<=maxHp);if(!list.length){const sorted=CARS.filter(x=>!x.moto).sort((a,b)=>Math.abs(a.hp-myHp)-Math.abs(b.hp-myHp));list=[sorted[0]]}return list[Math.floor(Math.random()*list.length)]};
const foePaint=f=>/^#[0-9a-f]{6}$/i.test(f.paint)?f.paint:'#2f6bff';
// ===== Драг вдвоём =====
const soloRace=startRace;
function onlineDrag(m){setTimeout(()=>{soloRace(false);if(!R){m.over=false;return drop(m)}const f=m.foe,fc=foeCar(f);R.mp=m;R.name=String(f.n).slice(0,16);$('rName').textContent='vs '+R.name+' · онлайн';$('foe').innerHTML='<b>'+esc(R.name)+'</b>'+vSVG(fc,{paint:foePaint(f)},true);$('foe').className='lane'+(fc.moto?' moto':'');watch(m,()=>R&&R.mp===m?R.t:null,win=>{if(R&&R.mp===m)endRace(win)})},Math.max(0,m.at-2000-now()))}
startRace=function(boss){if(boss)return soloRace(true);tick();if(S.fuel<1)return toast('Нет топлива: +1 каждую минуту');find(car(S.cur).moto?'drag_moto':'drag_car',()=>soloRace(false),onlineDrag)};
const soloFrame=frame;
frame=function(dt){
 if(!R.mp)return soloFrame(dt);
 const m=R.mp,my=R.me,foe=R.foe,before=my.d,s=m.foe.s;
 R.t+=dt;step(my,dt);
 if(s){foe.d+=(s.d-foe.d)*Math.min(1,10*dt);foe.v=s.v}
 R.peak=Math.max(R.peak,my.v*3.6);
 if((engT+=dt)>.09){engT=0;beep(40+my.rpm*18,.1,.025)}
 send(m,{d:+my.d.toFixed(1),v:+my.v.toFixed(1),t:+R.t.toFixed(2)});
 if(my.d>=DIST){R.t-=dt*(1-(DIST-before)/(my.d-before));R.state='wait';finished(m,R.t);toast('Финиш! Ждём результат…')}
 drawRace();
};
const soloQuit=ACT.quit;
ACT.quit=()=>{if(R&&R.mp)drop(R.mp);soloQuit()};

// ===== Дрифт вдвоём =====
const soloDrift=startDrift;
function onlineDrift(m){
 soloDrift(true);if(!P){m.over=false;return drop(m)}
 const T=TRACK,f=m.foe,side=m.role==='a'?-3:3,pos=k=>({x:T.p[0][0]+T.n[0][0]*k,z:T.p[0][1]+T.n[0][1]*k});
 const fc=foeCar(f),id=fc.moto?'v1':fc.id;
 P.mp=m;P.name=String(f.n).slice(0,16);P.botD=0;P.lastN=0;P.count=Math.max(.5,(m.at-now())/1000);
 Object.assign(P,pos(side));Object.assign(P.me,pos(side));
 P.foe=Object.assign({m:model3d(id),paint:foePaint(f),spin:0,brake:false,h:T.h[0]},pos(-side));
 const run=P;
 watch(m,()=>P===run?run.t:null,(win,why)=>{P=run;run.decided=true;run.win=win;endPlay(why)});
}
startDrift=function(race){
 if(!race)return soloDrift(false);
 if(car(S.cur).moto)return toast('Дрифт только для машин');
 tick();if(S.fuel<1)return toast('Нет топлива: +1 каждую минуту');
 find('drift',()=>soloDrift(true),onlineDrift);
};
const soloBot=moveBot;
moveBot=function(p,dt){
 if(!p.mp)return soloBot(p,dt);
 const m=p.mp,s=m.foe.s,f=p.foe;
 if(s&&s.x!==undefined){const k=Math.min(1,10*dt);f.x+=(s.x-f.x)*k;f.z+=(s.z-f.z)*k;f.h+=wrap(s.h-f.h)*k;f.spin-=s.v*dt*3;p.botD=Math.min(s.d,LAPS*TRACK.len);p.botPrev=s.k?skid(p,f,p.botPrev):null}
 send(m,{x:+p.x.toFixed(2),z:+p.z.toFixed(2),h:+p.h.toFixed(3),v:+p.v.toFixed(1),d:+(p.prog/TRACK.N*TRACK.len).toFixed(1),k:p.drifting?1:0,t:+p.t.toFixed(2)});
};
const soloEnd=endPlay;
endPlay=function(why){
 const p=P;if(!p||!p.mp||p.decided)return soloEnd(why);
 const m=p.mp;if(p.quit){drop(m);return soloEnd(why)}
 if(p.prog>=LAPS*TRACK.N){P=null;finished(m,p.t);toast('Финиш! Ждём результат…')}
};

// ===== Ежедневная награда =====
function dailyReward(){
 const today=dayKey();
 if(S.lastDaily===today){toast('Сегодня награда уже получена');return}
 const streak=(S.dailyStreak||0)+1,reward=500+streak*200;
 S.cash+=reward;S.dailyStreak=streak;S.lastDaily=today;save();render();
 toast('🎁 Ежедневная награда: +'+money(reward)+' (серия '+streak+')');
}

// ===== Продажа текущей машины =====
function sellValue(id){
 const c=car(id),o=S.own[id];if(!c||!o)return 0;
 let sum=0;PARTS.forEach(p=>{const n=(o.up&&o.up[p[0]])||0;for(let i=0;i<n;i++)sum+=Math.round(p[3]*(i+1)*(1+tier(c)*.6))});
 return Math.round(c.price*0.6+sum*0.5);
}
function sellCurrent(){
 const id=S.cur;
 if(!S.own[id])return toast('Машины нет');
 if(id==='v1'||id==='alpha50')return toast('Стартовую продать нельзя');
 const val=sellValue(id);
 if(!confirm(`Продать ${car(id).n} за ${money(val)}?`))return;
 delete S.own[id];
 S.cur=Object.keys(S.own)[0]||'v1';
 S.cash+=val;save();render();toast('Продано: +'+money(val));
}

// ===== Погоня без лимитов =====
startChase=function(){
 const bet=Math.floor(+$('bet').value),auto=parseFloat($('auto').value.replace(',','.'));
 if(!(bet>=10))return toast('Ставка от $10');
 if(bet>S.cash)return toast('Не хватает денег');
 S.autoOn=$('autoOn').checked;if(S.autoOn&&!(auto>=1.01))return toast('Автовывод — от 1,01');
 S.bet=bet;S.auto=$('auto').value;S.cash-=bet;save();$('hCash').textContent=money(S.cash);
 ch={bet,m:1,t:Date.now(),crash:Math.max(1,.96/(1-Math.random())),auto:S.autoOn?auto:0,paid:0,over:false};
 const iv=setInterval(()=>{const m=Math.exp((Date.now()-ch.t)/1000*.14);if(ch.auto&&!ch.paid&&ch.auto<=ch.crash&&m>=ch.auto)cashOut(ch.auto);if(m>=ch.crash){ch.m=ch.crash;ch.over=true;clearInterval(iv);S.hist=[ch.crash,...S.hist].slice(0,5);save();beep(140,.5)}else ch.m=m;drawChase()},60);
};

// ===== Админка: список игроков и профиль =====
const fail=()=>toast('Отказано: проверьте правила Firebase');
const gift=(id,data)=>db.ref('gifts/'+id).update(data).then(()=>toast('Изменения отправлены игроку')).catch(fail);

function panel(){
 if(!isAdmin())return toast('Нет доступа');
 adminPlayers();
}

function adminPlayers(){
 if(!isAdmin())return toast('Нет доступа');
 modal(`<h2>👥 Игроки</h2><div id="aList" style="margin-top:12px;text-align:left">Загрузка…</div>`);
 players().then(l=>{
  const box=$('aList');if(!box)return;
  box.innerHTML=l.map((p,i)=>`<button class="btn" data-player="${i}" style="display:block;width:100%;text-align:left;margin:6px 0;padding:13px;white-space:normal">
   <span style="display:flex;justify-content:space-between;gap:8px"><b>${esc(p.n)}</b><b>🏆 ${num(p.cups)}</b></span>
   <span class="mut">ID: ${esc(p.id)} · побед ${num(p.wins)}</span>
  </button>`).join('')||'<div class="mut">Игроков пока нет</div>';
  box.querySelectorAll('[data-player]').forEach(el=>el.onclick=()=>adminPlayerProfile(l[Number(el.dataset.player)]));
 }).catch(()=>{const box=$('aList');if(box)box.textContent='Не удалось загрузить игроков'});
}

function adminPlayerProfile(p){
 if(!isAdmin()||!p)return toast('Нет доступа');
 modal(`<h2>${esc(p.n)}</h2>
  <div class="card" style="margin-top:12px;text-align:left">
   <div class="mut">Telegram / Firebase ID</div><b style="overflow-wrap:anywhere">${esc(p.id)}</b>
   <div class="row" style="margin-top:8px"><span>Юзернейм</span><b>${p.username?'@'+esc(p.username.replace(/^@/,'')):'не указан'}</b></div>
   ${p.username?'<button class="btn acc" id="aTelegramProfile" style="width:100%;margin-top:10px">👤 Открыть профиль Telegram</button>':''}
   <div class="row" style="margin-top:10px"><span>🏆 Кубки</span><b>${num(p.cups)}</b></div>
   <div class="row" style="margin-top:6px"><span>Победы</span><b>${num(p.wins)}</b></div>
   <div class="row" style="margin-top:6px"><span>Лучший дрифт</span><b>${num(p.bestD)}</b></div>
   <div class="row" style="margin-top:6px"><span>Лучший стант</span><b>${num(p.bestS)}</b></div>
  </div>
  <h3 style="margin:12px 0 8px">Выдать деньги</h3>
  <input id="aCustomMoney" type="number" inputmode="numeric" min="1" max="1000000000" step="1" placeholder="Сумма" style="width:100%">
  <button class="btn acc" id="aCustomSend" style="width:100%;margin-top:8px">Выдать деньги</button>
  <input id="aCustomTake" type="number" inputmode="numeric" min="1" max="1000000000" step="1" placeholder="Сумма для вычитания" style="width:100%;margin-top:8px">
  <button class="btn red" id="aCustomTakeSend" style="width:100%;margin-top:8px">➖ Вычесть деньги</button>
  <h3 style="margin:14px 0 8px">Добавить кубки</h3>
  <input id="aCustomCups" type="number" inputmode="numeric" min="1" max="1000000000" step="1" placeholder="Количество кубков" style="width:100%">
  <button class="btn" id="aCupsSend" style="width:100%;margin-top:8px">🏆 Добавить кубки</button>
  <button class="btn" id="aFullFuel" style="width:100%;margin-top:8px">⛽ Заправить полный бак</button>
  <button class="btn red" id="aResetAccount" style="width:100%;margin-top:8px">♻️ Обнулить аккаунт</button>
  <button class="btn" id="aBan" disabled style="width:100%;margin-top:8px">Проверка бана…</button>
  <button class="btn" id="aBack" style="width:100%;margin-top:12px">← К списку игроков</button>`);
 const send=(field,raw,max)=>{
  const n=Math.floor(Number(raw));
  if(!Number.isSafeInteger(n)||n<1||n>max)return toast('Введите целое число от 1 до '+max.toLocaleString('ru-RU'));
  gift(p.id,{[field]:firebase.database.ServerValue.increment(n)});
 };
 $('aCustomSend').onclick=()=>send('cash',$('aCustomMoney').value,1000000000);
 $('aCustomTakeSend').onclick=()=>{
  const n=Math.floor(Number($('aCustomTake').value));
  if(!Number.isSafeInteger(n)||n<1||n>1000000000)return toast('Введите целое число от 1 до 1 000 000 000');
  if(!confirm('Вычесть у игрока '+n.toLocaleString('ru-RU')+' $?'))return;
  gift(p.id,{cash:firebase.database.ServerValue.increment(-n)});
 };
 $('aCupsSend').onclick=()=>send('cups',$('aCustomCups').value,1000000000);
 $('aFullFuel').onclick=()=>gift(p.id,{fuel:true});
 $('aResetAccount').onclick=()=>{
  if(!isAdmin())return toast('Нет доступа');
  if(!confirm('Точно обнулить весь аккаунт игрока? Машины, улучшения, деньги, кубки и статистика будут сброшены.'))return;
  gift(p.id,{resetAll:true});
 };
 const banRef=db.ref('ban/'+p.id),banButton=$('aBan');
 const setBanLabel=value=>{banButton.disabled=false;banButton.textContent=value?'🔓 Разбанить':'⛔ Забанить';banButton.dataset.banned=value?'1':'0'};
 banRef.once('value').then(s=>setBanLabel(!!s.val())).catch(()=>{banButton.disabled=true;banButton.textContent='Не удалось проверить бан'});
 banButton.onclick=()=>{
  if(!isAdmin())return toast('Нет доступа');
  banButton.disabled=true;
  banRef.once('value').then(s=>{
   const currentlyBanned=!!s.val();
   return (currentlyBanned?banRef.remove():banRef.set(true)).then(()=>setBanLabel(!currentlyBanned));
  }).then(()=>toast(banButton.dataset.banned==='1'?'Игрок забанен':'Игрок разбанен')).catch(()=>{banButton.disabled=false;toast('Не удалось изменить бан: проверьте правила Firebase')});
 };
 const tgProfile=$('aTelegramProfile');
 if(tgProfile&&p.username){
  const profileUrl='https://t.me/'+String(p.username).replace(/^@/,'');
  tgProfile.onclick=()=>{if(tg&&typeof tg.openTelegramLink==='function')tg.openTelegramLink(profileUrl);else window.open(profileUrl,'_blank')};
 }
 $('aBack').onclick=adminPlayers;
}

// ===== Комнаты и друзья =====
// ===== Комнаты и друзья =====
function roomsMenu(){
 modal(`<h2>👥 Комнаты</h2>
  <p class="mut" style="margin:8px 0">Создайте комнату или войдите по коду.</p>
  <button class="big" id="roomNew" type="button">Создать комнату</button>
  <input type="text" inputmode="numeric" maxlength="4" id="roomCode" placeholder="Код комнаты" style="margin-top:8px">
  <button class="btn acc" id="roomJoin" type="button" style="width:100%;margin-top:8px">Войти по коду</button>
  <div class="row" style="margin-top:14px"><button class="btn" id="roomClose" type="button" style="flex:1">Закрыть</button></div>`);
 $('roomClose').onclick=hide;
 $('roomNew').onclick=createRoom;
 $('roomJoin').onclick=joinRoom;
}
async function createRoom(){
 if(!db)return toast('Нет Firebase');
 let code,ref,res;
 for(let i=0;i<10;i++){
  code=String(1000+Math.floor(Math.random()*9000));
  ref=db.ref('rooms/'+code);
  res=await ref.transaction(v=>(v&&now()-v.created<3600000)?undefined:{
   created:now(),mode:'room',host:playerKey(),
   p:{a:{n:myName(),car:S.cur,paint:skin(S.cur).paint,uid:user.id||''}}
  });
  if(res.committed)break;
 }
 if(!res.committed)return toast('Не удалось создать комнату');
 enterRoom(res.snapshot.ref,'a',code);
}
async function joinRoom(){
 const code=String(($('roomCode')&&$('roomCode').value)||'').trim();
 if(!/^\d{4}$/.test(code))return toast('Введите 4 цифры');
 if(!db)return toast('Нет Firebase');
 const ref=db.ref('rooms/'+code),host=(await ref.child('p/a').get()).val();
 if(!host||host.gone)return toast('Комната не найдена');
 const res=await ref.child('p/b').transaction(v=>v?undefined:{n:myName(),car:S.cur,paint:skin(S.cur).paint,uid:user.id||''});
 if(!res.committed)return toast('Комната занята');
 enterRoom(ref,'b',code);
}
function enterRoom(ref,role,code){
 let startScheduled=false;
 modal(`<h2>Комната ${code}</h2>
  <p class="mut" id="roomStat">Ждём соперника…</p>
  <button class="btn" id="copyCode" type="button" style="width:100%;margin-top:8px">📋 Скопировать код</button>
  <div class="row" style="margin-top:14px"><button class="btn" id="roomLeave" type="button" style="flex:1">Выйти</button></div>`);
 $('copyCode').onclick=()=>{if(navigator.clipboard)navigator.clipboard.writeText(code).then(()=>toast('Код скопирован'));else toast('Код: '+code)};
 $('roomLeave').onclick=()=>{ref.child('p/'+role).update({gone:true}).catch(()=>{});hide();setTimeout(()=>ref.remove().catch(()=>{}),30000)};
 const other=role==='a'?'b':'a';
 ref.child('p/'+other).on('value',s=>{
  const v=s.val();
  if(v&&!v.gone&&!startScheduled){startScheduled=true;$('roomStat').textContent='Соперник: '+esc(v.n||'Игрок')+' — старт через 3 сек';ref.child('startAt').transaction(t=>t||now()+3000).catch(()=>{startScheduled=false})}
 });
 ref.child('startAt').on('value',s=>{
  if(s.val()&&!ref.__started){ref.__started=true;hide();startDrift(true)}
 });
}

function friendsMenu(){
 if(!db)return toast('Нет Firebase');
 modal(`<h2>🤝 Друзья</h2>
  <input type="text" id="frId" placeholder="Telegram ID друга" style="margin-top:8px">
  <button class="btn acc" id="frAdd" type="button" style="width:100%;margin-top:8px">Добавить друга</button>
  <div id="frList" style="margin-top:12px;text-align:left">Загрузка…</div>
  <div class="row" style="margin-top:14px"><button class="btn" id="frClose" type="button" style="flex:1">Закрыть</button></div>`);
 $('frClose').onclick=hide;
 $('frAdd').onclick=()=>{
  const id=String($('frId').value||'').trim();
  if(!/^\d+$/.test(id))return toast('Введите числовой ID');
  db.ref('friends/'+playerKey()+'/'+id).set(true).then(()=>{toast('Друг добавлен');loadFriends()}).catch(()=>toast('Ошибка'));
 };
 loadFriends();
}
function loadFriends(){
 const key=playerKey(),box=$('frList');if(!box)return;
 db.ref('friends/'+key).once('value').then(s=>{
  const list=s.val()||{},ids=Object.keys(list);
  if(!ids.length){box.innerHTML='<p class="mut">Пока нет друзей</p>';return}
  Promise.all(ids.map(id=>db.ref('online/'+id).once('value').then(o=>({id,online:!!o.val(),name:(o.val()&&o.val().n)||('ID '+id.slice(0,6))}))))
   .then(arr=>{
    box.innerHTML=arr.map(f=>`<div class="row" style="padding:8px 0;border-top:1px solid #27304a"><div><b>${esc(f.name)}</b><div class="mut">${f.online?'🟢 онлайн':'⚪ офлайн'}</div></div><button class="btn" data-fr="${f.id}" type="button">Пригласить</button></div>`).join('');
    box.querySelectorAll('[data-fr]').forEach(b=>b.onclick=()=>inviteFriend(b.dataset.fr));
   });
 }).catch(()=>{box.innerHTML='<p class="mut">Ошибка загрузки</p>'});
}
function inviteFriend(id){
 if(!db)return;
 let code,ref,res;
 const create=async()=>{
  for(let i=0;i<10;i++){
   code=String(1000+Math.floor(Math.random()*9000));ref=db.ref('rooms/'+code);
   res=await ref.transaction(v=>v?undefined:{created:now(),mode:'room',host:playerKey(),p:{a:{n:myName(),car:S.cur,paint:skin(S.cur).paint,uid:user.id||''}}});
   if(res.committed)break;
  }
  if(!res||!res.committed)throw new Error('room-code-collision');
  await db.ref('invites/'+id).set({code:code,from:myName(),t:now()});
  toast('Приглашение отправлено');enterRoom(ref,'a',code);
 };
 create().catch(()=>toast('Не удалось отправить приглашение'));
}
if(db){
 const key=playerKey();
 db.ref('invites/'+key).on('value',s=>{
  const v=s.val();if(!v||!v.code)return;
  db.ref('invites/'+key).remove().catch(()=>{});
  toast('📨 Приглашение в комнату '+v.code+' от '+esc(v.from||'друга'));
  const m=$('modal');if(m){
   m.innerHTML='<div class="card"><h2>📨 Приглашение</h2><p class="mut">Комната '+esc(v.code)+' от '+esc(v.from||'друга')+'</p><div class="row" style="margin-top:14px"><button class="btn" id="invNo" type="button" style="flex:1">Отклонить</button><button class="btn acc" id="invYes" type="button" style="flex:1">Войти</button></div></div>';
   m.style.display='flex';
   $('invNo').onclick=hide;
   $('invYes').onclick=()=>{hide();if($('roomCode'))$('roomCode').value=v.code;joinRoom()};
  }
 });
}

// ===== Кнопки в интерфейсе =====
const oldRenderFinal=render;
render=function(){
 oldRenderFinal();
 // Ежедневная награда
 const today=dayKey();
 if(S.lastDaily!==today&&!$('dailyBtn')){
  const main=$('main');if(main){
   const btn=document.createElement('button');
   btn.id='dailyBtn';btn.className='big alt';btn.style.marginTop='8px';
   btn.textContent='🎁 Ежедневная награда: +'+money(500+((S.dailyStreak||0)+1)*200);
   btn.onclick=()=>{btn.remove();dailyReward()};
   main.insertAdjacentElement('afterbegin',btn);
  }
 }
 // Продажа текущей машины (только в гараже)
 if(page==='garage'){
  const main=$('main');if(main&&!$('btnSellCur')){
   const c=car(S.cur),canSell=S.cur!=='v1'&&S.cur!=='alpha50';
   const btn=document.createElement('button');
   btn.id='btnSellCur';btn.className='big red';btn.style.marginTop='8px';
   btn.textContent=canSell?'Продать '+c.n+' за '+money(sellValue(S.cur)):'Эту машину продать нельзя';
   btn.disabled=!canSell;btn.onclick=sellCurrent;
   main.appendChild(btn);
  }
 }
 // Комнаты и друзья (на вкладке драг)
 if(page==='race'&&tab==='drag'&&!$('btnRooms')){
  const main=$('main');if(main){
   main.insertAdjacentHTML('beforeend','<button class="big" id="btnRooms" type="button" style="margin-top:8px">👥 Комнаты</button><button class="big alt" id="btnFriends" type="button" style="margin-top:8px">🤝 Друзья</button>');
   $('btnRooms').onclick=roomsMenu;
   $('btnFriends').onclick=friendsMenu;
  }
 }
};
render();

if(isAdmin()){
 const btn=document.createElement('button');
 btn.className='chip';btn.textContent='🛠';
 btn.onclick=()=>{if(!db)return toast('Нет Firebase');panel()};
 document.querySelector('header').appendChild(btn);
}
})();
