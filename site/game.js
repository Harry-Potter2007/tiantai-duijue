
'use strict';
const files=Array.from({length:43},(_,i)=>'assets/'+String(i).padStart(2,'0')+'.webp');
const voiceFiles={"zhu3":"audio/zhu3.mp3","zhu1":"audio/zhu1.mp3","zhu2":"audio/zhu2.mp3","zhu":"audio/zhu.mp3","rider":"audio/rider.mp3","riderUlt":"audio/rider-ult.m4a","harry":"audio/harry.mp3","fan":"audio/fan.mp3","yaru":"audio/yaru.mp3","wang":"audio/wang.mp3","join":"audio/join.mp3","special":"audio/special.mp3","win":"audio/win.mp3"};
const W=1440,H=810,ground=663,step=1/120,shoutCue=1.325,shoutLength=3.12;
const MAX_HP=200, ARMOR_TICKS=Math.round(.4/step);
const RAGE={duration:Math.round(8/step),cut:Math.round(shoutCue/step),damage:1.25,reach:1.5};
const roster=[
 {name:'望前臣',skill:'激爆潜能',desc:'狂暴 8 秒，伤害 +25%，距离 +50%'},
 {name:'鹿鸽',skill:'拜糗拜糗',desc:'黑熊 6 秒，最低 1 血，攻速 +30%'},
 {name:'奶龙',skill:'能量球',desc:'发射能量球，命中后击飞'},
 {name:'汤姆·凡德尔',skill:'啃大瓜',desc:'骑扫帚 10 秒，魔法弹与双倍击退摆尾'},
 {name:'三好东',skill:'儒雅',desc:'金色光环硬控 3 秒，命中后攻速 -30%（5 秒）'},
 {name:'哈利·波特',skill:'呼神护卫',desc:'护体光罩 7 秒：格挡远程、击退近身，攻速 +20%、范围 +30%'},
 {name:'小勤',skill:'火箭推进器',desc:'沙坑微型火箭：7 发火箭弹 + 巨型追踪导弹，10 秒后警察到场逮捕'},
 {name:'小4k',skill:'冠能冲撞',desc:'召唤雅迪冠能电动车冲撞，78 伤害，冲刺免控但不免伤'},
 {name:'猪肠姜',skill:'缝纫机乐队',desc:'金条击退 7 点；吸血每 10 秒 -20 并回 20%；缝纫机充能 67 束缚 5 秒、每秒 -10'}
];
let picks=[0,2],names=[];
const colors=['#4ee9ff','#ff8545'],dark=['#105bd5','#da341f'];
const playerTag=i=>i&&bot?'CPU':(i+1)+'P';
const keys=[['KeyA','KeyD','KeyW','KeyS','KeyJ','KeyK','KeyL'],['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Digit1','Digit2','Digit3']];
const held=new Set(),pressed=new Set();
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), sign=Math.sign;
const ZHU_SEQ=['zhu1','zhu2'];let zhuSeq=null;
let players,round,clock,score,phase='home',counter,win,freeze,shake,fx,shots,rockets,paused=false,bot=true,aiTime=0,aiKeys=[],aiTap=[],tick=0;
const moves={
 bar:{wind:0,end:9,total:.4,reach:0,damage:7,push:520,stun:.2,level:180},
 rocket:{wind:0,end:9,total:.4,reach:0,damage:7,push:300,stun:.18,level:180},
 missile:{wind:0,end:9,total:.4,reach:0,damage:24,push:700,stun:.45,level:180},
 punch:{wind:.085,end:.18,total:.345,reach:235,damage:7,push:345,stun:.24,level:251},
 hook:{wind:.11,end:.23,total:.43,reach:215,damage:10,push:560,stun:.32,level:240},
 kick:{wind:.185,end:.32,total:.565,reach:300,damage:13,push:715,stun:.35,level:219},
 air:{wind:.08,end:.34,total:.45,reach:252,damage:11,push:520,stun:.31,level:108},
 wave:{wind:.29,end:.44,total:.71,damage:24,push:1030,stun:.51,level:173}
};
const reachFor=(p,m)=>moves[m].reach*(p.rage>0?RAGE.reach:1)*(p.dome>0?DOME.reach:1);
const buffed=p=>!!p.dash||p.rage>0||p.bear>0||p.ride>0||p.dome>0;
function fighter(i){
 const role=picks[i];
 return {i,role,wang:role===0,lu:role===1,dragon:role===2,fan:role===3,yaru:role===4,harry:role===5,qin:role===6,cuffed:false,rocket:null,dash:null,rider:role===7,arr:null,pig:role===8,sew:null,pin:0,dot:0,barCd:0,drainT:Math.round(10/step),gid:role===8?6:(role===7?5:(role===6?4:(role===5?3:(role===4?2:(role===2?1:0))))),freeze:0,slow:0,yaruGlow:0,dome:0,
  cry:-1,bear:0,cast:0,ride:0,rage:0,armor:0,pending:false,specialSpent:false,
  x:i?1040:400,y:0,face:i?-1:1,dx:0,vy:0,walk:0,speed:0,hp:MAX_HP,trail:MAX_HP,power:35,
  stun:0,block:0,guard:false,guardTime:0,flash:0,action:null,age:0,buffer:'',life:0,land:0,
  chain:0,combo:0,link:0,note:'',noteT:0};
}
let demo=null;
function setup(home=false,next=false){
 demo=null;remotePause=false;remoteVoice=null;
 stopVoice();stopBgm();stopUlt();zhuSeq=null;names=picks.map(n=>roster[n].name);if(!next){round=1;score=[0,0]}
 players=[fighter(0),fighter(1)];clock=60;phase=home?'home':'intro';counter=1.65;paused=false;win=-1;
 if(home)for(const p of players)if(p.lu)p.x=p.i?1066:374;
 freeze=shake=aiTime=0;shots=[];rockets=[];fx=[];aiKeys=[];aiTap=[];clearKeys();
 if(!home){sound('ready');if(!next&&players.some(p=>p.lu))say('join')}
}
function clearKeys(){
 held.clear();pressed.clear();
 if(typeof NETKEYS!=='undefined')for(const k of NETKEYS)held.add(k);
}

// 必杀独立于拳脚输入。命中停顿、特写和被挑空时都保留一次有效输入。
function requestSpecial(p){
 if(p.cuffed){note(p,'已被逮捕');sound('low');return}
 if(p.pending||p.cast||p.action==='wave')return;
 if(p.specialSpent){note(p,'本回合必杀已用');sound('low');return}
 if(buffed(p)){note(p,'技能生效中');return}
 if(p.power<100){note(p,'能量不足');sound('low');return}
 p.pending=true;
 if(p.y>0||p.vy>0)note(p,'落地释放');
}
function startSpecial(p){
 const o=players[1-p.i];
 if(phase==='play'){
  // 实际发动才扣次数。预览和浮空预输入都不消耗本回合的必杀。
  if(p.specialSpent){p.pending=false;return}
  p.specialSpent=!p.dragon;
  p.power=0;p.armor=ARMOR_TICKS;
  o.combo=o.link=0;
 }
 p.pending=false;p.guard=p.hit=false;
 p.stun=p.block=p.guardTime=p.flash=p.dx=p.vy=p.speed=p.age=p.chain=p.life=p.noteT=0;
 p.face=sign(o.x-p.x)||p.face;
 p.buffer='';p.action=null;
 sound('charge');
 if(p.dragon){p.action='wave';dust(p)}
 else if(p.wang){p.cast=RAGE.cut;p.cry=0;say('wang')}
 else if(p.lu){p.cast=LU.cut;say('special');tone(68,150,.65,.18,'sawtooth')}
 else if(p.yaru){p.cast=YARU.cut;p.cry=0;say('yaru')}
 else if(p.harry){p.cast=DOME.cut;p.cry=0;tone(523,784,.7,.16,'sine');say('harry')}
 else if(p.qin){p.cast=QIN.cut;p.cry=0;tone(262,523,.7,.18,'square')}
 else if(p.rider){counter=0;p.cast=MOTOR.cut;p.freeze=p.slow=0;say('rider');ignition();startUlt('riderUlt')}
 else if(p.pig){p.cast=SEW.cut;p.cry=0;say('zhu3')}
 else {p.cast=FAN.cut;spellSound();say('fan')}
}
// 冲刺以固定的对战时钟推进。移动前后的位置构成扫描区间，碰撞只结算一次。
const MOTOR={cut:114,speed:1590,front:207,rear:94,hitHeight:192};
moves.ram={damage:78,push:740,stun:.43,level:155};
function ignition(){
 tone(630,630,.13,.16,'sine');tone(940,940,.14,.15,'sine',.115);
 tone(85,425,.73,.19,'sawtooth',.16);tone(325,1440,.7,.12,'triangle',.21)
}
function mount(p){
 const d=p.face;
 p.freeze=p.slow=p.pin=p.dot=p.stun=p.block=p.vy=p.dx=p.speed=p.armor=0;
 p.dash={d,from:p.x,prev:p.x,end:d>0?W-116:116,hit:false,t:0};
 dust(p);sparks(p.x,ground-105,'#54faff',18,'ring',d);
 tone(110,490,.71,.26,'sawtooth');tone(440,1550,.53,.14,'sine');
 tone(5100,450,.66,.33,'noise')
}
function motorMove(p,dt){
 const m=p.dash;
 m.prev=p.x;m.t+=dt;
 const dist=Math.min(Math.abs(m.end-p.x),MOTOR.speed*dt*Math.min(1,.35+m.t*6));
 p.x=clamp(p.x+m.d*dist,116,W-116);
 if(Math.floor(m.t/step)%6===1)dust({x:p.x-m.d*125})
}
function motorContact(p,o,events){
 const m=p.dash;
 if(!m||m.hit||o.y>MOTOR.hitHeight)return;
 const front=(o.x-p.x)*m.d,back=(o.x-m.prev)*m.d;
 if(front>MOTOR.front||back< -MOTOR.rear)return;
 m.hit=true;
 if(events)events.push([p,o,'ram',m.d]);
 else sparks(o.x,ground-148,gold,26,'hit',m.d);
}
function motorFinish(p){
 const dm=p.dash;
 if(Math.abs(p.x-dm.end)>2&&dm.t<1.35)return;
 p.dash=null;p.land=.075;dust(p);
 tone(850,145,.22,.16,'triangle');
 p.face=sign(players[1-p.i].x-p.x)||p.face
}
function drawMotor(p){
 const m=p.dash,d=m.d,t=m.t;
 ctx.save();ctx.translate(p.x,ground);ctx.scale(d,1);
 // 灯光、轮圈、电弧和逐帧排出的尾迹
 const glow=ctx.createLinearGradient(126,0,367,0);
 glow.addColorStop(0,'#95ffffef');glow.addColorStop(1,'#35ebff00');
 poly([126,-144,366,-167,366,-91,126,-121],glow);
 for(let j=0;j<21;j++){
  let x=-35-(j*89+t*1200)%310,y=-20-j*11,w=55+(j*71)%155;
  poly([x,y,x-w,y+3,x-7,y+4+j%4],j%4===0?'#ffffee':j%2?'#ffcb31aa':'#44ffffb9')
 }
 ctx.lineWidth=3;
 for(let j=0;j<4;j++){
  let y=-25-j*51;
  ctx.beginPath();ctx.moveTo(-86,y);
  for(let i=1;i<13;i++)ctx.lineTo(-86-i*21,y+Math.sin(i*7.9+j+Math.floor(t*45))*12);
  ctx.strokeStyle=j%2?'#fff682':'#71faff';ctx.stroke()
 }
 ctx.save();
 if(p.flash>.04)ctx.filter='brightness(1.65)';
 ctx.drawImage(sprites[36],-206,-287+Math.sin(t*64)*1.35,432,288);
 ctx.restore();
 for(const cx of [-113,131]){
  for(let n=0;n<5;n++){
   ctx.beginPath();let a=t*34+n*1.257;
   ctx.arc(cx,-44,33,a,a+.78);ctx.strokeStyle=n%2?'#3fffff':'#fff5ab';ctx.lineWidth=3;ctx.stroke()
  }
 }
 ctx.restore();
 if(p.noteT>0)text(p.note,clamp(p.x,165,W-165),ground-327,29,'#81ffff',6);
}
function motorCut(p){
 const t=1-p.cast/MOTOR.cut;
 const a=clamp(Math.min(t*10,(1-t)*12),0,1);
 ctx.save();rect(0,0,W,H,'rgba(10,5,25,'+a*.45+')');
 ctx.translate(720+(1-a)*-850*p.face,406);ctx.rotate(-.042);
 ctx.globalAlpha=a;
 rect(-763,-196,1526,392,ink);rect(-763,-189,1526,378,gold);
 rect(-763,-182,1526,364,grad(-182,364,'#104257','#040f1e','#103447'));
 for(let j=0;j<41;j++)rect(((j*173+t*1950)%1280)-330,j*8-164,35+32*(j%9),1+j%3,j%3?'#3fe9ff47':'#ffcc304b');
 ctx.save();ctx.beginPath();ctx.moveTo(-743,-182);ctx.lineTo(35,-182);ctx.lineTo(-85,182);ctx.lineTo(-743,182);ctx.clip();
 const z=1+t*.062;ctx.drawImage(sprites[37],-743-(z-1)*316,-198*z,786*z,393*z);ctx.restore();
 poly([26,-182,39,-182,-81,182,-94,182],'#fff4b1');
 poly([47,-182,54,-182,-65,182,-72,182],'#62fdff');
 ctx.transform(1,0,-.13,1,327,0);
 const who=players.every(q=>q.rider&&q.cast)?'双方':playerTag(p.i);
 text(who+'   小4k    /    雅迪冠能',0,-106,37,'#8dfcff',7,'center',1);
 text('冠能冲撞',0,-6,116,grad(-62,125,'#fffff1','#ffe052','#ff8d06'),13,'center',4);
 cut(-228,79,456,62,8,'#ffcf32');
 text('78 伤害    /    冲刺免控',0,110,32,ink,0,'center',1);
 ctx.restore()
}

function beginYaru(p){
 yaruUsed=true;
 // 儒雅：金色光环硬控对手 3 秒，并留下 30% 攻速衰减。
 const o=players[1-p.i];
 p.yaruGlow=YARU.glow;
 shake=12;dust(p);
 sparks(p.x,ground-168,'#ffd75a',46,'ring',p.face);
 sparks(p.x,ground-168,'#fff3c4',20,'ring',p.face);
 sound('boom');tone(760,1240,.72,.16,'triangle');
 if(o.hp>0&&Math.abs(o.x-p.x)<=YARU.radius){
  if(o.dash){note(o,'免控',.35);sparks(o.x,ground-141,'#83ffff',18,'ring',o.face);return}
  o.freeze=YARU.freeze;o.slow=YARU.slow;
  o.action=null;o.age=0;o.buffer='';o.guard=false;o.block=0;o.speed=0;o.dx=0;o.combo=0;o.link=0;
  sparks(o.x,ground-150,'#ffe08a',32,'ring',o.face);
  note(o,'硬控 3 秒',1.1);
 }
}
function beginDome(p){
 p.dome=DOME.duration;
 shake=9;dust(p);
 sparks(p.x,ground-170,'#ffe9a8',30,'ring',p.face);
 sparks(p.x,ground-170,'#b8ffd9',20,'ring',p.face);
 sound('boom');tone(523,784,.8,.16,'sine');
}
function beginRocket(p){
 p.rocket={hp:QIN.hp,t:0,n:0,big:false,dead:false,x:clamp(p.x+p.face*95,150,W-150)};
 shake=8;dust(p);
 sparks(p.x,ground-140,'#ffd24a',24,'ring',p.face);
 sound('boom');tone(392,784,.5,.16,'square');
}
function fireQinRocket(p){
 const r=p.rocket;
 rockets.push({owner:p.i,x:r.x,y:ground-104,vx:p.face*560,vy:-70,kind:'rocket',big:false,t:0,ttl:3});
 sound('jab');tone(760,1220,.09,.12,'sawtooth');
}
function fireBigMissile(p){
 const r=p.rocket;
 rockets.push({owner:p.i,x:r.x,y:ground-120,vx:p.face*220,vy:-160,kind:'missile',big:true,t:0,ttl:4.5});
 shake=10;sound('boom');tone(180,90,.5,.3,'sawtooth');
}
function rocketStep(p,dt){
 const r=p.rocket;if(!r)return;
 r.t+=dt;
 if(!r.dead&&r.n<QIN.count&&r.t>(r.n+1)*QIN.shotEvery+.5){fireQinRocket(p);r.n++}
 if(!r.dead&&r.n>=QIN.count&&!r.big&&r.t>(QIN.count+1)*QIN.shotEvery+.8){fireBigMissile(p);r.big=true}
 if(r.t>=QIN.life)endQin(p);
}
function endQin(p){
 if(p.arr)return;
 const dir=p.x<W/2?1:-1;
 p.arr={t:0,fromX:p.x,carX:clamp(p.x+dir*330,300,W-300),carFrom:clamp(p.x+dir*330,300,W-300)+dir*(W+320)};
 p.arr.t=-1e-6;p.rocket=null;
 note(p,'警察来了！',1.4);
 sparks(p.x,ground-150,'#5a7cff',30,'ring',p.face);
 shake=12;sound('boom');
}
function arrestStep(p,dt){
 if(!p.arr)return;
 const A=p.arr;A.t+=dt;
 if(A.t>=2.0&&!p.cuffed){
  p.cuffed=true;
  note(p,'已被逮捕',1.2);
  sparks(p.x,ground-150,'#5a7cff',22,'ring',p.face);
  tone(520,180,.42,.2,'square');
 }
 // 2.5s 起被两名警察押着走向警车
 if(A.t>2.5&&A.t<4.2){
  const k=clamp((A.t-2.5)/1.7,0,1),s=k*k*(3-2*k);
  p.x=A.fromX+(A.carX-A.fromX)*s;
  p.speed=0;p.dx=0;p.action=null;p.face=sign(A.carX-A.fromX)||p.face;
 }
 if(A.t>6)p.arr=null;
}
function rocketTick(dt){
 for(const r of rockets){
  const o=players[1-r.owner],ty=ground-o.y-160;
  if(r.big){
   const sp=580,a=Math.atan2(ty-r.y,o.x-r.x);
   r.vx+=(Math.cos(a)*sp-r.vx)*3.4*dt;
   r.vy+=(Math.sin(a)*sp-r.vy)*3.4*dt;
  }else{
   r.vx+=(sign(o.x-r.x)||1)*300*dt;
   r.vy+=(-90-r.vy)*1.6*dt;
  }
  r.x+=r.vx*dt;r.y+=r.vy*dt;r.t+=dt;
  const hit=Math.abs(r.x-o.x)<(r.big?88:56)&&Math.abs(r.y-(ground-o.y-150))<(r.big?120:95);
  if(hit){strike(players[r.owner],o,r.kind,sign(r.vx)||1,r.y);r.dead=1}
  if(r.t>r.ttl||r.x<-140||r.x>W+140)r.dead=1;
 }
 rockets=rockets.filter(r=>!r.dead);
}
function sewStatus(p){
 const x=p.i?W-453:48,y=156;
 cut(x-4,y-4,413,57,7,ink);cut(x,y,405,49,5,'#3d2f10');
 rect(x+5,y+43,Math.ceil(395*clamp(p.sew.chg/SEW.need,0,1)),4,'#ffd75a');
 rect(x+15,y+17,29,17,'#ffd75a');rect(x+21,y+9,17,29,'#ffd75a');rect(x+25,y+15,9,17,'#3d2f10');
 text('缝纫机 '+Math.floor(p.sew.chg)+'/'+SEW.need,x+52,y+20,21,'#ffe078',2,'left',1);
 text('出拳充能 +7',x+250,y+20,19,paper,2,'left');
}
function rocketStatus(p){
 const x=p.i?W-453:48,y=156,r=p.rocket;
 cut(x-4,y-4,413,57,7,ink);cut(x,y,405,49,5,'#40310f');
 if(r)rect(x+5,y+43,Math.ceil(395*clamp(r.hp/QIN.hp,0,1)),4,'#ffd24a');
 poly([x+18,y+37,x+30,y+10,x+42,y+37],'#f2c53d');
 poly([x+24,y+28,x+36,y+28,x+36,y+20,x+24,y+20],'#e2483a');
 text(p.cuffed?'被逮捕·无法出招':r?(r.dead?'火箭已摧毁':r.big?'导弹已发射':'火箭 '+r.n+'/'+QIN.count):'推进器',x+52,y+20,21,p.cuffed?'#9adcff':'#ffe078',2,'left',1);
 text(r?Math.ceil(Math.max(0,QIN.life-r.t)*10)/10+' 秒':'',x+383,y+20,25,gold,2,'right',1);
}
function castStep(p){
 if(--p.cast)return;
 if(p.wang){
  p.cry=shoutCue;p.rage=RAGE.duration;
  shake=10;dust(p);sparks(p.x,ground-160,'#ff7315',32,'ring',p.face);
  sound('boom');tone(1120,65,.55,.40,'noise');
 }else if(p.lu)beginBear(p);
 else if(p.yaru)beginYaru(p);
 else if(p.harry)beginDome(p);
 else if(p.qin)beginRocket(p);
 else if(p.rider)mount(p);
 else if(p.pig)beginSew(p);
 else beginRide(p);
}
function statusStep(p){
 if(p.armor>0)p.armor--;
 if(p.bear>0)bearStep(p);
 if(p.rocket)rocketStep(p,step);
 if(p.pig){barsStep(p,step)}
 if(p.pin>0)pinStep(p,step);
 if(p.arr)arrestStep(p,step);
 if(p.dash)motorFinish(p);
 if(p.pig&&phase==='play'&&p.drainT>0&&--p.drainT===0){
  const o=players[1-p.i],ok=[1,3,4,5,6,7].indexOf(o.role)>=0;
  p.drainT=Math.round(10/step);
  if(ok&&o.hp>0){
   o.hp=Math.max(0,o.hp-20);
   const _heal=Math.round(p.hp*.2);
   p.hp=Math.min(MAX_HP,p.hp+_heal);
   note(p,'吸血 -20  +'+_heal,1.1);
   note(o,'被吸血 -20',1.1);
   sparks(o.x,ground-o.y-150,'#ff4d6d',22,'ring',p.face);
   sparks(p.x,ground-p.y-150,'#7bff8d',16,'ring',p.face);
   sound('boom');
  }
 }
 if(p.dome>0&&--p.dome===0){sparks(p.x,ground-150,'#b8ffd9',16,'ring',p.face);tone(392,196,.4,.12,'sine')}
 if(p.ride>0&&--p.ride===0)endSpell(p);
 if(p.rage>0&&--p.rage===0){
  sparks(p.x,ground-p.y-147,'#ff9939',13,'ring',p.face);
  tone(530,110,.26,.10,'triangle');
 }
}
// ── 联机：状态快照与还原（房主算，客机收）──
let remotePause=false,remoteVoice=null;
function netSnap(){
 return {t:Math.round(tick*1000),ph:phase,ck:Math.round(clock*1000),ct:Math.round(counter*1000),
  sc:score,rd:round,wn:win,paused,voice:line?[line.id,Math.round(line.start*1000)]:null,bgm:bgmId,ult:ultId,yu:yaruUsed,rv:round>0,sk:Math.round(shake*100),
  p:players.map(q=>({hp:q.hp,pw:q.power,x:Math.round(q.x*10),y:Math.round(q.y*10),f:q.face,
   cast:q.cast,cry:Math.round(q.cry*1000),armor:q.armor,spent:q.specialSpent,combo:q.combo,link:q.link,
   glow:q.yaruGlow,base:q.rocket,arr:q.arr,
   a:q.action,ag:Math.round(q.age*1000),st:Math.round(q.stun*100),fz:Math.round(q.freeze*100),
   sl:Math.round(q.slow*100),be:Math.round(q.bear),ra:Math.round(q.rage),ri:Math.round(q.ride),
   do:Math.round(q.dome),pi:Math.round(q.pin*100),cu:q.cuffed?1:0,tr:Math.round(q.trail),
   sc:q.sew?Math.round(q.sew.chg):0,sx:q.sew?Math.round(q.sew.x):0,
   gd:q.guard?1:0,sp:Math.round(q.speed),wk:Math.round(q.walk*100),ln:Math.round(q.land*100),
   fl:Math.round(q.flash*100),dh:q.dash?[q.dash.d,Math.round(q.dash.t*1000)]:0,
   nt:q.note||"",nt2:Math.round(q.noteT*100)})),
  s:shots.map(s=>({x:Math.round(s.x),y:Math.round(s.y),i:s.i,d:s.d,bolt:!!s.bolt})),
  r:rockets.map(r=>({x:Math.round(r.x),y:Math.round(r.y),b:r.big?1:0,vx:Math.round(r.vx),vy:Math.round(r.vy)}))};
}
function netApply(o,dt){
 if(!o||!o.p)return false;
 phase=o.ph;clock=o.ck/1000;counter=o.ct/1000;
 if(o.sc)score=o.sc.slice();if(o.rd)round=o.rd;if(o.wn!==undefined)win=o.wn;
 if(o.sk!==undefined)shake=o.sk/100;
 remotePause=!!o.paused;
 yaruUsed=!!o.yu;
 // 每条配音按房主开始时间去重，丢帧后从对应进度继续。
 const cue=o.voice?o.voice.join('/'):null;
 if(remoteVoice!==cue){
  remoteVoice=cue;
  if(o.voice&&Object.hasOwn(voiceFiles,o.voice[0])){
   say(o.voice[0]);
   line.start=tick-Math.max(0,(o.t-o.voice[1])/1000);
  }else stopVoice();
 }
 if(o.bgm&&o.bgm!==bgmId&&Object.hasOwn(voiceFiles,o.bgm))startBgm(o.bgm);
 if(!o.bgm&&bgmId)stopBgm();
 // 大招音乐同样走快照：房主一停（回合结束把 ultId 清空），客机下一帧跟着停。
 if(o.ult&&o.ult!==ultId&&Object.hasOwn(voiceFiles,o.ult))startUlt(o.ult);
 if(!o.ult&&ultId)stopUlt();
 if(!remotePause)bgmTick();
 // 客机位置在相邻快照之间平滑过渡。
 const k=dt?Math.min(1,dt*40):1;
 for(let i=0;i<players.length&&i<o.p.length;i++){
  const d=o.p[i],p=players[i];
  if(d.hp<p.hp&&d.fl>0)sparks(p.x,ground-p.y-155,colors[1-i],12,'hit',-p.face);
  p.cast=d.cast||0;p.cry=(d.cry??-1000)/1000;p.armor=d.armor||0;p.specialSpent=!!d.spent;
  p.combo=d.combo||0;p.link=d.link||0;p.yaruGlow=d.glow||0;
  p.rocket=d.base||null;p.arr=d.arr||null;
  p.hp=d.hp;p.power=d.pw;
  if(k>=1){p.x=d.x/10;p.y=d.y/10}
  else{p.x+=(d.x/10-p.x)*k;p.y+=(d.y/10-p.y)*k}
  p.face=d.f;p.action=d.a;p.age=d.ag/1000;
  p.stun=d.st/100;p.freeze=d.fz/100;p.slow=d.sl/100;p.bear=d.be;p.rage=d.ra;p.ride=d.ri;
  p.dome=d.do;p.pin=d.pi/100;p.cuffed=!!d.cu;p.trail=d.tr;
  p.guard=!!d.gd;p.speed=d.sp||0;p.walk=(d.wk||0)/100;p.land=(d.ln||0)/100;p.flash=(d.fl||0)/100;
  p.note=d.nt||"";p.noteT=(d.nt2||0)/100;
  if(d.dh){p.dash={d:d.dh[0],from:p.x,prev:p.x,end:d.dh[0]>0?W-116:116,hit:false,t:d.dh[1]/1000}}
  else if(p.dash)p.dash=null;
  if(d.sc>0||d.sx){p.sew=p.sew||{x:d.sx||p.x,chg:0,t:0};p.sew.chg=d.sc;if(d.sx)p.sew.x=d.sx}
  else p.sew=null;
 }
 shots=(o.s||[]).map(s=>({x:s.x,y:s.y,i:s.i,d:s.d,bolt:!!s.bolt}));
 rockets=(o.r||[]).map(r=>({x:r.x,y:r.y,big:!!r.b,vx:r.vx,vy:r.vy,t:0,ttl:3,owner:0,kind:r.b?'missile':'rocket'}));
 return true;
}
function note(p,s,t=.5){p.note=s;p.noteT=t}
function changePower(p,by){
 if(p.specialSpent)return;
 if(p.power<100&&p.power+by>=100){sound('full');note(p,'能量已满',.7)}
 p.power=clamp(p.power+by,0,100);
}
function sparks(x,y,color,n,style='hit',d=1){
 fx.push({x,y,color,type:style,t:0,ttl:style==='ring'?.33:.22,d});
 for(let i=0;i<n;i++){
  let a=Math.random()*Math.PI*2,v=110+Math.random()*470;
  fx.push({x,y,color:i%3?color:'#fffadc',type:'spark',t:0,ttl:.14+Math.random()*.28,vx:Math.cos(a)*v+d*95,vy:Math.sin(a)*v-80,size:3+Math.random()*6})
 }
}
function dust(p){for(let j=0;j<8;j++)fx.push({x:p.x+(Math.random()-.5)*140,y:ground-4,type:'dust',t:0,ttl:.2+Math.random()*.2,vx:(Math.random()-.5)*400,vy:-Math.random()*106,size:5+Math.random()*15})}
function botPlan(dt){
 aiTap=[];aiTime-=dt;if(aiTime>0)return;
 aiTime=.105+Math.random()*.135;aiKeys=[];
 const [o,p]=players,dist=Math.abs(o.x-p.x),forward=p.face===1?1:0,r=Math.random();
 if(!p.specialSpent&&p.power>=100&&!buffed(p)&&(p.stun||p.block||(p.dragon?dist>265:dist<500))&&r<.68){requestSpecial(p);return}
 if(shots.some(s=>s.i===0&&Math.abs(s.x-p.x)<430)){if(r<.6)aiTap=[2];else aiKeys=[3];return}
 if(o.action&&dist<285&&r<.38){aiKeys=[3];return}
 if(p.ride&&dist>260&&r<.52){aiTap=[4];return}
 if(dist>reachFor(p,'punch')){aiKeys=[forward];if(r<.13)aiTap=[2];else if(dist<reachFor(p,'kick')+4&&r>.64)aiTap=[5]}
 else if(r<.18)aiKeys=[1-forward];
 else if(r<.34)aiKeys=[3];
 else { aiTap=[r<.68?4:5];if(dist>194)aiKeys=[forward] }
}
function advance(p,o,dt){
 const cpu=bot&&p.i===1;
 const down=k=>cpu?aiKeys.includes(k):held.has(keys[p.i][k]);
 const tap=k=>cpu?aiTap.includes(k):pressed.has(keys[p.i][k]);
 const direction=Number(down(1))-Number(down(0));
 for(const k of ['stun','block','flash','life','land','chain','link','noteT','freeze','slow','yaruGlow'])p[k]=Math.max(0,p[k]-dt);
 p.trail=Math.max(p.hp,p.trail-MAX_HP*.20*dt);
 changePower(p,2.25*dt);
 if(p.dash){motorMove(p,dt);return}
 if(!p.link)p.combo=0;
 if(!p.life)p.buffer='';
 if(!p.action&&p.stun<=0&&p.block<=0&&p.freeze<=0)p.face=sign(o.x-p.x)||p.face;
 if(p.action){
  p.age+=dt*(p.bear>0?LU.speed:1)*(p.slow>0?.7:1)*(p.dome>0?DOME.speed:1);
  if(p.age>=moves[p.action].total){p.action=null;p.age=0}
 }
 if((tap(4)||tap(5))&&!p.cuffed){
  p.buffer=tap(5)?'kick':'punch';p.life=.155;
 }
 const free=!p.action&&!p.stun&&!p.block&&!p.freeze;
 p.guard=(free&&down(3)&&p.y===0)||p.block>0;
 p.guardTime=p.guard?p.guardTime+dt:0;
 if(free&&!p.guard&&tap(2)&&p.y===0){
  p.vy=1025;p.land=0;dust(p);sound('jump')
 }
 const cancel=p.action==='punch'&&p.hit&&p.age>.175;
 if((free||cancel)&&p.buffer&&!p.guard){
  let m=p.buffer;p.buffer='';p.life=0;
  if(p.ride)m=m==='punch'?'bolt':'sweep';
  else if(p.y>0||p.vy>0)m='air';
  if(m==='punch'&&p.chain>0)m='hook';
  p.chain=m==='punch'?.5:0;p.action=m;p.hit=false;p.age=0;
  if(p.sew&&(m==='punch'||m==='kick'||m==='hook'))sewCharge(p);
  if(m==='bolt')tone(530,740,.09,.10,'triangle');
  else{
   const leg=m==='kick'||m==='air'||m==='sweep';
   sound(leg?'swish':'jab');
   if(p.rage)tone(2800,155,.31,.34,'noise');
   if(!p.y)p.dx=p.face*(leg?225:310)
  }
 }
 if(p.action==='bolt'&&!p.hit&&p.age>=moves.bolt.wind)fireBolt(p);
 if(p.action==='wave'&&p.age>=moves.wave.wind&&!p.hit){
  p.hit=true;shots.push({x:p.x+129*p.face,i:p.i,d:p.face,y:ground-178});p.dx=-p.face*248;
  sound('wave')
 }
 let target=direction*(p.y>0?445:410);
 if(p.guard||p.stun||p.freeze>0||(p.action&&p.y===0))target=0;
 p.speed+=(target-p.speed)*Math.min(1,dt*(p.y?7:24));
 if(Math.abs(p.speed)<1)p.speed=0;
 p.walk+=Math.abs(p.speed)*dt/220;
 p.x+=(p.speed+p.dx)*dt;p.dx*=Math.exp(-6.7*dt);
 if(p.y>0||p.vy!==0){
  p.vy-=2300*dt;p.y+=p.vy*dt;
  if(p.y<=0){p.y=p.vy=0;p.land=.088;dust(p);if(p.action==='air')p.action=null}
 }
 p.x=clamp(p.x,116,W-116);
}
function strike(p,o,m,d,shotY){
 const a=moves[m],heavy=m==='wave',bolt=m==='bolt',guard=o.guard&&o.face===-d,perfect=guard&&o.guardTime<.095&&!o.block;
 const pigMelee=p.pig&&m!=='bar'&&m!=='ram'&&m!=='rocket'&&m!=='missile';
 const base=guard?(perfect?0:heavy?5:m==='punch'||bolt?0:2):(pigMelee?(p.sew?0:3):a.damage);
 const fire=p.rage>0&&!heavy&&!bolt;
 // 先计算格挡和狂暴伤害，再限制黑熊形态下能扣掉的体力。
 const incoming=base*(fire?RAGE.damage:1);
 const damage=Math.min(incoming,Math.max(0,o.hp-(o.bear>0?1:0)));
 o.hp-=damage;
 const unstoppable=o.armor||o.dash;
 if(!unstoppable){
  o.dx=d*(guard&&m==='sweep'?moves.kick.push:a.push)*(guard?.44:1);o.speed=0;
 }
 if(guard){
  o.block=.15;changePower(o,perfect?18:7);note(o,perfect?'完美格挡':'格挡',.38);sound('block');
  if(perfect&&!heavy&&!bolt&&!p.armor&&!p.dash){p.action=null;p.stun=.27;p.dx=-d*390;p.chain=0}
 }else if(unstoppable){
  note(o,o.dash?'免控':'霸体',.28);
  changePower(o,damage*.97);sound('block')
 }else{
  o.action=null;o.stun=a.stun;o.flash=.098;o.chain=0;o.combo=0;o.link=0;o.buffer='';o.noteT=0;
  if(m==='sweep')sweepImpact(o,d);
  p.combo++;p.link=.78;
  if(heavy||m==='hook')o.vy=heavy?380:290;
  changePower(o,damage*.97);sound(heavy?'boom':'hit')
 }
 if(o.bear>0&&damage<incoming)note(o,'保留 1 血',.4);
 if(!heavy)changePower(p,guard?6:14);
 shake=Math.max(shake,guard?3:heavy?16:8);freeze=Math.max(freeze,guard?.033:heavy?.125:.063);
 if(!p.dash&&!bolt&&(o.x<134||o.x>W-134))p.dx=-d*(heavy?610:345);
 const height=fire?flameContact(p,m,Math.abs(o.x-p.x)-73):a.level;
 const atY=shotY??ground-clamp(p.y+height,o.y+75,o.y+310);
 sparks(o.x-d*73,atY,o.armor?gold:guard?'#88faff':heavy?colors[p.i]:fire?'#ff5918':'#ffbc3e',guard?9:heavy?38:fire?27:19,guard||o.armor?'ring':'hit',d)
}
function collision(){
 const [a,b]=players;
 const dist=Math.abs(a.x-b.x),dir=sign(b.x-a.x)||a.face;
 const gap=150*clamp(1.25-Math.abs(a.y-b.y)/130,0,1);
 if(dist<gap&&!a.dash&&!b.dash){
  let mid=clamp((a.x+b.x)/2,116+gap/2,W-116-gap/2);a.x=mid-dir*gap/2;b.x=mid+dir*gap/2
 }
 for(const g of players){
  if(g.dome<=0)continue;
  const e2=players[1-g.i];
  if(!e2.dash&&Math.abs(e2.x-g.x)<DOME.radius){
   const dir=sign(e2.x-g.x)||g.face;
   e2.x=g.x+dir*DOME.radius;e2.dx=dir*620;e2.speed=0;
   if(e2.action&&e2.age<moves[e2.action].wind)e2.action=null;
   sparks(e2.x,ground-e2.y-150,'#b8ffd9',12,'ring',dir);
  }
 }
 let events=[];
 for(let p of players){
  const o=players[1-p.i],r=o.rocket;
  if(r&&!r.dead&&p.action&&p.action!=='wave'&&p.action!=='bolt'&&!p.hit&&p.age>=moves[p.action].wind&&p.age<=moves[p.action].end){
   const rdx=(r.x-p.x)*p.face;
   if(rdx>=-34&&rdx<=moves[p.action].reach+60){
    r.hp-=moves[p.action].damage;p.hit=true;
    sparks(r.x,ground-70,'#ffd24a',12,'hit',p.face);sound('hit');
    changePower(p,moves[p.action].damage*.6);
    if(r.hp<=0){r.dead=true;sparks(r.x,ground-80,'#ff7038',36,'boom',p.face);shake=16;sound('boom');note(o,'火箭被摧毁！',1.1)}
   }
  }
 }
 for(let p of players){
  const o=players[1-p.i],m=p.action,move=moves[m];
  if(!m||m==='wave'||m==='bolt'||p.hit||p.age<move.wind||p.age>move.end)continue;
  const dx=(o.x-p.x)*p.face,dy=p.y+move.level-o.y;
  if(dx>=-18&&dx<=reachFor(p,m)&&dy>15&&dy<(m==='air'?370:340)){events.push([p,o,m,p.face]);p.hit=true}
 }
 resolveProjectiles(events);
 for(const p of players)if(p.dash)motorContact(p,players[1-p.i],events);
 for(let e of events)strike(...e)
}
function advanceFx(dt){
 fx=fx.filter(s=>{s.t+=dt;if(s.vx!==undefined){s.x+=s.vx*dt;s.y+=s.vy*dt;if(s.type==='spark')s.vy+=900*dt}return s.t<s.ttl});
}
function update(dt){
 if(paused){
  try{if(bgmGain&&ac)bgmGain.gain.setTargetAtTime(0,ac.currentTime,.12)}catch(e){}
  return;
 }
 tick+=dt;
 if(phase==='select')return;
 if(typeof NETROLE!=='undefined'&&NETROLE==='guest'&&NETC&&NETC.open){
  if(NETLAST&&players&&players.length===2&&phase!=='home'&&phase!=='select')netApply(NETLAST,dt);
  if(remotePause){
   tick-=dt;
   if(bgmGain&&ac)bgmGain.gain.setTargetAtTime(0,ac.currentTime,.1)
  }else advanceFx(dt);
  return;
 }
 for(const p of players){
  if(phase==='play'&&pressed.delete(keys[p.i][6])&&(!bot||!p.i))requestSpecial(p);
  if(p.cry>=0&&(p.cry+=dt)>=((p.yaru||p.harry||p.qin||p.pig)?1.9:shoutLength))p.cry=-1;
 }
 const casts=players.filter(p=>p.cast>0);
 if(casts.length){pressed.clear();casts.forEach(castStep);return}
 if(freeze>0){freeze-=dt;return}
 shake*=Math.exp(-12*dt);
 advanceFx(dt);
 if(phase==='home'){previewStep();return}
 if(phase==='ko'||phase==='result'){stopBgm();stopUlt()}
 if(phase==='result')return;
 bgmTick();
 if(zhuSeq&&line&&line.id===ZHU_SEQ[zhuSeq.i]){
  const d=voiceBuffers[line.id]?.duration??9;
  if(tick-line.start>=d-.05){
   zhuSeq.i++;
   if(zhuSeq.i<ZHU_SEQ.length)say(ZHU_SEQ[zhuSeq.i]);else zhuSeq=null;
  }
 }
 if(phase==='intro'){
  counter-=dt;if(counter<=0){phase='play';sound('go');counter=.54;
   if(players.some(p=>p.pig)){try{startBgm('zhu');zhuSeq={i:0};say(ZHU_SEQ[0])}catch(e){zhuSeq=null}}
  }return
 }
 if(phase==='ko'){
  counter-=dt;
  for(let p of players){
   p.y=Math.max(0,p.y-625*dt);
   p.trail=Math.max(p.hp,p.trail-MAX_HP*.46*dt);
   if(counter>2.12){p.x=clamp(p.x+p.dx*dt,155,W-155);p.dx*=Math.exp(-8*dt)}
   else {
    p.face=players[0].x<players[1].x?(p.i?-1:1):(p.i?1:-1);
    const target=720-p.face*(p.i===win?324:410);
    p.x+=(target-p.x)*dt*5;
   }
  }
  if(counter<=0){
   if(score.includes(2)){phase='result';sound('win');if(players[win]?.lu)say('win')}
   else{round++;setup(false,true)}
  }return
 }
 if(bot)botPlan(dt);
 // 两人同帧按键时同种特写一起演出，不同特写排队，技能都能生效。
 const waiting=players.filter(p=>p.pending&&!p.y&&p.vy<=0);
 const banner=waiting.find(p=>!p.dragon);
 for(const p of waiting){
  if(banner&&p.role!==banner.role&&!p.dragon)continue;
  startSpecial(p);
 }
 if(banner){pressed.clear();return}
 counter-=dt;
 for(let p of players)advance(p,players[1-p.i],dt);
 pressed.clear();
 for(let s of shots)s.x+=s.d*(s.bolt?940:805)*dt;
 rocketTick(dt);
 collision();
 for(const p of players)statusStep(p);
 clock=Math.max(0,clock-dt);
 const [a,b]=players;
 if(!a.hp||!b.hp||!clock){
  win=a.hp===b.hp?-1:a.hp>b.hp?0:1;
  if(win!==-1)score[win]++;
  for(const p of players){p.dash=null;p.armor=p.rage=p.ride=0;p.pending=false;p.cry=-1}
  if(line?.id!=='rider')stopVoice();stopBgm();stopUlt();phase='ko';counter=2.4;shots=[];clearKeys();sound('ko')
 }
}

const $=id=>document.getElementById(id),canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d',{alpha:false});
const ink='#140d26',gold='#ffdb42',paper='#fff8ea',sprites=files.map(src=>{let img=new Image;img.src=src;return img});
const frames=[
[[51,12,289,389],[468,12,259,392],[873,55,306,345],[29,423,349,397],[436,423,357,393],[830,438,394,372],[70,838,228,336],[455,855,271,390],[823,1108,415,137],[35,22,356,362],[485,21,260,364],[849,30,383,356],[45,475,330,345],[468,417,335,409],[949,423,196,397],[40,870,366,283],[475,948,306,286],[952,845,204,402]],
[[59,12,290,382],[465,23,293,370],[895,73,268,321],[36,435,369,359],[446,435,366,369],[820,445,405,349],[59,826,253,318],[405,848,326,366],[803,1037,427,181],[43,26,323,339],[480,30,281,339],[868,30,334,339],[44,468,313,321],[459,420,320,369],[926,434,223,355],[27,851,362,315],[448,935,345,287],[925,837,237,387]]];
const dragonPivots=[.481,.493,.45,.405,.266,.406,.49,.55,.5,.47,.425,.49,.50,.49,.39,.35,.5,.5];
const pivots=[.49,.45,.48,.39,.24,.40,.45,.56,.5,.47,.42,.48,.46,.43,.4,.31,.5,.5];
frames.push([[0,0,418,418],[418,0,418,418],[836,0,418,418],[0,418,418,418],[418,418,418,418],[836,418,418,418],[0,836,418,418],[418,836,418,418],[836,836,418,418],[0,0,418,418],[418,0,418,418],[836,0,418,418],[0,418,418,418],[418,418,418,418],[836,418,418,418],[0,836,418,418],[418,836,418,418],[836,836,418,418]]);
const pivot3=[.5,.5,.5,.5,.5,.5,.5,.5,.5,.5,.5,.5,.5,.5,.5,.5,.5,.5];
frames[2][18]=[0,0,418,418];pivot3[18]=.5;frames[3]=frames[2].slice(0,18);frames[4]=frames[2].slice(0,18);frames[5]=frames[2].slice(0,18);frames[6]=frames[2].slice(0,18);
frames[5]=[[47,9,299,397],[461,7,278,402],[868,42,320,365],[24,416,360,406],[428,420,371,402],[817,427,413,395],[65,833,241,341],[444,847,284,399],[811,1102,432,148],
[7,3,389,388],[454,5,290,396],[813,11,433,386],[22,459,359,371],[439,403,355,426],[917,411,235,419],[9,861,389,306],[437,927,345,320],[921,832,240,422]];
const pivotTable=[pivots,dragonPivots,pivot3,pivot3,pivot3,pivots,pivot3];
function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))}
function poly(arr,c,line=0,edge=ink){
 ctx.beginPath();for(let i=0;i<arr.length;i+=2)ctx.lineTo(arr[i],arr[i+1]);ctx.closePath();
 if(line){ctx.strokeStyle=edge;ctx.lineWidth=line;ctx.stroke()}
 ctx.fillStyle=c;ctx.fill()
}
function text(s,x,y,n,c=paper,outline=0,align='center',bold=0){
 ctx.font=n+'px Pixel, "Microsoft YaHei", sans-serif';ctx.textAlign=align;ctx.textBaseline='middle';
 ctx.lineJoin='round';
 if(outline){ctx.strokeStyle=ink;ctx.lineWidth=outline+bold;ctx.strokeText(s,x,y+outline*.28);ctx.strokeText(s,x,y)}
 if(bold){ctx.strokeStyle=c;ctx.lineWidth=bold;ctx.strokeText(s,x,y)}
 ctx.fillStyle=c;ctx.fillText(s,x,y);ctx.lineJoin='miter'
}
function grad(y,h,...cols){
 const g=ctx.createLinearGradient(0,y,0,y+h);cols.forEach((c,i)=>g.addColorStop(i/(cols.length-1),c));return g
}
function cut(x,y,w,h,r,c){poly([x+r,y,x+w-r,y,x+w-r,y+r,x+w,y+r,x+w,y+h-r,x+w-r,y+h-r,x+w-r,y+h,x+r,y+h,x+r,y+h-r,x,y+h-r,x,y+r,x+r,y+r],c)}
function pose(p){
 if(p.freeze>0)return 7;
 if(phase==='result'||phase==='ko'&&counter<2.12)return win===p.i?17:win===-1?0:8;
 if(phase==='ko')return win===p.i||win===-1?0:7;
 if(p.stun)return 7;
 if(p.guard)return 2;
 const a=p.age;
 switch(p.action){
  case 'punch':return a<.075?12:a<.232?3:1;
  case 'hook':return a<.092?12:a<.3?13:0;
  case 'kick':return a<.14?14:a<.39?4:(p.yaru?18:14);
  case 'air':return a<.068?6:a<.35?15:6;
  case 'wave':return a<.08?16:a<.255?12:a<.58?5:1;
 }
 if(p.y>0)return 6;
 if(p.land)return 16;
 if(Math.abs(p.speed)>64)return [9,10,11,1][Math.floor(p.walk*6)%4];
 return 0
}
function person(p){
 if(p.dash)return drawMotor(p);
 if(p.lu)return drawLu(p);
 if(p.fan)return drawFan(p);
 const k=pose(p),i=p.i,id=p.gid,[x,y,w,h]=frames[id][k],s=id===1?.94:(id===2||id===3||id===4||id===6)?.80:.935;
 const bounce=k===0?Math.floor(3.6*(1+Math.sin(tick*5.6+i*1.8))):0;
 const floor=Math.round(ground-p.y),left=Math.round(-w*pivotTable[id][k]*s),height=Math.round(h*s)-bounce;
 let top=floor-height-(k===15?34:0);
 ctx.save();ctx.translate(Math.round(p.x),0);ctx.scale(p.face,1);
 if(p.rage)drawAura(k,left,top,Math.round(w*s),height,p);
 ctx.imageSmoothingEnabled=true;
 if(p.flash>.04&&phase==='play')ctx.filter='brightness(1.52) saturate(.75)';
 if(p.freeze>0&&phase==='play')ctx.filter='sepia(.55) brightness(1.2) saturate(1.4)';
 const image=sprites[id<2?id+(k>=9?4:0):id===2?(k>=18?25:(k>=9?21:20)):id===3?(k>=9?27:26):id===4?(k>=9?31:30):id===5?(k>=9?35:34):(k>=9?39:38)];
 if(p.yaruGlow>0){
  const gr=ctx.createRadialGradient(0,top+height*.45,8,0,top+height*.45,height*.78);
  gr.addColorStop(0,'#ffd75a6e');gr.addColorStop(.55,'#ffcc4a33');gr.addColorStop(1,'#ffcc4a00');
  ctx.save();ctx.fillStyle=gr;ctx.fillRect(left-height*.8,top-height*.8,Math.round(w*s)+height*1.6,height*2.4);ctx.restore();
 }
 ctx.drawImage(image,x,y,w,h,left,top,Math.round(w*s),height);
 if(p.rage){ctx.filter='none';drawEnchant(p,k,floor)}
 ctx.restore();
 if(p.action&&phase==='play'){
  const a=p.age,m=p.action,d=p.face;
  if(m==='wave'&&a<.29)orb(p.x+d*45,floor-167,i,.3+a*2,d);
  if(!p.rage&&(k===3||k===4||k===15)&&a<moves[m].end){
   const px=p.x+d*(k===3?190:242),py=floor-(id?(k===15?175:k===4?219:235):(k===15?180:k===4?271:292));
   for(let r=0;r<4;r++)rect(px-d*(100+r*20),py+r*14,d*(85+r*9),r%2?3:5,r%2?'#fff6d5b0':colors[i]+'ae')
  }
 }
 if(phase==='home'||phase==='intro'){
  const cx=p.x-p.face*91,cy=top-29+Math.round(4*Math.sin(tick*3+i));
  text(i&&bot?'CPU':(i+1)+'P',cx,cy,36,colors[i],8,'center',2);
  poly([cx-10,cy+24,cx+10,cy+24,cx,cy+34],colors[i],6)
 }
 if(p.noteT>0&&phase==='play')text(p.note,p.x,Math.max(179,top-35),26,gold,6)
}
function shadow(p){
 const r=(p.bear?168:142)-p.y*.25;
 for(let j=0;j<3;j++){
  ctx.beginPath();ctx.ellipse(p.x,ground-6,r-j*25,18-j*4,0,0,Math.PI*2);ctx.fillStyle='#0b071b58';ctx.fill()
 }
}
function orb(x,y,i,s,d){
 ctx.save();ctx.translate(x,y);ctx.scale(s*d,s);
 let g=ctx.createRadialGradient(0,0,0,0,0,99);g.addColorStop(0,colors[i]);g.addColorStop(1,colors[i]+'00');
 rect(-100,-100,200,200,g);
 for(let j=0;j<7;j++){let v=Math.sin(tick*35+j*17)*26;rect(-115+v,10*j-30,108-v,6,j%2?colors[i]:dark[i])}
 for(let j=0;j<3;j++){
  let pts=[];
  for(let k=0;k<28;k++){
   let a=k*Math.PI/14+tick*7,r=(k%2?45:58)-j*12;
   pts.push(Math.round(Math.cos(a)*r/5)*5,Math.round(Math.sin(a)*r/5)*5)
  }
  poly(pts,[dark[i],colors[i],'#fffdd9'][j])
 }
 ctx.restore()
}
function shoutBanner(t,who,role){
 const yaruS=role===4||role===5;
 if(t<0)return
 ctx.save()
 if(t<shoutCue){
  const q=clamp(Math.min(t/.075,(shoutCue-t)/.09),0,1)
  rect(0,0,W,H,'rgba(5,7,37,'+q*.54+')')
  ctx.translate(720,407);ctx.transform(1,-.045,0,1,0,0);ctx.scale(1,Math.max(.01,q));ctx.translate(-720,0)
  rect(0,-182,W,364,ink);rect(0,-175,W,350,yaruS?'#ffe08a':'#62faff');
  rect(0,-169,W,338,yaruS?grad(-169,338,'#c08a1e','#2a1a06','#8a5a10'):grad(-169,338,'#023fb2','#0a0f40','#024baf'))
  ctx.save();ctx.beginPath();ctx.rect(0,-169,W,338);ctx.clip()
  for(let i=0;i<65;i++){
   const x=(i*251+t*1700)%1700-200,y=(i*47%336)-169;
   rect(x,y,45+i%8*36,i%3+1,i%4?(yaruS?'#ffd75a66':'#50dfff55'):'#fffffcaf')
  }
  ctx.save();ctx.beginPath();ctx.moveTo(0,-169);ctx.lineTo(641,-169);ctx.lineTo(481,169);ctx.lineTo(0,169);ctx.closePath();ctx.clip()
  const size=672+Math.floor(t*21);ctx.drawImage(sprites[role===8?41:role===6?33:role===5?29:(yaruS?23:7)],-23,-size*.54,size,size);ctx.restore()
  poly([636,-169,655,-169,495,169,476,169],'#e5ffff');
  poly([662,-169,675,-169,514,169,502,169],yaruS?'#ffd75a':'#35dffe')
  ctx.translate(1000,0);ctx.transform(1,0,-.14,1,0,0)
  text(who+'  '+((roster[role]||{}).name||'')+'   /   必杀',0,-104,33,yaruS?'#ffe9a8':'#99ffff',8,'center',1)
  const scale=1+.08*Math.exp(-6*t)
  ctx.scale(scale,scale)
  text((roster[role]||{}).skill||'',0,0,124,yaruS?grad(-64,128,'white','#ffe49a','#f0a92c'):grad(-64,128,'white','#a3fbff','#36bbff'),17,'center',4)
  for(let j=-23;j<=23;j++){
   const h=5+Math.floor(28*Math.pow(Math.sin(t*19+j*.53),4)*(1-Math.abs(j)/26));
   rect(j*11-3,113-h/2,7,h,j%3?(yaruS?'#ffcf5a':'#45e7ff'):'#efffff')
  }
  ctx.restore()
 }else{
  const u=t-shoutCue
  ctx.globalAlpha=clamp((2.85-t)/.23,0,1)
  ctx.translate(720,237);ctx.transform(1,0,-.12,1,0,0)
  const s=1+.14*Math.exp(-12*u);ctx.scale(s,s)
  poly([-313,-47,310,-47,286,47,-333,47],yaruS?'#2a1c06ed':'#091643ed',5,yaruS?'#ffd75a':'#69eaff')
  text(role===8?'缝纫机乐队，':role===6?'火箭推进器，':role===5?'呼神护卫，':yaruS?'儒雅临风，':'激爆潜能，',-151,0,43,yaruS||role>=5?'#ffe6a6':'#95eaff',6,'center',1)
  text(role===8?'天中校服，管够！':role===6?'全国创新技能大赛！':role===5?'万咒皆终！':yaruS?'温润如玉！':'卓越一生！',119,0,role===6?46:62,gold,7,'center',2)
 }
 ctx.restore()
}
function effect(e){
 const a=e.t/e.ttl;ctx.save();ctx.globalAlpha=1-a*a;ctx.translate(e.x,e.y);
 if(e.type==='spark'){ctx.rotate(Math.atan2(e.vy,e.vx));rect(0,0,e.size*2.5,e.size,e.color)}
 if(e.type==='dust'){ctx.globalAlpha=.38*(1-a);rect(0,0,e.size*2,e.size,'#ffeac3')}
 if(e.type==='hit'){
  for(let j=0;j<2;j++){
   let pts=[];for(let k=0;k<24;k++){
    let b=k*Math.PI/12,r=(k%2?24:k%4?54:99)*(1-a*.65)*(j?.63:1);
    pts.push(Math.cos(b)*r,Math.sin(b)*r)
   }poly(pts,j?'white':e.color)
  }
 }
 if(e.type==='ring'){ctx.strokeStyle=e.color;ctx.lineWidth=7;ctx.beginPath();ctx.ellipse(0,0,28+20*a,56+65*a,0,0,Math.PI*2);ctx.stroke()}
 ctx.restore()
}
const nums=['01110110111101111011110111101101110','00100011000010000100001000010001110','11110000110001101110110001100011111','11110000110001101110000110001111110','00011001110101110011111110001100011','11111110001100011110000110001111110','01110110001100011110110111101101110','11111000110011001100011000110001100','01110110111101101110110111101101110','01110110111101101111000110001101110'];
function timer(){
 let str=String(Math.ceil(clock)).padStart(2,'0');
 for(let r of [8,0]){
  for(let j=0;j<2;j++){
   let tiles=nums[Number(str[j])];
   for(let k=0;k<35;k++)if(tiles[k]==='1'){
    let y=Math.floor(k/5);
    rect(720-44+j*48+k%5*8-r,36+y*9-r,8+2*r,9+r*2.5,r?ink:clock<11?'#ff493e':y<5?'#fffbed':'#ffd98c')
   }
  }
 }
 text('ROUND '+round,720,129,26,gold,6,'center',1)
}
function hud(p){
 const i=p.i,side=i?-1:1,edge=i?W:0,c=colors[i],d=dark[i],pos=x=>edge+side*x;
 ctx.save();ctx.translate(edge,0);ctx.scale(side,1);
 cut(41,29,122,122,9,ink);cut(46,34,112,112,6,c);cut(50,38,104,104,4,ink);
 const bar=(x,y,w,h,r,color)=>poly([x,y,x+w,y,x+w-r,y+h,x,y+h],color);
 bar(158,74,474,40,19,ink);
 bar(162,79,462,30,14,'#eadffa');bar(162,82,457,24,12,'#371e3b');
 ctx.save();
 ctx.beginPath();ctx.moveTo(162,82);ctx.lineTo(619,82);ctx.lineTo(607,106);ctx.lineTo(162,106);ctx.clip();
 rect(162,82,458*p.trail/MAX_HP,24,'#ff464d');
 let len=458*p.hp/MAX_HP;
 rect(162,82,len,24,i?'#fc552b':'#018ef9');rect(162,82,len,14,c);rect(162,82,len,4,i?'#ffe8a7':'#b6ffff');
 for(let j=1;j<10;j++)rect(162+j*45.8,82,2,24,'#130b282e');
 ctx.restore();
 bar(160,119,298,18,9,ink);
 for(let j=0;j<10;j++){
  let n=clamp(p.power/10-j,0,1);
  rect(166+j*28,123,25,10,'#493451');
  if(n>0){rect(166+j*28,123,25*n,10,p.power>=100&&tick%1<.4?'#fffde1':gold);rect(166+j*28,123,25*n,3,'#fff2b4')}
 }
 for(let j=0;j<2;j++){
  let x=577+j*33,y=51;
  poly([x-12,y,x,y-12,x+12,y,x,y+12],score[i]>j?gold:'#403452',7);
  poly([x-9,y,x,y-9,x+9,y,x,y+9],score[i]>j?gold:'#2e223e',2,score[i]>j?'#fff5a6':'#c4a4bc')
 }
 ctx.restore();
 portrait(p.role,i,pos(53)-(i?98:0),41,98,!!(p.bear||p.ride));
 const sideAlign=i?'right':'left',cpu=bot&&i;
 text(cpu?'CPU':(i+1)+'P',pos(178),52,33,c,7,sideAlign,2);
 text(names[i],pos(cpu?248:232),49,names[i].length>4?31:40,paper,7,sideAlign,1.2);
 text(Math.ceil(p.hp)+' / '+MAX_HP,pos(174),93,19,'#ffffff',4,sideAlign,1);
 if(p.sew&&phase==='play')sewStatus(p);
 else if((p.rocket||p.cuffed)&&phase==='play')rocketStatus(p);
 else if(p.dome>0&&phase==='play')domeStatus(p);
 else if(p.pin>0&&phase==='play'){
  text('束缚 '+(Math.ceil(p.pin*10)/10).toFixed(1)+' 秒',pos(66),184,28,'#9adcff',6,sideAlign,1);
 }else if((p.freeze>0||p.slow>0)&&phase==='play')yaruStatus(p);
 else if(p.bear>0&&(phase==='play'||phase==='home'))luStatus(p);
 else if(p.rage)rageStatus(p);
 else if(p.ride)drawSpellTimer(p);
 if(p.specialSpent){
  cut(pos(310)-77,114,154,28,4,ink);
  text('本回合必杀已用',pos(310),127,19,'#e3d9ef',0,'center',1);
 }else if(p.power>=100)text('MAX',pos(465),128,23,gold,5,sideAlign,1);
 if(p.dash)text('冲刺免控',pos(466),127,23,'#6fffff',6,sideAlign,1);
 else if(p.armor>0&&phase==='play'&&!p.cast)text('霸体',pos(478),127,24,gold,6,sideAlign,1);
 if(p.combo>1&&p.link>0&&phase==='play')text(p.combo+' HIT!',pos(58),buffed(p)?246:201,46,gold,9,sideAlign,3);
}
function vs(){
 ctx.save();ctx.translate(720,459);ctx.scale(.89,.89);ctx.transform(1,-.075,-.20,1,0,0);
 const V=[-110,-57,-78,-57,-78,-40,-70,-40,-70,-12,-62,-12,-62,16,-54,16,-54,3,-46,3,-46,-13,-38,-13,-38,-29,-30,-29,-30,-45,-22,-45,-22,-57,10,-57,10,-41,2,-41,2,-25,-6,-25,-6,-9,-14,-9,-14,7,-22,7,-22,23,-30,23,-30,39,-38,39,-38,55,-78,55,-78,39,-86,39,-86,11,-94,11,-94,-17,-102,-17,-102,-41,-110,-41];
 const S=[30,-57,111,-57,111,-33,49,-33,49,-25,41,-25,41,-15,49,-15,49,-10,95,-10,95,-2,103,-2,103,6,111,6,111,39,103,39,103,47,95,47,95,55,8,55,8,31,71,31,71,24,79,24,79,15,71,15,71,11,29,11,29,4,20,4,20,-4,12,-4,12,-41,20,-41,20,-49,30,-49];
 poly([-35,111,0,13,-22,17,35,-106,10,-14,33,-19],ink,7);
 poly([-35,111,0,13,-22,17,35,-106,10,-14,33,-19],paper);
 const paint=grad(-57,112,'#fffdd4','#ffef59','#ffb717','#ff5a23','#f82f39');
 for(let v of [V,S]){ctx.save();ctx.translate(-4,10);poly(v,ink,16);ctx.restore();poly(v,'#cb2827',14);ctx.save();ctx.translate(0,-5);poly(v,paint,3,'#fffaad');ctx.restore()}
 for(let i of [-1,1]){
  rect(128*i,-7,37*i,6,'#fff2a4');rect(125*i,6,22*i,4,'#fff2a4');rect(172*i,-7,8*i,6,'#fff2a4')
 }
 ctx.restore()
}
function controls(){
 rect(0,732,W,78,'#0e0a20ee');rect(0,732,W,2,'#75608995');
 for(let i=0;i<2;i++){
  let x=i?845:36,c=colors[i];
  text(i&&bot?'CPU':(i+1)+'P',x+20,772,28,c,0,'center',1);
  x+=56;
  const groups=[['AD','左右','移动'],['W','上','跳'],['S','下','防'],['J','1','拳'],['K','2','腿'],['L','3','必杀']];
  let idx=0;
  for(const g of groups){
   for(let key of g[i]){
    let down=held.has(keys[i][idx++]);
    cut(x,755,34,34,3,down?c:'#514466');cut(x,755,34,30,3,down?c:'#e9e5f4');
    const ar='左右上下'.indexOf(key);
    if(ar<0)text(key,x+17,770,23,ink,0,'center',1);
    else{ctx.save();ctx.translate(x+17,770);ctx.rotate([Math.PI,0,-Math.PI/2,Math.PI/2][ar]);poly([-9,-2,0,-2,0,-8,9,0,0,8,0,2,-9,2],ink);ctx.restore()}
    x+=39
   }
   text(g[2],x+3,772,22,paper,0,'left');x+=g[2].length*22+11
  }
 }
}
function draw(){
 if(phase==='select'){drawSelect();return}
 ctx.save();if(shake>.5)ctx.translate(Math.round(Math.sin(tick*172)*Math.min(10,shake)),Math.round(Math.cos(tick*230)*Math.min(6,shake*.55)));
 ctx.drawImage(sprites[2],-10,-6,1460,822);
 rect(-10,-10,1460,210,grad(0,200,'#110a32bd','#120b3022','#120b3000'));
 rect(-10,555,1460,270,grad(555,235,'#160d2d00','#160d2d44','#10071cf5'));
 for(let n=0;n<19;n++){
  const t=tick*(1.1+n%3*.16)+n;
  const x=(n*293+tick*(32+n%6*8))%1540-50+18*Math.sin(t),y=(n*173+tick*(28+n%4*11))%790-45+9*Math.cos(t*2);
  if(y<320&&Math.abs(x-720)<320)continue;
  const flap=Math.sin(t*3),green=n%3?'#a4bd40':'#f6c647';
  ctx.save();ctx.globalAlpha=.82*clamp((720-y)/70,0,1);
  rect(x,y,8,3,green);rect(x+3,y+3*flap,5,3,'#779431');rect(x-3,y-3*flap,6,3,'#e1e86e');
  ctx.restore()
 }
 // 呼神护卫：护体光罩
 for(const p of players)if(p.dome>0){
  const R=DOME.radius,cx=p.x,cy=ground-p.y-150,a=Math.min(1,p.dome*step*3);
  ctx.save();
  ctx.globalAlpha=.30*a;
  const gr=ctx.createRadialGradient(cx,cy,R*.2,cx,cy,R*1.02);
  gr.addColorStop(0,'#7bffcd00');gr.addColorStop(.72,'#7bffcd44');gr.addColorStop(1,'#eafff6bb');
  ctx.fillStyle=gr;ctx.beginPath();ctx.ellipse(cx,cy,R*.94,R*1.06,0,0,Math.PI*2);ctx.fill();
  ctx.globalAlpha=.9*a;
  for(let k=0;k<3;k++){
   const rr=R*(.9+.04*Math.sin(tick*3+k*1.7));
   ctx.strokeStyle=k?'#7bffcd99':'#eafff6dd';ctx.lineWidth=k?3:5;
   ctx.beginPath();ctx.ellipse(cx,cy,rr*.94,rr*1.06,0,0,Math.PI*2);ctx.stroke();
  }
  for(let k=0;k<10;k++){
   const ang=tick*.9+k*.6283;
   rect(cx+Math.cos(ang)*R*.9-3,cy+Math.sin(ang)*R*1.0-3,6,6,k%2?'#eafff6':'#9dffd8');
  }
  ctx.restore();
 }
 // 火箭推进器：沙坑 + 微型火箭 + 弹道
 for(const p of players){
  const r=p.rocket;if(!r)continue;
  const rx=r.x,by=ground;
  ctx.save();ctx.beginPath();ctx.ellipse(rx,by-2,152,26,0,0,Math.PI*2);ctx.fillStyle='#c89b4b';ctx.fill();
  ctx.strokeStyle='#8a6a2f';ctx.lineWidth=4;ctx.stroke();
  ctx.beginPath();ctx.ellipse(rx,by-9,118,17,0,0,Math.PI*2);ctx.fillStyle='#e6b862';ctx.fill();ctx.restore();
  const rb=by-16;
  if(!r.dead){
   poly([rx-30,rb-20,rx+30,rb-20,rx+21,rb-96,rx-21,rb-96],'#f2c53d');
   poly([rx-21,rb-96,rx+21,rb-96,rx,rb-134],'#e2483a');
   poly([rx-30,rb-22,rx-54,rb-2,rx-26,rb-8],'#2b2b33');
   poly([rx+30,rb-22,rx+54,rb-2,rx+26,rb-8],'#2b2b33');
   rect(rx-19,rb-66,38,15,'#f7f3e2');
   text('全国创新技能大赛',rx,rb-59,9,'#241d10',0,'center',1);
   rect(rx-42,rb-152,84,9,'#160d25');
   rect(rx-40,rb-150,80*clamp(r.hp/QIN.hp,0,1),5,r.hp>QIN.hp*.35?'#7bff8d':'#ff8a3d');
   text(Math.max(0,Math.ceil(r.hp))+' / '+QIN.hp,rx,rb-160,14,'#e9e2ff',4,'center',1);
  }else{
   poly([rx-34,rb-6,rx-10,rb-30,rx+14,rb-8,rx+34,rb-24,rx+30,rb-4],'#4a4038');
   poly([rx-18,rb-14,rx+6,rb-34,rx+22,rb-12],'#6a5a4a');
   text('已摧毁',rx,rb-56,16,'#ff9a6a',4,'center',1);
  }
 }
 for(const r of rockets){
  const big=r.big;
  ctx.save();
  if(big){
   ctx.translate(r.x,r.y);ctx.rotate(Math.atan2(r.vy,r.vx)+(r.vx<0?Math.PI:0));
   poly([-46,-16,26,-16,44,0,26,16,-46,16],'#e9e6f7');
   poly([26,-16,44,0,26,16],'#ff5b18');
   poly([-46,0,-74,-12,-46,-8],'#ffd24a');
   poly([-46,0,-74,12,-46,8],'#ffd24a');
   rect(-20,-6,30,12,'#ff3b2f');
  }else{
   ctx.translate(r.x,r.y);ctx.rotate(Math.atan2(r.vy,r.vx)+(r.vx<0?Math.PI:0));
   poly([-14,-7,10,-7,18,0,10,7,-14,7],'#ffd24a');
   poly([10,-7,18,0,10,7],'#ff7a1a');
   poly([-14,0,-26,-6,-14,-4],'#ff8a3d');
  }
  ctx.restore();
 }
 // 警察到场：巨型警车 + 两名制服警察押送
 for(const p of players)if(p.arr){
  const A=p.arr,t=A.t;
  // 警车进场 0 → 1.1s
  const e=clamp(t/1.1,0,1),ease=e*e*(3-2*e);
  const cx=A.carFrom+(A.carX-A.carFrom)*ease;
  const bounce=Math.sin(t*22)*2.2*(1-ease);
  ctx.save();ctx.translate(cx,ground+bounce);
  // 地面阴影
  ctx.fillStyle='#080b16cc';ctx.beginPath();ctx.ellipse(0,-6,262,26,0,0,Math.PI*2);ctx.fill();
  // 车身
  poly([-252,-96,252,-96,252,-14,-252,-14],'#f4f7ff');
  poly([-252,-58,252,-58,252,-14,-252,-14],'#1b2340');
  poly([-252,-96,-252,-14,-236,-14,-236,-96],'#20284a');
  // 车顶与车窗
  poly([-176,-96,-132,-166,132,-166,178,-96],'#eef2ff');
  poly([-156,-100,-120,-156,120,-156,158,-100],'#6fa8dc');
  poly([-6,-156,-6,-100],'#eef2ff');
  // 大灯 / 尾灯
  rect(-252,-92,26,20,'#fff6c4');rect(226,-92,26,20,'#fff6c4');
  rect(-252,-40,20,18,'#ff3b3b');rect(232,-40,20,18,'#ff3b3b');
  // 警灯闪烁
  const blink=Math.floor(t*9)%2;
  rect(-126,-186,100,26,'#0d1226');rect(26,-186,100,26,'#0d1226');
  ctx.globalAlpha=.95;rect(-120,-182,88,18,blink?'#ff2b2b':'#2a3a80');rect(32,-182,88,18,blink?'#2a3a80':'#ff2b2b');
  ctx.globalAlpha=.35;rect(-150,-196,340,40,blink?'#ff2b2b':'#2b6bff');
  ctx.globalAlpha=1;
  // 车轮
  for(const wx of [-166,168]){
   ctx.fillStyle='#0e1424';ctx.beginPath();ctx.arc(wx,-16,44,0,Math.PI*2);ctx.fill();
   ctx.fillStyle='#47527a';ctx.beginPath();ctx.arc(wx,-16,19,0,Math.PI*2);ctx.fill();
   ctx.strokeStyle='#8d9bc4';ctx.lineWidth=3;ctx.beginPath();ctx.arc(wx,-16,30,0,Math.PI*2);ctx.stroke();
  }
  // 车门线 / 警徽 / 字样
  rect(-84,-96,4,82,'#c9d2ea');rect(84,-96,4,82,'#c9d2ea');
  ctx.fillStyle='#1b2340';ctx.beginPath();ctx.arc(-128,-76,15,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#ffd75a';ctx.beginPath();ctx.arc(-128,-76,9,0,Math.PI*2);ctx.fill();
  text('POLICE',0,-74,34,'#1b2340',0,'center',3);
  ctx.restore();

  // 警察：1.1s 后从车门下来，走到小勤两侧；2.5s 后押着他往车上走
  const walk=clamp((t-1.1)/.9,0,1);
  const escort=clamp((t-2.5)/1.7,0,1);
  for(const s2 of [-1,1]){
   const doorX=cx+s2*90;
   const standX=p.x+s2*84;
   const px=doorX+(standX-doorX)*walk;
   const px2=px+(A.carX+s2*120-px)*escort;
   const by=ground;
   ctx.save();ctx.globalAlpha=clamp((t-1.05)*5,0,1);
   // 腿
   rect(px2-15,by-56,12,56,'#1b2a55');rect(px2+3,by-56,12,56,'#1b2a55');
   rect(px2-18,by-8,18,10,'#0d1226');rect(px2+2,by-8,18,10,'#0d1226');
   // 制服身体
   rect(px2-21,by-122,42,68,'#233a7a');
   rect(px2-21,by-96,42,8,'#101a38');
   rect(px2-6,by-122,12,68,'#2d4a94');
   // 腰带 / 警徽
   rect(px2-21,by-84,42,9,'#0e1730');
   rect(px2-19,by-80,8,7,'#ffd75a');rect(px2+11,by-80,8,7,'#9adcff');
   rect(px2-16-s2*4,by-118,10,10,'#ffd75a');
   // 头 / 帽子
   rect(px2-14,by-156,28,34,'#e8c9a6');
   rect(px2-17,by-166,34,12,'#16224a');
   rect(px2-13,by-158,26,8,'#1b2a55');
   rect(px2-3,by-164,6,8,'#ffd75a');
   // 手（押送时伸向小勤）
   rect(px2+(escort>0?-s2*10:s2*8),by-110,14,9,'#e8c9a6');
   ctx.restore();
  }
  // 台词
  if(t>1.2&&t<4.2){
   const q=clamp(Math.min((t-1.2)*4,(4.2-t)*3),0,1);
   ctx.globalAlpha=q;cut(p.x-150,ground-286,300,44,6,'#120f27ef');
   text('警察：跟我们走一趟',p.x,ground-264,24,'#9adcff',2,'center',1);
   ctx.globalAlpha=1;
  }
 }
 // 猪肠姜：金条环绕 + 缝纫机 + 天中校服
 for(const p of players)if(p.pig){
  if(!p.sew){
   const n=8;
   for(let k=0;k<n;k++){
    const a=tick*1.5+k*(Math.PI*2/n);
    const rx=p.x+Math.cos(a)*SEW.barR,ry=ground-p.y-150+Math.sin(a)*46;
    const sz=30+10*Math.sin(a);
    ctx.save();ctx.translate(rx,ry);ctx.rotate(Math.sin(a)*.5);
    poly([-sz/2,-sz/4,sz/2,-sz/4,sz/2,sz/4,-sz/2,sz/4],'#ffd24a');
    poly([-sz/2,-sz/4,sz/2,-sz/4,sz/2,0,-sz/2,0],'#ffeaa0');
    ctx.restore();
   }
  }else{
   const sx=p.sew.x,by=ground;
   const mw=320,mh=Math.round(320*1.0578);
   ctx.save();
   ctx.beginPath();ctx.ellipse(sx,by-2,mw*0.42,14,0,0,Math.PI*2);ctx.fillStyle='#0b0e16bb';ctx.fill();
   ctx.globalAlpha=.97;
   ctx.drawImage(sprites[42],sx-mw*0.5,by-mh,mw,mh);
   ctx.globalAlpha=1;
   rect(sx-70,by-20,140,9,'#160d25');
   rect(sx-68,by-19,136*clamp(p.sew.chg/SEW.need,0,1),7,'#ffd75a');
   text(Math.floor(p.sew.chg)+' / '+SEW.need,sx,by-34,15,'#ffe9a8',4,'center',1);
   ctx.restore();
  }
 }
 for(const p of players)if(p.pin>0){
  const cx=p.x,cy=ground-p.y-150;
  ctx.save();
  poly([cx-42,cy-30,cx+42,cy-30,cx+52,cy+130,cx-52,cy+130],'#2f5fa8');
  poly([cx-42,cy-30,cx+42,cy-30,cx+40,cy+6,cx-40,cy+6],'#3a74c4');
  rect(cx-52,cy+64,104,10,'#1d3f74');
  rect(cx-6,cy-30,cx?12:12,160,'#264f8f');
  poly([cx-52,cy-58,cx-20,cy-44,cx-30,cy+130,cx-56,cy+130],'#2f5fa8');
  poly([cx+52,cy-58,cx+20,cy-44,cx+30,cy+130,cx+56,cy+130],'#2f5fa8');
  ctx.restore();
  text('束缚 '+Math.ceil(p.pin)+'s',cx,cy-76,20,'#9adcff',5,'center',1);
 }
 players.forEach(shadow);
 let order=players[0].dash||(!players[1].dash&&(players[0].action||players[1].stun))?[1,0]:[0,1];
 order.forEach(i=>person(players[i]));
 for(const p of players)if(p.cuffed){
  const cx=p.x,cy=ground-p.y-150;
  ctx.save();ctx.strokeStyle='#8fd6ff';ctx.lineWidth=4;
  ctx.beginPath();ctx.ellipse(cx-26,cy+22,10,7,0,0,Math.PI*2);ctx.stroke();
  ctx.beginPath();ctx.ellipse(cx+26,cy+22,10,7,0,0,Math.PI*2);ctx.stroke();
  ctx.beginPath();ctx.moveTo(cx-16,cy+22);ctx.lineTo(cx+16,cy+22);ctx.stroke();
  ctx.beginPath();ctx.ellipse(cx-16,cy+150,9,6,0,0,Math.PI*2);ctx.stroke();
  ctx.beginPath();ctx.ellipse(cx+16,cy+150,9,6,0,0,Math.PI*2);ctx.stroke();
  ctx.restore();
  text('被逮捕',cx,cy-42,22,'#9adcff',6,'center',1);
 }

 if(phase==='play'&&picks[0]===picks[1])for(const p of players){
  cut(p.x-33,ground+6,66,32,4,ink);
  text(playerTag(p.i),p.x,ground+21,23,colors[p.i],0,'center',1);
 }
 for(let s of shots)if(s.bolt)drawBolt(s);else orb(s.x,s.y,s.i,1,s.d);
 fx.forEach(effect);
 ctx.restore();
 const cries=players.filter(p=>p.cry>=0).sort((a,b)=>a.cry-b.cry);
 if(cries.length)shoutBanner(cries[0].cry,cries[1]?.cry===cries[0].cry?'双方':playerTag(cries[0].i),cries[0].role);
 players.forEach(hud);timer();
 if(phase==='home'&&!demo)vs();
 if(phase==='intro')text(counter>.64?'ROUND '+round:'准备',720,401,83,paper,16,'center',4);
 if(phase==='play'&&counter>0&&!players.some(p=>p.cast||p.dash))text('开战!',720,396,84,gold,16,'center',4);
 if(phase==='ko'||phase==='result'){
  let result=phase==='result';
  text(result?(picks[0]===picks[1]?playerTag(win)+' ':'')+names[win]+' 获胜':win===-1?'平局':clock?'K.O.':'时间到',720,377,result?69:94,gold,14,'center',4);
  if(result||counter<1.6)text(score[0]+'  -  '+score[1],720,464,62,paper,12,'center',3)
 }
 controls();
 const caster=players.find(p=>p.cast>0);
 if(caster?.lu)drawLuBanner(caster);
 if(caster?.fan)drawSpellBanner(caster);
 if(caster?.rider)motorCut(caster);
if(line?.id==='rider'&&!caster&&!cries.length&&phase!=='ko'&&tick-line.start<3.18){
  ctx.save();ctx.globalAlpha=clamp((3.18-(tick-line.start))*6,0,1);
  poly([431,157,1022,157,1003,218,412,218],'#120f27ef',4,gold);
  text('原价小4千，现价只有',806,187,35,paper,3,'right',1);
  text('2499！',822,185,47,gold,4,'left',2);
  ctx.restore()
 }

}


// 根据每帧贴图的透明度计算轮廓。火焰在低分辨率网格中向上生长，随动作和朝向一起变换。
const flameMasks=new Map();
function flameMask(k){
 if(flameMasks.has(k))return flameMasks.get(k);
 const [x,y,w,h]=frames[0][k],cw=Math.round(w/4),ch=Math.round(h/4);
 const width=cw+32,height=ch+34;
 const canvas=document.createElement('canvas');
 canvas.width=width;canvas.height=height;
 const c=canvas.getContext('2d',{willReadFrequently:true});
 c.drawImage(sprites[k>=9?4:0],x,y,w,h,16,30,cw,ch);
 const pixels=c.getImageData(0,0,width,height),src=pixels.data;
 const distance=new Float32Array(width*height);
 for(let n=0;n<distance.length;n++)distance[n]=src[4*n+3]>120?0:100;
 // 火舌向上蔓延得比横向远。只计算一次距离场，逐帧更新的是颜色和流动的边界。
 for(let row=1;row<height;row++)for(let col=1;col<width;col++){
  const i=row*width+col;
  distance[i]=Math.min(distance[i],distance[i-1]+2,distance[i-width]+6);
 }
 for(let row=height-2;row>=0;row--)for(let col=width-2;col>=0;col--){
  const i=row*width+col;
  distance[i]=Math.min(distance[i],distance[i+1]+2,distance[i+width]+.66,distance[i+width+1]+1.05);
 }
 for(let i=1;i<distance.length;i++)distance[i]=Math.min(distance[i],distance[i-1]+2);
 const mask={canvas,c,pixels,distance,cw,ch,width,height,frame:-1};
 flameMasks.set(k,mask);return mask;
}
function paintHeat(mask,frame){
 if(mask.frame===frame)return;
 mask.frame=frame;
 const {c,pixels,distance,width,height}=mask,buf=pixels.data;
 const t=frame*.29;
 for(let y=0;y<height;y++){
  const shift=1.3*Math.sin(y*.32+t)+.7*Math.sin(y*.58+t*1.87);
  for(let x=0;x<width;x++){
   const i=y*width+x,d=distance[i],j=i*4;
   if(d>20||!d){buf[j+3]=0;continue}
   const u=x+shift;
   const f=9+3.8*Math.sin(u*.62+t*.53)+2.7*Math.sin(u*.27-y*.11-t*.54)+
     1.9*Math.cos(u*1.53+y*.17+t*1.5)+1.8*Math.sin(y*.67+t*2);
   const heat=1-d/Math.max(4,f);
   if(heat<=0){buf[j+3]=0;continue}
   buf[j]=255;
   buf[j+1]=heat>.83?242:heat>.68?194:heat>.43?112:heat>.2?57:29;
   buf[j+2]=heat>.83?122:heat>.68?34:8;
   buf[j+3]=heat>.43?253:heat>.2?221:161;
  }
 }
 c.putImageData(pixels,0,0);
}
function drawAura(k,left,top,w,h,p){
 const mask=flameMask(k),f=Math.floor(tick*30),sx=w/mask.cw,sy=h/mask.ch;
 paintHeat(mask,f);
 ctx.save();
 const glow=ctx.createRadialGradient(0,top+h*.51,12,0,top+h*.51,h*.69);
 glow.addColorStop(0,'#ffcc4ba8');glow.addColorStop(.63,'#ff63114d');glow.addColorStop(1,'#f6250000');
 rect(-h*.75,top-h*.23,h*1.5,h*1.5,glow);
 ctx.imageSmoothingEnabled=false;
 ctx.drawImage(mask.canvas,left-16*sx,top-30*sy,mask.width*sx,mask.height*sy);
 if(!p.y){
  for(let n=0;n<2;n++){
   ctx.beginPath();ctx.ellipse(0,ground-4,147+6*n,18+4*n,0,0,Math.PI*2);
   ctx.lineWidth=3;ctx.strokeStyle=n?'#ff512384':'#ffcd57df';ctx.stroke();
  }
 }
 for(let j=0;j<33;j++){
  const a=(tick*(.72+j%4*.1)+j*.127)%1;
  const px=(j%2?1:-1)*(100+44*Math.cos(j*5)+13*Math.sin(a*12+j))+a*28*Math.sin(j*29);
  const py=top+h-(h+86)*a;
  ctx.globalAlpha=Math.min(1,(1-a)*4);
  rect(px,py,3+j%4,5+(j*7)%11,['#ff410b','#ff9d15','#ffe974'][j%3]);
 }
 ctx.restore();
}

// 位置是相对脚底中心的手套或鞋尖。火焰最远端跟随同一招式的实际攻击判定。
const anchors={punch:[182,293,8,-10],kick:[235,274,23,-28],hook:[67,360,79,40],air:[211,166,-13,25]};
const fireCurve=(u,arc,turn)=>u*turn+4*u*(1-u)*arc;
function flameContact(p,m,dist){
 const [x,h,arc,turn]=anchors[m];
 const f=clamp((dist-x)/(reachFor(p,m)-30-x),0,1);
 return h-fireCurve(f,arc,turn);
}
function drawEnchant(p,k,floor){
 if(k!==3&&k!==4&&k!==13&&k!==15)return;
 const a=moves[p.action],t=Math.floor(tick*40)*.37;
 const fade=clamp(1-(p.age-a.end)/.060,0,1);
 if(!fade)return;
 const [x,h,arc,turn]=anchors[p.action],y=floor-h;
 const reach=reachFor(p,p.action)-30;
 const length=(reach-x)*clamp(1+(p.age-a.wind)/.036,.18,1)*fade;
 const size=k===4||k===15?41:34;
 ctx.save();ctx.translate(x,y);ctx.globalAlpha=fade;
 const halo=ctx.createRadialGradient(0,0,2,0,0,98);
 halo.addColorStop(0,'#fffaaaed');halo.addColorStop(.46,'#ff6e108c');halo.addColorStop(1,'#ff2a0000');
 rect(-98,-98,196,196,halo);
 const curve=u=>fireCurve(u,arc,turn);
 const pixel=n=>Math.round(n/3)*3;
 for(let layer=0;layer<4;layer++){
  const s=[1,.8,.52,.27][layer],col=['#e93607','#ff760d','#ffcd24','#fffcd1'][layer];
  const pts=[];
  for(let side of [1,-1]){
   for(let j=0;j<=32;j++){
    const u=side===1?j/32:1-j/32;
    const noise=.17*Math.sin(28*u-2*t+side)+.1*Math.cos(67*u-t+side);
    const radius=size*(1-u)**.64*s*(1+noise);
    pts.push(pixel(length*u),pixel(curve(u)+side*radius));
   }
   if(side===-1){
    pts.push(-22*s,-30*s,-71*s,-42*s,-45*s,-19*s,-92*s,-6*s,-38*s,5*s,-65*s,23*s,-25*s,19*s);
   }
  }
  poly(pts,col);
 }
 for(let j=0;j<14;j++){
  const f=(j*.37+t*.119)%1,sy=j%2?1:-1;
  const px=length*f,py=curve(f)+sy*(size*(1-f)+10+j%4*5);
  rect(px,py,7+j%5*3,3+j%4,j%3?'#ffe45b':'#ff4e08');
 }
 ctx.restore();
}
function rageStatus(p){
 const x=p.i?W-502:45,y=155;
 cut(x-4,y-4,465,60,7,ink);
 cut(x,y,457,52,5,grad(y,52,'#7d261e','#321428'));
 rect(x+4,y+45,Math.ceil(449*p.rage/RAGE.duration),4,'#ffa021');
 poly([x+22,y+37,x+11,y+26,x+18,y+13,x+20,y+20,x+27,y+4,x+37,y+25,x+32,y+35],'#ff6d16');
 poly([x+18,y+31,x+23,y+23,x+25,y+28,x+30,y+19,x+32,y+32,x+26,y+38],'#ffe654');
 text('狂暴',x+47,y+21,25,gold,2,'left',1);
 text('伤害 +25%   距离 +50%',x+112,y+21,22,paper,2,'left');
 text((Math.ceil(p.rage*step*10)/10).toFixed(1)+' 秒',x+440,y+21,24,gold,2,'right',1);
}

// 战斗按 120 Hz 固定步长推进。演出、暂停和双方共用的命中停顿不消耗变身时间。
const LU={duration:Math.round(6/step),speed:1.30,cut:Math.round(1.325/step)};
function beginBear(p){
 // 狂暴伤害带小数，变身前可能仅剩不足 1 点体力。
 if(p.hp>0&&p.hp<1)p.hp=1;
 p.bear=LU.duration;
 shake=11;dust(p);sparks(p.x,ground-160,'#ffa12b',27,'ring',p.face);
 sound('boom');tone(126,45,.54,.22,'sawtooth');
}
function bearStep(p){
 if(--p.bear!==0)return;
 sparks(p.x,ground-p.y-148,colors[p.i],14,'ring',p.face);
 tone(360,110,.21,.11,'triangle');
}

// 动作裁框按战斗图、移动图的顺序排列。第五项是水平重心，第六项为场上显示高度。
const luFrames=[
 [
  [30,62,365,332,.406,324],[477,9,283,386,.475,381],[858,31,358,365,.26,360],
  [82,479,233,324,.48,299],[474,437,288,366,.54,345],[861,420,355,298,.36,279],
  [12,1058,396,141,.5,142],[494,842,256,400,.50,397],[875,867,336,374,.49,358],
  [33,16,349,392,.48,338],[502,15,202,393,.40,351],[857,15,353,382,.47,336],
  [109,425,199,347,.49,290],[447,455,335,370,.46,336],[915,424,212,404,.40,361],
  [60,942,298,305,.50,267],[485,836,251,411,.48,386],[865,858,333,389,.49,356]
 ],[
  [25,43,391,355,.394,365],[456,8,318,390,.48,411],[840,24,390,380,.261,392],
  [56,471,290,341,.49,343],[433,449,356,364,.53,374],[847,425,380,315,.35,311],
  [7,1063,406,149,.5,167],[465,847,302,395,.5,421],[853,846,360,396,.49,408],
  [24,14,360,371,.48,374],[492,14,256,371,.40,385],[869,14,369,361,.47,370],
  [69,420,268,356,.50,325],[452,446,342,361,.47,374],[890,420,287,397,.40,397],
  [20,938,345,306,.5,299],[473,838,290,409,.5,418],[873,844,351,401,.49,394]
 ]
];
function luPose(p){
 if(phase==='ko'||phase==='result'){
  if(win===-1)return 17;
  if(phase==='ko'&&counter>=2.12)return win===p.i?17:4;
  return win===p.i?7:6;
 }
 if(p.cast||p.bear>LU.duration-24&&!p.action&&!p.stun&&!p.guard&&Math.abs(p.speed)<64&&!p.y)return 8;
 if(phase==='intro'&&counter>.62)return 16;
 if(p.stun)return 4;
 if(p.guard)return 3;
 const a=p.age;
 switch(p.action){
  case 'punch':return a<.075?13:a<.232?0:17;
  case 'hook':return a<.092?13:a<.30?1:17;
  case 'kick':return a<.14?14:a<.39?2:14;
  case 'air':return a<.068?12:a<.35?5:12;
 }
 if(p.y>0)return 12;
 if(p.land)return 15;
 if(Math.abs(p.speed)>64)return [9,10,11,10][Math.floor(p.walk*6)%4];
 return 17;
}
function drawLu(p){
 const b=Number(p.bear>0),k=luPose(p);
 let [x,y,w,h,c,height]=luFrames[b][k];
 let img=sprites[9+2*b+Number(k>=9)];
 if(phase==='home'&&k===17){
  img=sprites[8];
  [x,y,w,h,c,height]=b?[947,20,701,859,.49,394]:[117,90,627,786,.49,356];
 }
 const width=Math.round(height*w/h);
 const bounce=k===17?Math.round(3*Math.sin(tick*5.6)):0;
 const floor=Math.round(ground-p.y),top=floor-height+bounce-(k===5?34:0);
 const left=-Math.round(width*c);
 ctx.save();ctx.translate(Math.round(p.x),0);ctx.scale(p.face,1);
 if(b){
  for(let i=0;i<17;i++){
   const u=(tick*.68+i*.217)%1;
   const px=(i%2?1:-1)*(96+Math.sin(i*17+tick*3)*38+u*49);
   ctx.globalAlpha=.86*Math.sin(u*Math.PI);
   rect(px,floor-u*height,3+i%4,5+i%8,i%3?'#ff9814':'#fff48e');
  }
  ctx.globalAlpha=1;
 }
 if(p.flash>.04&&phase==='play')ctx.filter='brightness(1.52) saturate(.75)';
 ctx.imageSmoothingEnabled=true;
 ctx.drawImage(img,x,y,w,h,left,top,width,height);
 ctx.restore();
 if(p.action&&phase==='play'&&(k===0||k===2||k===5)&&p.age<moves[p.action].end){
  const px=p.x+p.face*(k===0?182:229),py=top+height*(k===0?.31:k===2?.32:.7);
  for(let j=0;j<4;j++)rect(px-p.face*(100+j*20),py+j*12,p.face*(85+j*9),j%2?3:5,j%2?'#fff6d5af':b?'#ff9822bd':'#39dfffb0');
 }
 if(phase==='home'||phase==='intro'){
  const ax=p.x-p.face*91,ay=top-29+Math.round(4*Math.sin(tick*3));
  text(playerTag(p.i),ax,ay,36,colors[p.i],8,'center',2);
  poly([ax-10,ay+24,ax+10,ay+24,ax,ay+34],colors[p.i],6);
 }
 if(p.noteT>0&&phase==='play')text(p.note,p.x,Math.max(182,top-35),26,gold,6);
}
function luStatus(p){
 const x=p.i?W-453:48,y=156;
 cut(x-4,y-4,413,57,7,ink);cut(x,y,405,49,5,'#39213b');
 rect(x+5,y+43,Math.ceil(395*p.bear/LU.duration),4,'#ffc32a');
 rect(x+17,y+17,23,17,gold);rect(x+21,y+8,15,11,gold);
 rect(x+25,y+12,7,5,ink);rect(x+27,y+22,4,8,ink);
 text('最低 1 血',x+52,y+20,22,'#ffe078',2,'left',1);
 text('攻速 +30%',x+166,y+20,22,paper,2,'left');
 text((Math.ceil(p.bear*step*10)/10).toFixed(1)+' 秒',x+383,y+20,25,gold,2,'right',1);
}
function domeStatus(p){
 const x=p.i?W-453:48,y=156;
 cut(x-4,y-4,413,57,7,ink);cut(x,y,405,49,5,'#123a33');
 rect(x+5,y+43,Math.ceil(395*Math.max(0,p.dome)/DOME.duration),4,'#7bffcd');
 rect(x+15,y+17,29,17,'#7bffcd');rect(x+19,y+9,21,29,'#7bffcd');
 rect(x+24,y+16,11,15,'#123a33');rect(x+21,y+12,5,4,'#eafff6');
 text('攻速+20%',x+52,y+20,22,'#c8ffe8',2,'left',1);
 text('范围+30%',x+172,y+20,22,paper,2,'left');
 text((Math.ceil(p.dome*step*10)/10).toFixed(1)+' 秒',x+383,y+20,25,gold,2,'right',1);
}
function yaruStatus(p){
 const frozen=p.freeze>0,left=frozen?p.freeze:p.slow,total=frozen?YARU.freeze:YARU.slow;
 const x=p.i?W-453:48,y=156;
 cut(x-4,y-4,413,57,7,ink);cut(x,y,405,49,5,'#3d2c11');
 rect(x+5,y+43,Math.ceil(395*Math.max(0,left)/total),4,'#ffd75a');
 // 金环图标
 rect(x+15,y+17,29,17,'#ffd75a');rect(x+19,y+9,21,29,'#ffd75a');
 rect(x+24,y+16,11,15,'#3d2c11');rect(x+21,y+12,5,4,'#fff8d0');
 text(frozen?'硬控3秒':'儒雅减速',x+52,y+20,22,'#ffe078',2,'left',1);
 text('攻速 -30%',x+166,y+20,22,paper,2,'left');
 text((Math.ceil(Math.max(0,left)*step*10)/10).toFixed(1)+' 秒',x+383,y+20,25,gold,2,'right',1);
}
function drawLuBanner(p){
 const t=(LU.cut-p.cast)*step;
 const q=clamp(Math.min(t/.085,p.cast*step/.095),0,1);
 ctx.save();rect(0,0,W,H,'rgba(12,6,27,'+(.67*q)+')');
 ctx.translate(W/2,402);ctx.transform(1,-.047,0,1,0,0);
 ctx.scale(1,Math.max(.001,q));ctx.translate(-W/2,0);
 rect(-10,-204,W+20,408,ink);rect(-10,-197,W+20,394,'#ffb231');
 rect(-10,-190,W+20,380,grad(-190,380,'#60213d','#231236','#140c29','#621b20'));
 ctx.save();ctx.beginPath();ctx.rect(0,-190,W,380);ctx.clip();
 for(let i=0;i<72;i++){
  const x=610+(i*121+t*1300)%1100,y=-190+i*67%380;
  rect(x,y,45+i*41%277,2+i%6,i%4?'#fc4b251e':'#ffad3f69');
 }
 ctx.save();ctx.beginPath();ctx.moveTo(0,-190);ctx.lineTo(814,-190);
 ctx.lineTo(742,190);ctx.lineTo(0,190);ctx.closePath();ctx.clip();
 const width=825+Math.floor(t*9);
 ctx.drawImage(sprites[13],-10,-width*.248,width,width/2);
 ctx.restore();
 poly([813,-190,835,-190,763,190,741,190],'#ff961b');
 poly([815,-190,824,-190,752,190,743,190],'#fff6ab');
 ctx.translate(1114,0);ctx.transform(1,0,-.14,1,0,0);
 const who=players.every(q=>q.lu&&q.cast>0)?'双方':playerTag(p.i);
 text(who+'  鹿鸽   /   必杀',0,-116,34,'#fff1bb',8,'center',2);
 const pop=1+.18*Math.exp(-12*t);
 ctx.scale(pop,pop);
 text('拜糗拜糗',0,-12,119,grad(-78,130,'#fffef2','#ffe64b','#ff7215'),18,'center',5);
 cut(-236,78,472,60,9,'#170e26');
 text('6 秒内最低 1 血   攻速 +30%',0,106,29,'#ffdb68',2,'center',1);
 ctx.restore();ctx.restore();
}


// 演出与骑乘计时沿用原作的 120 Hz 战斗时钟。暂停、演出、命中停顿不耗时。
const FAN = {duration:Math.round(10/step),cut:Math.round(1.45/step),mint:'#61ffc5'};
const YARU={cut:Math.round(1.3/step),freeze:3,slow:5,radius:520,glow:1.1};
const DOME={duration:Math.round(7/step),cut:Math.round(1.45/step),radius:190,speed:1.2,reach:1.3};
const QIN={cut:Math.round(1.45/step),life:10,shotEvery:1,count:7,hp:50};
const SEW={cut:Math.round(1.5/step),need:67,charge:6,slow:3,pin:5,dot:10,barR:178,barDmg:7,barCd:.5};
function beginSew(p){
 const o=players[1-p.i];
 p.sew={x:clamp(p.x+p.face*130,180,W-180),chg:0,t:0};
 if(!o.pin&&!o.dash)o.slow=Math.max(o.slow,SEW.slow);
 shake=12;dust(p);
 sparks(p.sew.x,ground-150,'#ffd75a',34,'ring',p.face);
 sound('boom');tone(180,90,.5,.3,'sawtooth');
}
function sewCharge(p){
 if(!p.sew)return;
 if(players[1-p.i].pin>0){note(p,'对方被控，无法充能',.6);return}

 p.sew.chg=Math.min(SEW.need,p.sew.chg+SEW.charge);
 sparks(p.sew.x,ground-140,'#fff0b0',8,'ring',p.face);
 if(p.sew.chg>=SEW.need){
  p.sew.chg-=SEW.need;
  const o=players[1-p.i];
  if(o.dash){note(o,'免控',.35);return}
  o.pin=SEW.pin;o.slow=SEW.slow;o.action=null;o.buffer='';o.speed=0;o.dx=0;
  o.dot=0;
  note(o,'天中校服！',1.4);
  sparks(o.x,ground-150,'#5aa8ff',30,'ring',o.face);
  shake=14;sound('boom');tone(520,1040,.5,.2,'square');
 }
}
function pinStep(p,dt){
 if(p.pin<=0)return;
 p.pin-=dt;
 p.speed=0;p.dx=0;p.action=null;p.buffer='';
 p.dot=(p.dot||0)+SEW.dot*dt;
 if(p.dot>=1){
  const d=Math.floor(p.dot);p.dot-=d;
  p.hp=Math.max(0,p.hp-d);
 }
 if(p.pin<=0){p.pin=0;note(p,'束缚解除',.9);sparks(p.x,ground-140,'#9adcff',18,'ring',p.face)}
}
function barsStep(p,dt){
 if(p.sew||p.barCd>0){if(p.barCd>0)p.barCd-=dt;return}
 const o=players[1-p.i];
 if(Math.abs(o.x-p.x)<SEW.barR&&o.hp>0){
  p.barCd=SEW.barCd;
  strike(p,o,'bar',sign(o.x-p.x)||p.face);
  if(!o.dash&&!o.armor)o.dx=(sign(o.x-p.x)||p.face)*520;
  sparks(o.x,ground-150,'#ffd75a',14,'ring',p.face);
 }
}

moves.bolt = {...moves.punch};
// 只有正面命中、未被格挡的摆尾使用双倍水平冲量。
moves.sweep = {...moves.kick, push:moves.kick.push*2};

function spellSound(){
 for(const [i,hz] of [392,494,587,784,988,1175].entries())
  tone(hz,hz,.28,.13,'triangle',.04+.08*i);
}
function beginRide(p){
 p.ride=FAN.duration;
 shake=7;dust(p);
 sparks(p.x,ground-156,FAN.mint,24,'ring',p.face);
 tone(380,1318,.38,.2,'triangle');sound('swish');
}
function endSpell(p){
 // 到时恢复常态。已离手的魔法弹仍沿自己的轨迹飞行。
 if(p.action==='bolt'||p.action==='sweep'){p.action=null;p.age=0}
 p.chain=0;
 if(!p.y){dust(p);p.land=.09}
 sparks(p.x,ground-p.y-170,FAN.mint,11,'ring',p.face);
 tone(784,294,.28,.16,'triangle');
}
function fireBolt(p){
 p.hit=true;
 shots.push({d:p.face,i:p.i,x:p.x+152*p.face,y:ground-p.y-258,bolt:true});
 tone(1210,282,.18,.19,'triangle');tone(1760,440,.10,.055,'square');
}
function sweepImpact(o,d){
 note(o,'击退',.38);
 if(!o.y)dust(o);
 for(let j=0;j<8;j++){
  fx.push({type:'spark',t:0,ttl:.22+j*.016,x:o.x-d*64,y:ground-o.y-112-j*19,
   vx:d*(360+(j*173)%490),vy:-40-(j*27)%120,size:6+j%4,color:j%2?FAN.mint:'#ffec89'});
 }
 tone(148,49,.2,.28,'triangle');
}
function resolveProjectiles(events){
 // 同一方可以接连发弹。碰撞只消去真正相交的两枚，保留其余投射物。
 for(let i=0;i<shots.length;i++){
  const s=shots[i];
  if(s.spent)continue;
  for(let j=i+1;j<shots.length;j++){
   const t=shots[j];
   if(t.spent||s.i===t.i||s.d===t.d)continue;
   if(Math.abs(s.x-t.x)>=105||Math.abs(s.y-t.y)>95)continue;
   s.spent=t.spent=true;
   sparks((s.x+t.x)/2,(s.y+t.y)/2,'#fff4ac',26);shake=9;sound('boom');
   break;
  }
 }
 shots=shots.filter(s=>{
  if(s.spent)return false;
  // 呼神护卫：光罩吃掉进入范围的远程弹
  const guard=players.find(q=>q.dome>0&&q!==players[s.i]);
  if(guard&&Math.abs(guard.x-s.x)<DOME.radius&&Math.abs((ground-guard.y-150)-s.y)<210){
   sparks(s.x,s.y,'#b8ffd9',16,'ring',s.d);sound('block');return false;
  }
  const o=players[1-s.i],level=ground-o.y-s.y;
  const contact=s.bolt ? Math.abs(o.x-s.x)<92&&level>-14&&level<340
                       : Math.abs(o.x-s.x)<105&&o.y<175;
  if(contact){
   events.push([players[s.i],o,s.bolt?'bolt':'wave',s.d,s.y]);
   return false;
  }
  return s.x>-100&&s.x<W+100;
 });
}

// 每组为裁框 x、y、宽、高、水平支点占比、游戏中显示高度。
// 图集先战斗后移动。支点随攻击重心变化，保证扎地的脚和骑乘时的臀部稳定。
const fanFrames=[
 [
  [37,31,354,384,.414,354],[464,5,309,409,.48,386],[873,30,368,386,.25,363],
  [48,474,276,347,.48,303],[471,436,299,385,.51,350],[863,430,370,319,.35,287],
  [13,1054,410,160,.5,149],[485,834,264,413,.51,392],[831,857,388,390,.5,366],
  [39,21,379,388,.512,338],[449,17,300,396,.57,348],[845,20,389,375,.50,333],
  [34,430,302,357,.57,300],[442,437,358,392,.5,349],[844,427,316,403,.54,368],
  [50,908,320,342,.52,281],[445,834,310,415,.57,385],[857,840,349,410,.54,364]
 ],[
  [23,9,432,329,.52,316],[532,14,470,323,.48,310],[1052,7,442,329,.52,316],
  [17,354,382,315,.59,309],[500,358,508,310,.39,301],[1047,349,476,320,.38,309],
  [24,710,451,304,.53,287],[526,691,467,323,.54,314],[1038,682,469,338,.53,325],
  [37,9,449,341,.532,322],[538,4,447,344,.532,325],[1038,22,455,325,.532,307],
  [26,362,468,277,.50,266],[524,369,475,263,.50,253],[1023,367,478,259,.50,249],
  [42,651,456,363,.53,333],[512,692,462,289,.48,278],[1016,668,497,334,.49,313]
 ]
];
function fanPose(p){
 if(phase==='ko'||phase==='result'){
  if(win===-1)return 17;
  if(phase==='ko'&&counter>=2.12)return win===p.i?17:4;
  return win===p.i?7:6;
 }
 const a=p.age;
 if(p.ride){
  if(p.stun)return 7;
  if(p.guard)return 6;
  if(p.action==='bolt')return a<.078?0:a<.224?1:2;
  if(p.action==='sweep')return a<.162?3:a<.294?4:a<.446?5:17;
  if(p.y>0)return p.vy>0?15:16;
  if(p.land||p.speed*p.face < -100)return 17;
  if(Math.abs(p.speed)>64)return [12,13,14,13][Math.floor(p.walk*4)%4];
  return [9,10,9,11][Math.floor(tick*4)%4];
 }
 if(p.cast)return 8;
 if(phase==='intro'&&counter>.62)return 16;
 if(p.stun)return 4;
 if(p.guard)return 3;
 switch(p.action){
  case 'punch':return a<.075?13:a<.232?0:17;
  case 'hook':return a<.092?13:a<.30?1:17;
  case 'kick':return a<.14?14:a<.39?2:14;
  case 'air':return a<.068?12:a<.35?5:12;
 }
 if(p.y>0)return 12;
 if(p.land)return 15;
 if(Math.abs(p.speed)>64)return [9,10,11,10][Math.floor(p.walk*6)%4];
 return 17;
}
function star(x,y,size,color){
 const r=size*.29;
 poly([x,y-size,x+r,y-r,x+size,y,x+r,y+r,x,y+size,x-r,y+r,x-size,y,x-r,y-r],color);
}
function drawFan(p){
 const flying=p.ride>0,k=fanPose(p);
 let [x,y,w,h,c,height]=fanFrames[+flying][k];
 let img=sprites[15+2*(+flying)+(k>=9?1:0)];
 if(phase==='home'&&!flying&&!p.cast){
  img=sprites[14];[x,y,w,h,c,height]=[48,4,617,874,.514,368];
 }else if(flying&&p.ride>FAN.duration-27&&!p.action&&!p.stun&&!p.guard&&!p.y&&Math.abs(p.speed)<64){
  img=sprites[14];[x,y,w,h,c,height]=[668,28,1106,731,.54,305];
 }
 const width=Math.round(height*w/h);
 const lift=flying?Math.round(39+6*Math.sin(5.45*tick))+(k===4?18:0):k===5?34:0;
 const floor=Math.round(ground-p.y-lift);
 const top=floor-height+(!flying&&k===17?Math.round(3*Math.sin(tick*5.6)):0);
 ctx.save();ctx.translate(Math.round(p.x),0);ctx.scale(p.face,1);
 if(flying){
  for(let j=0;j<13;j++){
   const f=(tick*1.2+j*.271)%1;
   const sx=-137-f*132,sy=floor-60+Math.sin(3*j+tick*4)*24+42*f;
   star(sx,sy,Math.sin(f*Math.PI)*(3+j%6),j%3?'#83ffcb':'#ffe581');
  }
  if(k===4||k===5){
   ctx.save();ctx.translate(0,floor-86);ctx.lineCap='round';
   for(let j=0;j<3;j++){
    ctx.beginPath();ctx.ellipse(0,0,298+j*11,158+j*12,-.2,k===4?-.23:-1.1,k===4?1.72:.48);
    ctx.strokeStyle=['#59ffb8b8','#fff7af','#ffbf49cc'][j];ctx.lineWidth=12-j*4;ctx.stroke();
   }
   ctx.restore();
  }
 }
 if(p.flash>.04&&phase==='play')ctx.filter='brightness(1.5) saturate(.76)';
 ctx.imageSmoothingEnabled=true;
 ctx.drawImage(img,x,y,w,h,-Math.round(width*c),top,width,height);
 ctx.restore();
 if(!flying&&p.action&&phase==='play'&&(k===0||k===2||k===5)&&p.age<moves[p.action].end){
  const px=p.x+p.face*(k===0?188:236),py=top+height*(k===0?.30:k===2?.36:.67);
  for(let j=0;j<4;j++)rect(px-p.face*(100+j*20),py+j*11,p.face*(85+j*9),j%2?3:5,j%2?'#fff7debc':'#64ffcaba');
 }
 if(phase==='home'||phase==='intro'){
  const ax=p.x-p.face*91,ay=top-30+Math.round(4*Math.sin(tick*3));
  text(playerTag(p.i),ax,ay,36,colors[p.i],8,'center',2);
  poly([ax-10,ay+24,ax+10,ay+24,ax,ay+34],colors[p.i],6);
 }
 if(p.noteT>0&&phase==='play')text(p.note,p.x,Math.max(180,top-34),26,gold,6);
}
function drawSpellTimer(p){
 ctx.save();if(p.i)ctx.translate(W-516,0);
 const seconds=(Math.ceil(p.ride*step*10)/10).toFixed(1);
 const col=p.ride<=240?gold:FAN.mint;
 cut(42,151,432,60,7,ink);cut(46,155,424,52,5,'#082738');
 star(70,176,12,col);
 text((p.i?'1':'J')+' 魔法弹',92,176,23,paper,2,'left',1);
 text((p.i?'2':'K')+' 扫帚摆尾',208,176,23,paper,2,'left',1);
 text(seconds+' 秒',450,176,24,col,2,'right',1);
 rect(51,199,Math.ceil(414*p.ride/FAN.duration),5,col);
 ctx.restore();
}
function drawBolt(s){
 ctx.save();ctx.translate(s.x,s.y);ctx.scale(s.d,1);
 const g=ctx.createRadialGradient(0,0,3,0,0,62);
 g.addColorStop(0,'#efffff');g.addColorStop(.44,'#19ff92af');g.addColorStop(1,'#23ffa000');
 rect(-62,-62,124,124,g);
 for(let i=-3;i<4;i++){
  const d=79+Math.sin(i*5+30*tick)*32;
  rect(-d,i*6,d,4,i%2?'#50f899be':'#fff9c292');
 }
 for(let j=0;j<3;j++){
  const v=[];
  for(let i=0;i<24;i++){
   const angle=i*Math.PI/12+tick*7,r=30+(i%2?0:5)-j*7;
   v.push(Math.round(Math.cos(angle)*r),Math.round(Math.sin(angle)*r));
  }
  poly(v,['#063740','#23f68c','#effff5'][j]);
 }
 star(1,0,34,'#ffffc1');star(-48,-17,7,'#fffabc');star(-62,12,6,'#c8fff2');
 ctx.restore();
}
function drawSpellBanner(p){
 const age=(FAN.cut-p.cast)*step;
 const reveal=clamp(Math.min(age/.08,p.cast*step/.11),0,1);
 ctx.save();
 rect(0,0,W,H,'rgba(4,7,24,'+(.69*reveal)+')');
 ctx.translate(0,438);ctx.transform(1,-.05,0,1,0,0);
 ctx.scale(1,Math.max(.001,reveal));
 rect(-8,-218,W+16,436,ink);rect(-8,-211,W+16,422,FAN.mint);
 rect(-8,-204,W+16,408,grad(-204,408,'#055346','#041d29','#0a1027','#064c3f'));
 for(let i=0;i<63;i++){
  const x=700+(i*111+age*1150)%890,y=-193+(i*53)%376;
  rect(x,y,32+i*32%235,2+i%5,i%3?'#47ff9f29':'#def89952');
 }
 ctx.save();ctx.beginPath();
 ctx.moveTo(0,-204);ctx.lineTo(850,-204);ctx.lineTo(774,204);ctx.lineTo(0,204);
 ctx.closePath();ctx.clip();
 const w=862+Math.round(24*age);
 ctx.drawImage(sprites[19],-8,-w/4,w,w/2);ctx.restore();
 poly([849,-204,873,-204,797,204,773,204],'#12d483');
 poly([850,-204,860,-204,784,204,774,204],'#faffd9');
 ctx.translate(1110,0);ctx.transform(1,0,-.14,1,0,0);
 const who=players.every(q=>q.fan&&q.cast>0)?'双方':playerTag(p.i);
 text(who+'  汤姆·凡德尔   /   必杀',0,-121,31,'#d4fff0',8,'center',2);
 const pop=1+.15*Math.exp(-age*10);
 ctx.scale(pop,pop);
 text('啃大瓜',0,-12,139,grad(-90,156,'#fffdeb','#b4ffd4','#15efa0'),18,'center',5);
 star(-235,-45,16,gold);star(235,23,13,gold);
 cut(-216,83,432,60,9,'#051423');
 text('魔法扫帚   10 秒',0,111,32,'#ffe775',2,'center',1);
 ctx.restore();
}

let ac,bus,noise,mute=false,beat=0,nextBeat=0;
const voiceBuffers={};
let line=null,voiceSource=null;
// 不同角色先后发动时，压低上一句尾音并让它自然播完。暂停时分别记录两句的进度。
let tailSource=null;
function releaseSource(){
 if(voiceSource){voiceSource.stop();voiceSource.disconnect();voiceSource=null}
 if(tailSource){tailSource.stop();tailSource.disconnect();tailSource=null}
}
function stopVoice(){releaseSource();line=null}
function say(id){
 if(line?.id===id&&line.start===tick)return;
 const previous=phase==='play'&&line&&line.id!==id&&line.id!=='join'?{id:line.id,start:line.start}:null;
 stopVoice();line={id,start:tick,previous};
}
let bgmSrc=null,bgmGain=null,bgmId=null,bgmTry=0;
function startBgm(id){
 bgmId=id;
 try{
  if(!ac||!bus||!voiceBuffers[id])return;
  stopBgmSrc();bgmId=id;
 bgmSrc=ac.createBufferSource();bgmSrc.buffer=voiceBuffers[id];bgmSrc.loop=true;
 bgmGain=ac.createGain();bgmGain.gain.value=0;
  bgmSrc.connect(bgmGain).connect(bus);bgmSrc.start();
 }catch(e){stopBgmSrc();bgmId=null}
}
function stopBgmSrc(){
 if(bgmSrc){try{bgmSrc.stop()}catch(e){}try{bgmSrc.disconnect()}catch(e){}bgmSrc=null}
 if(bgmGain){try{bgmGain.disconnect()}catch(e){}bgmGain=null}
}
function stopBgm(){
 if(!bgmId&&!bgmSrc)return;
 const s=bgmSrc,g=bgmGain;
 bgmId=null;bgmSrc=null;bgmGain=null;
 try{if(g&&ac)g.gain.setTargetAtTime(0,ac.currentTime,.2)}catch(e){}
 setTimeout(()=>{try{s&&s.stop()}catch(e){}try{g&&g.disconnect()}catch(e){}},700);
}
function bgmTick(){
 try{
  if(!bgmId||!ac||!voiceBuffers[bgmId])return;
  if(!bgmSrc){if(ac.state!=='running')return;startBgm(bgmId)}
  if(!bgmGain)return;
  const duck=line?0.3:1;
  const tau=duck<1?0.15:0.35;
  if(bgmGain.gain.setTargetAtTime)bgmGain.gain.setTargetAtTime(.55*duck,ac.currentTime,tau);
  else bgmGain.gain.value=.55*duck;
 }catch(e){bgmId=null;try{stopBgmSrc()}catch(_){}}
}
/* ── 小4k 大招音乐：独立声道。不走配音通道（line 存在时 tone() 会把全场合成音效压到 24%，
   20 秒的音乐会让整局音效发闷），也不走 BGM 通道（会和猪肠姜的缝纫机 BGM 互相顶掉）。
   联机走快照里的 ult 字段同步，与 bgm 同一套机制。回合结束即停。 ── */
let ultSrc=null,ultGain=null,ultId=null;
function startUlt(id){
 const buffer=voiceBuffers[id];
 if(!ac||!bus||!buffer)return;
 stopUlt();
 try{
  ultSrc=ac.createBufferSource();ultSrc.buffer=buffer;
  ultGain=ac.createGain();ultGain.gain.value=1;
  ultSrc.connect(ultGain).connect(bus);ultSrc.start();
  ultId=id;
 }catch(e){stopUlt()}
}
function stopUlt(){
 if(ultSrc){try{ultSrc.stop()}catch(e){}try{ultSrc.disconnect()}catch(e){}ultSrc=null}
 if(ultGain){try{ultGain.disconnect()}catch(e){}ultGain=null}
 ultId=null;
}
function ultTick(){
 if(!ultSrc||!ultGain||!ac)return;
 try{
  const v=paused?0:1;
  if(ultGain.gain.setTargetAtTime)ultGain.gain.setTargetAtTime(v,ac.currentTime,.12);
  else ultGain.gain.value=v;
 }catch(e){}
}
function playVoice(cue,volume){
 const buffer=voiceBuffers[cue.id];
 if(!buffer)return null;
 const loop=cue.id==='zhu';
 const offset=loop?(tick-cue.start)%buffer.duration:(tick-cue.start);
 if(!loop&&offset>=buffer.duration)return null;
 const src=ac.createBufferSource(),gain=ac.createGain();
 src.buffer=buffer;gain.gain.value=(cue.id==='wang'?1.57:1.36)*volume;
 if(loop)src.loop=true;
 src.connect(gain).connect(bus);
 src.start(0,Math.max(0,offset));return src;
}
function syncVoice(){
 if(!line)return;
 const done=c=>!c||((c.id==='zhu')?false:tick-c.start>=(voiceBuffers[c.id]?.duration??3.3));
 if(done(line)&&done(line.previous)){stopVoice();return}
 if(paused||remotePause||mute){releaseSource();return}
 if(ac?.state!=='running')return;
 if(!voiceSource&&!done(line))voiceSource=playVoice(line,1);
 if(!tailSource&&!done(line.previous))tailSource=playVoice(line.previous,.35);
}
function unlock(){
 try{
  if(!ac){
   ac=new AudioContext();bus=ac.createGain();bus.gain.value=mute?0:.46;bus.connect(ac.destination);
   for(const [id,url] of Object.entries(voiceFiles))
    fetch(url).then(r=>r.arrayBuffer()).then(b=>ac.decodeAudioData(b))
      .then(b=>voiceBuffers[id]=b).catch(e=>console.warn('配音解码失败',id,e));
   noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);
   let data=noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  }
  if(ac.state==='suspended')ac.resume().catch(()=>{})
 }catch{}
}
function tone(from,to,dur,vol,type='triangle',delay=0){
 if(!ac||!bus||mute)return;
 const _j=1+(Math.random()-.5)*.06,_v=1+(Math.random()-.5)*.2;
 from*= _j;to*= _j;vol*=_v;
 if(line)vol*=.24;
 let t=ac.currentTime+delay,g=ac.createGain(),src;
 if(type==='noise'){
  src=ac.createBufferSource();src.buffer=noise;
  const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(from,t);f.frequency.exponentialRampToValueAtTime(to,t+dur);
  src.connect(f).connect(g)
 }else{
  src=ac.createOscillator();src.type=type;src.frequency.setValueAtTime(from,t);src.frequency.exponentialRampToValueAtTime(to,t+dur);src.connect(g)
 }
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.005);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 g.connect(bus);src.start(t);src.stop(t+dur+.012)
}
function sound(id){
 switch(id){
  case 'boom':case 'hit':tone(190,36,.25,.95);tone(4900,280,.22,.72,'noise');if(id==='boom')tone(420,40,.58,.64,'sawtooth');break;
  case 'block':tone(1180,540,.19,.24,'square');tone(6200,800,.16,.4,'noise');break;
  case 'jab':case 'swish':tone(800,4900,id==='jab'?.16:.3,.39,'noise');break;
  case 'jump':tone(140,520,.24,.25);break;
  case 'low':tone(140,100,.1,.14,'square');break;
  case 'full':tone(660,1320,.34,.18,'square');break;
  case 'charge':tone(86,740,.4,.26,'sawtooth');break;
  case 'wave':tone(1200,46,.45,.32,'square');tone(5600,340,.64,.64,'noise');break;
  case 'ready':case 'go':tone(id==='go'?880:440,330,.57,.33,'square');break;
  case 'ko':tone(360,45,.95,.48,'sawtooth',.1);break;
  case 'win':[392,523,659,784,1046].forEach((f,i)=>tone(f,f,.5,.24,'square',i*.125));break;
  default:tone(540,890,.17,.25,'square')
 }
}
function music(){
 if(!ac||paused||remotePause||phase!=='play'||mute)return;
 if(nextBeat<ac.currentTime-.1)nextBeat=ac.currentTime;
 while(nextBeat<ac.currentTime+.07){
  const delta=Math.max(0,nextBeat-ac.currentTime),n=beat%16,root=[110,87.31,130.81,98][Math.floor(beat/16)%4];
  if(n%2===0)tone(root*(n%8===6?1.5:1),root,.22,.145,'square',delta);
  if(n%8===0||n===10)tone(130,38,.23,.45,'sine',delta);
  if(n%8===4)tone(4600,300,.16,.18,'noise',delta);
  if(n%2)tone(7800,4400,.061,.07,'noise',delta);
  if(n%3===0) {let f=root*[2,3,4,4.5,3,4][n/3];tone(f,f,.3,.18,'triangle',delta)}
  beat++;nextBeat+=.13
 }
}


let draft=picks.slice(),ready=[false,false],lastPick=[0,0],beforeSelect,yaruUsed=false;
// 只有在线房间限制选角归属。同机时仍可分别控制两栏。
const localSide=()=>window.NETROLE==='guest'?1:window.NETROLE==='host'&&window.NETPEER?0:-1;
const ownsSide=i=>localSide()<0||localSide()===i;
const slotX=(side,index)=>27+side*888+(index%5)*102+(index>=5?51:0);
const slotY=index=>index<5?539:631;
const tips=[
 ['狂暴 8 秒，伤害提高 25%','攻击距离增加 50%'],
 ['变身黑熊 6 秒，攻速提高 30%','变身期间至少保留 1 点体力'],
 ['发射能量球，击飞对手','能量再次充满后可重复释放'],
 ['骑扫帚 10 秒，拳键发射魔法弹','腿键摆尾，击退效果翻倍'],
 ['光环定身 3 秒','对手攻速降低 30%，持续 5 秒'],
 ['护罩 7 秒，挡远程、推开近身对手','攻速提高 20%，攻击距离增加 30%'],
 ['召唤推进器，持续 10 秒','时间结束后将被逮捕'],
 ['骑上雅迪冠能，冲撞造成 78 点伤害','冲刺免疫控制，仍会受到伤害'],
 ['出拳或踢腿为缝纫机充能','蓄满 67 点束缚对手 5 秒，每秒扣 10 点']
];
function portrait(role,side,x,y,size,bear=false){
 const image=sprites[role===8?40:role===7?37:role===6?32:role===5?28:role===4?(yaruUsed?22:24):([3,13,6,19][role]??22)];
 const length=role===1?875:role===3?(bear?547:805):Math.min(image.width,image.height);
 const sx=role===7?0:role===1?(bear?899:0):role===3?(bear?1050:28):(image.width-length)/2;
 const flip=role===2?!side:side;
 ctx.save();ctx.translate(x+(flip?size:0),y);ctx.scale(flip?-1:1,1);
 ctx.drawImage(image,sx,role===3?(bear?20:0):(image.height-length)/2,length,length,0,0,size,size);
 ctx.restore();
}
function enterSelect(){
 if(phase==='select')return;
 if(phase==='home'&&!paused)setup(true);
 beforeSelect={bot,phase,paused,tick,line};
 draft=picks.slice();ready=[false,false];lastPick=[tick,tick];
 clearKeys();stopVoice();paused=false;phase='select';sound('ui');sync();
}
function exitSelect(){
 stopVoice();({bot,phase,paused,tick,line}=beforeSelect);sync();
}
function launchMatch(){
 if(phase==='select')picks=draft.slice();
 beat=0;setup();sync();
}
function pick(side,index){
 if(phase!=='select')return;
 stopVoice();
 draft[side]=(index+roster.length)%roster.length;
 lastPick[side]=tick;ready[side]=false;
 sound('ui');syncSelect();
}
function confirmPick(side){
 if(phase!=='select')return;
 if(bot&&!side){launchMatch();return}
 ready[side]=!ready[side];sound(ready[side]?'full':'ui');
 if(ready.every(Boolean))launchMatch();else syncSelect();
}
function audition(side){
 if(mute)return;
 const role=draft[side];
 stopVoice();
 if(role===2)sound('wave');
 else if(role===6)tone(262,523,.7,.18,'square');
 else say(['wang','special',null,'fan','yaru','harry',null,'rider','zhu3'][role]);
}
function acceptSelection(){
 const side=localSide();
 if(side===-1)launchMatch();
 else if(side===0)confirmPick(0);
 else window.netChoose?.('ready');
}
function selectInput(k){
 if(k==='Escape'||k==='KeyQ')exitSelect();
 else if(k==='Enter'||k==='Space')acceptSelection();
 else if(k==='KeyA'||k==='KeyD')pick(0,draft[0]+(k==='KeyA'?-1:1));
 else if(k==='ArrowLeft'||k==='ArrowRight')pick(1,draft[1]+(k==='ArrowLeft'?-1:1));
 else if(k==='KeyJ'||k==='Digit1')confirmPick(Number(k==='Digit1'));
 else if(k==='KeyL'||k==='Digit3')audition(Number(k==='Digit3'));
}
function initSelect(){
 for(let side=0;side<2;side++){
  for(let k=0;k<roster.length;k++){
   const btn=document.createElement('button');
   btn.id='slot'+side+k;
   btn.style.left=(slotX(side,k)/W*100)+'%';
   btn.style.top=slotY(k)/H*100+'%';
   btn.onclick=()=>{
    if(!ownsSide(side))return;
    unlock();btn.blur();
    if(localSide()===1)window.netChoose?.('pick',k);else pick(side,k)
   };
   $('choices').append(btn);
  }
  const hints=document.createElement('div');
  hints.className='hints';
  hints.innerHTML='<span><kbd>'+(side?'←':'A')+'</kbd><kbd>'+(side?'→':'D')+'</kbd>切换</span>'+
   '<button><kbd>'+(side?'1':'J')+'</kbd><span id="lock'+side+'">确认</span></button>'+
   '<button><kbd>'+(side?'3':'L')+'</kbd><span id="listen'+side+'">试听</span></button>';
  hints.querySelectorAll('button').forEach((btn,j)=>btn.onclick=()=>{
   if(!ownsSide(side))return;
   unlock();btn.blur();if(j)audition(side);else if(localSide()===1)window.netChoose?.('ready');else confirmPick(side);
  });
  $('instructions').append(hints);
 }
}
function syncSelect(){
 const side=localSide();
 $('changeMode').hidden=side>=0;
 $('exitSelect').hidden=side===1;
 $('start').querySelector('b').textContent=side<0?'开始对战':ready[side]?'取消准备':'确认角色';
 $('start').querySelector('span').textContent=side===1?'1':'ENTER';
 document.querySelectorAll('#instructions .hints').forEach((row,i)=>{
  for(const btn of row.querySelectorAll('button'))btn.disabled=!ownsSide(i)
 });
 $('exitSelect').lastChild.textContent=beforeSelect.paused?'返回暂停':beforeSelect.phase==='result'?'返回结算':'返回首页';
 $('changeMode').querySelector('span').textContent=bot?'电脑陪练':'双人对战';
 for(let i=0;i<2;i++){
  $('lock'+i).textContent=bot&&!i?'开战':ready[i]?'取消':'确认';
  $('listen'+i).textContent=mute?'已静音':'试听';
  for(let k=0;k<roster.length;k++){
   const btn=$('slot'+i+k);
   if(!btn)continue;
   btn.disabled=!ownsSide(i);
   const idx=k,role=roster[k];
   btn.setAttribute('aria-label',playerTag(i)+' 选择'+(role?role.name:''));
   btn.setAttribute('aria-pressed',String(idx===draft[i]));
  }
 }
}
function drawStandee(side,role){
 const ease=Math.max(0,1-(tick-lastPick[side])/.18);
 const x=428-22*ease*ease,base=438;
 const [sx,sy,sw,sh]=role===1?[117,90,627,786]:role===3?[48,4,617,874]:(frames[role===8?6:role===7?5:role===6?4:role===5?3:role===2?1:(role===4?2:0)]||frames[0])[0];
 const height=306+Math.round(Math.sin(tick*4+side)*3);
 const width=Math.round(sw*height/sh);
 const img=sprites[[0,8,1,14,20,26,30,34,38][role]??20];
 ctx.save();
 ctx.beginPath();ctx.ellipse(x,base-3,155,18,0,0,Math.PI*2);
 ctx.fillStyle='#090621ad';ctx.fill();
 ctx.strokeStyle=colors[side];ctx.lineWidth=3;ctx.stroke();
 ctx.shadowColor=colors[side];ctx.shadowBlur=14;
 ctx.drawImage(img,sx,sy,sw,sh,x-width/2,base-height,width,height);
 ctx.restore();
}
function drawSide(i){
 const role=draft[i],r=roster[role],c=colors[i],a=i?'right':'left',at=x=>i?W-x:x;
 ctx.save();ctx.translate(at(0),0);ctx.scale(i?-1:1,1);
 ctx.save();
 ctx.beginPath();ctx.moveTo(0,100);ctx.lineTo(657,100);ctx.lineTo(554,510);ctx.lineTo(0,510);ctx.closePath();ctx.clip();
 rect(0,100,670,410,grad(100,410,...(i?['#83302b','#ad3b22','#391835']:['#073276','#1149b5','#121d51'])));
 ctx.save();ctx.globalAlpha=.39;
 portrait(role,0,-152,-55,815);
 ctx.restore();
 const shade=ctx.createLinearGradient(0,0,660,0);
 shade.addColorStop(0,'#090521ae');shade.addColorStop(.52,'#0d0a2c69');shade.addColorStop(1,dark[i]+'55');
 rect(0,100,669,410,shade);
 for(let k=0;k<27;k++){
  const y=105+(k*83)%395,x=(k*379+tick*55)%920-250;
  poly([x,y,x+166,y-18,x+184,y-17,x+19,y+2],c+'30');
 }
 ctx.restore();
 poly([650,101,659,101,556,507,547,507],c);
 poly([666,101,669,101,566,507,563,507],paper);
 drawStandee(i,role);
 poly([44,228,174,228,161,271,44,271],c,7);
 for(let n=0;n<3;n++)poly([184+n*17,228,195+n*17,228,182+n*17,271,171+n*17,271],c);
 ctx.restore();
 text(playerTag(i),at(105),248,34,ink,0,'center',2);
 text(r.name,at(44),313,r.name.length>4?41:60,paper,10,a,2);
 if(ready[i])text('已就绪',at(53),375,30,gold,8,a,1.5);
}
function drawRoster(i){
 const c=colors[i],idx=draft[i],cx=i?1164:276;
 const r=roster[idx],tip=tips[idx];
 ctx.save();
 text(r.skill,cx,456,30,gold,6,'center',1.2);
 for(let row=0;row<2;row++)text(tip[row],cx,488+row*26,21,row? '#cdc8ef':paper,3);
 for(let k=0;k<roster.length;k++){
  const x=slotX(i,k),y=slotY(k),on=idx===k;
  const label=roster[k].name;
  if(on){ctx.shadowColor=c;ctx.shadowBlur=12}
  cut(x-2,y-2,94,86,6,on?c:'#524565');ctx.shadowBlur=0;
  rect(x+2,y+2,86,78,ink);
  ctx.save();ctx.beginPath();ctx.rect(x+3,y+3,84,57);ctx.clip();
  portrait(k,i,x+3,y-7,84);ctx.restore();
  if(!on)rect(x+3,y+3,84,57,'#10092351');
  rect(x+2,y+59,86,21,on?c:'#211a37');
  ctx.save();ctx.translate(x+45,y+69);
  ctx.font='18px Pixel, "Microsoft YaHei", sans-serif';
  ctx.scale(Math.min(1,81/ctx.measureText(label).width),1);
  text(label,0,0,18,on?ink:paper,0,'center',.7);ctx.restore();
  if(on){
   poly([x,y,x+32,y,x,y+28],c);
   poly([x+90,y+82,x+77,y+82,x+90,y+69],paper);
   rect(x+2,y+1,86,2,paper)
  }
 }
 ctx.restore()
}
function drawSelect(){
 ctx.save();
 ctx.drawImage(sprites[2],0,-95,1440,810);rect(0,0,W,H,'#120f32a1');
 rect(0,100,W,415,grad(100,415,'#150920ff','#0f092729','#08041caa'));
 rect(0,445,W,365,grad(445,365,'#221b40','#100b25','#140e2a'));
 ctx.save();ctx.beginPath();ctx.rect(0,100,W,345);ctx.clip();
 for(let i=0;i<2;i++)drawSide(i);
 ctx.restore();
 ctx.save();ctx.translate(720,275);ctx.scale(1.12,1.12);ctx.translate(-720,-459);vs();ctx.restore();
 rect(0,0,W,100,grad(0,100,'#31244a','#1a1230','#0e0a22'));
 rect(0,97,W,6,ink);rect(0,97,720,3,colors[0]);rect(720,97,720,3,colors[1]);
 poly([440,0,1000,0,920,114,520,114],'#140e2a',5);
 for(let s of [-1,1]){
  ctx.save();ctx.translate(720,57);ctx.scale(s,1);
  for(let j=0;j<3;j++){
   const x=163+j*24;
   poly([x,0,x+13,-19,x+27,-19,x+14,0,x+27,19,x+13,19],['#ffdf51','#f69930','#ba5d29'][j]);
  }
  ctx.restore();
 }
 text('角色选择',720,52,61,grad(20,64,'#ffffff','#fff8ce','#ffd65a'),9,'center',2);
 rect(0,443,W,4,'#070520');rect(0,443,532,3,colors[0]);rect(908,443,532,3,colors[1]);
 for(let i=0;i<2;i++){
  const cx=i?1164:276;
  cut(cx-137,434,274,44,9,'#211a3d');drawRoster(i)
 }
 const me=localSide();
 const status=me>=0?(ready[me]?'等待对手确认':ready[1-me]?'对手已就绪':'选择你的角色'):
  bot?'选择角色和对手':ready[0]?'等待 2P 确认':ready[1]?'等待 1P 确认':'双方选择角色';
 text(status,720,505,26,paper,5,'center',1);
 for(const i of [0,1]){
  const x=i?793:647,on=ready[i];
  cut(x-63,534,126,36,5,on?colors[i]:'#302543');
  text(playerTag(i)+(on?' 就绪':bot&&i?' 陪练':' 选角'),x,552,20,on?ink:colors[i],0,'center',.7);
 }
 text('每回合一次必杀，奶龙除外',720,689,20,'#c5bce0',3);
 rect(0,728,W,82,'#0c081e');rect(0,728,W,3,'#453759');
 ctx.restore();
}

let loaded=false,last=0,acc=0,oldPhase='';
function previewSpecial(i){
 if(paused||phase!=='home')return;
 const cancel=demo?.side===i;
 setup(true);
 if(!cancel){
  const p=players[i],o=players[1-i];
  demo={side:i,time:0};
  if(p.yaru)o.x=p.x+410*p.face;
  startSpecial(p);
 }
 sync();
}
function previewStep(){
 if(!demo)return;
 const p=players[demo.side],o=players[1-demo.side];
 const t=demo.time+=step;
 if(p.dash){motorMove(p,step);motorContact(p,o)}
 if(p.dragon)advance(p,o,step);
 if(p.fan&&t>=.5&&t-step<.5)fireBolt(p);
 if(p.pig&&t<2.55&&Math.floor(t*5)>Math.floor((t-step)*5))sewCharge(p);
 if(p.rocket)rocketTick(step);
 if(p.rage){
  p.action=t>=.45&&t<.79?'punch':t>=1.15&&t<1.71?'kick':null;
  p.age=p.action?t-(p.action==='kick'?1.15:.45):0
 }
 for(const shot of shots)shot.x+=shot.d*(shot.bolt?940:805)*step;
 shots=shots.filter(shot=>{
  if(Math.abs(o.x-shot.x)>95)return true;
  sparks(shot.x,shot.y,colors[p.i],20,'hit',p.face);sound('hit');return false
 });
 statusStep(p);
 if(t>(p.qin?4:p.dragon?1.55:p.pig?3.6:3.15)){setup(true);sync()}
}
function sync(){
 const home=phase==='home',end=phase==='result',sel=phase==='select';
 $('selection').hidden=!sel;
 document.querySelector('main').classList.toggle('selecting',sel);

 $('choose').hidden=paused||!(home||end);
 $('choose').classList.toggle('result',end);
 $('choose').style.left=names[0].length>2?'25.3%':'23%';
 for(const p of players){
  const btn=$(p.i?'rightPeek':'peek');
  btn.hidden=!home||paused;
  btn.querySelector('span').textContent=demo?.side===p.i?'结束预览':'预览必杀';
 }
 $('leftName').textContent=names[0];$('rightName').textContent=names[1];
 for(const [i,key] of ['skills','details'].entries()){
  const r=roster[picks[i]];
  $(key).textContent=playerTag(i)+'　'+r.name+'「'+r.skill+'」　'+r.desc;
 }
 $('start').hidden=!!demo||paused||!(home||end||sel);$('start').querySelector('b').textContent=end?'再来一局':home?'选择角色':'开始对战';
 if(sel)syncSelect();
 $('mode').hidden=!!demo||paused||!(home||end)||localSide()>=0;$('mode').textContent=end?'返回首页':(typeof NETROLE!=='undefined'&&NETROLE==='guest')?'联机对战':bot?'电脑陪练':'双人对战';
 $('mode').title=end?'返回首页 (C)':'切换对手 (C)';
 $('info').style.display=home||end?'':'none';$('pause').style.display=home||end?'none':'';
 $('cover').hidden=!paused;$('help').title=home||end?'操作说明 (Esc)':'暂停 (Esc)';
 $('title').textContent=home||end?'操作说明':'对战暂停';$('resume').textContent=home||end?'返回':'继续对战';
 $('back').hidden=home;$('reset').hidden=home||end;
 $('repick').hidden=home;
 $('credits').hidden=!picks.some(n=>n===0||n===1||n===7);
 $('waves').style.display=mute?'none':'';$('mute').style.display=mute?'':'none';
 document.querySelector('nav').inert=paused;
 oldPhase=phase
}
function pause(){clearKeys();paused=!paused;syncVoice();sync()}
function toggleSound(){mute=!mute;if(bus)bus.gain.value=mute?0:.46;sync();if(!mute)sound('ui')}
async function full(){
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
 catch{$('full').title='请按 F11 进入全屏'}
}
function start(){if(paused)pause();else if(phase==='home')enterSelect();else if(phase==='select')acceptSelection();else if(phase==='result')launchMatch()}
function mode(){
 if(paused||localSide()>=0)return;
 if(phase==='result'){setup(true);sync()}
 else if(phase==='home'||phase==='select'){bot=!bot;ready.fill(false);sound('ui');sync()}
}
initSelect();
for(let [id,fn] of Object.entries({start,mode,choose:enterSelect,peek:()=>previewSpecial(0),rightPeek:()=>previewSpecial(1),exitSelect,changeMode:mode,repick:enterSelect,audio:toggleSound,help:pause,resume:pause,back:()=>{setup(true);sync()},reset:()=>{setup();sync()},full})){
 $(id).onclick=()=>{if(!loaded)return;unlock();$(id).blur();fn()}
}
const valid=keys.flat(),aliases={Numpad1:'Digit1',Numpad2:'Digit2',Numpad3:'Digit3',NumpadEnter:'Enter'};
window.addEventListener('keydown',e=>{
 if(!loaded||e.altKey||e.ctrlKey||e.metaKey)return;
 let k=aliases[e.code]||e.code;
 if((k==='Enter'||k==='Space')&&document.activeElement.tagName==='BUTTON')return;
 if(!valid.includes(k)&&!['Enter','Space','Escape','KeyP','KeyM','KeyV','KeyC','KeyQ'].includes(k))return;
 e.preventDefault();if(e.repeat)return;unlock();
 if(k==='KeyM')toggleSound();
 else if(k==='KeyV')full();
 else if(k==='KeyC')mode();
 else if(phase==='select')selectInput(k);
 else if(k==='Escape'||k==='KeyP')pause();
 else if(k==='KeyQ'&&(phase==='home'||phase==='result'||paused))enterSelect();
 else if((k==='KeyL'||k==='Digit3')&&phase==='home')previewSpecial(Number(k==='Digit3'));
 else if(k==='Enter'||k==='Space')start();
 else if(!paused&&(phase==='intro'||phase==='play')){
  held.add(k);if(phase==='play')pressed.add(k)
 }
});
window.addEventListener('keyup',e=>held.delete(aliases[e.code]||e.code));
function blurGame(){clearKeys();if(localSide()===1)return;if(!paused&&(phase==='play'||phase==='intro'))pause();else if(phase==='select')stopVoice()}
window.addEventListener('blur',blurGame);
window.addEventListener('wheel',e=>{
 if(phase!=='select'||!loaded)return;
 e.preventDefault();
 const side=e.clientX>innerWidth/2?1:0;
 if(!ownsSide(side))return;
 const index=(draft[side]+(e.deltaY>0?1:-1)+roster.length)%roster.length;
 if(localSide()===1)window.netChoose?.('pick',index);else pick(side,index);
},{passive:false});
document.addEventListener('visibilitychange',()=>{if(document.hidden)blurGame()});
function frame(now){
 if(!last)last=now;
 acc+=Math.min(.09,(now-last)/1000);last=now;
 while(acc>=step){update(step);acc-=step}
 if(phase!==oldPhase)sync();
 syncVoice();ultTick();music();draw();
 if(remotePause&&localSide()===1&&phase!=='select'){
  rect(0,0,W,H,'#0c081eb0');text('房主已暂停',720,400,57,gold,10,'center',2)
 }
 requestAnimationFrame(frame)
}
Promise.all([document.fonts.load('24px Pixel'),...sprites.map(img=>img.decode())]).then(()=>{
  loaded=true;setup(true);sync();$('loading').hidden=true;requestAnimationFrame(frame)
}).catch(e=>{$('loading').textContent='加载失败，请使用最新版 Edge 或 Chrome 打开';console.error(e)})
