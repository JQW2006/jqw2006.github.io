(() => {
  'use strict';
  const art = window.XixiArt;
  const page = document.getElementById('xixi-play');
  const pet = document.getElementById('xixi');
  const thread = document.querySelector('#xixi-thread path');
  const c = pet.querySelector('canvas').getContext('2d');
  const sound = document.getElementById('xixi-audio');
  if (!art || !c) return;

  const {min,max,abs,sign,round,sin,cos,PI,hypot} = Math;
  const clamp = (v,lo,hi) => min(hi,max(lo,v));
  const mix = (a,b,u) => a+(b-a)*u;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const dark = () => document.documentElement.dataset.theme === 'dark';
  const [FISH,YARN,FEATHER,PAD,LAP] = [1,2,3,4,5];
  const cat = {dir:1,step:0,pose:['rest',0]};
  let audio, purring = false, t = 0, last = 0, tick;
  let home, rack, floors, maxX, pageH, goal, width, journey, exclusion;
  let tool, drag, expanded = false, ready = false, useUntil = 0;
  let gazeAt, action, sleepyAt = 10, rubs = 0, lastRub = -5;
  let lastPrint = 0, sparkAt = -1, sparks = [], stillFrame;
  const items = {};
  const names = ['','Give Xixi a treat','Drag or toss the yarn','Drag the feather','Scratch the pad','Knead and nap'];
  const prop = (index,movable=false) => {
    const b = document.createElement('button');
    const canvas = document.createElement('canvas');
    b.type = 'button';
    b.title = names[index];
    b.setAttribute('aria-label',names[index]);
    b.className = movable ? 'movable' : 'prop';
    canvas.width = canvas.height = 126;
    canvas.setAttribute('aria-hidden','true');
    b.append(canvas);
    items[index] = {b,ctx:canvas.getContext('2d')};
    page.insertBefore(b,sound);
    if (movable) {
      b.addEventListener('pointerdown',e => pickUp(e,index));
      b.addEventListener('keydown',e => aimWithKeys(e,index));
    }
    b.addEventListener('click',e => {
      if (movable && e.detail) return;
      play(index);
    });
  };
  prop(YARN,true);
  prop(FEATHER,true);
  prop(FISH);
  prop(PAD);
  prop(LAP);
  sound.className = 'prop';

  // A soft pulse train filtered through noise gives each breath a low rumble.
  // Audio is opt-in and quiets down when the visitor returns to reading.
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  sound.hidden = !AudioEngine;
  function off() {
    if (audio) audio.close();
    audio = undefined;
    sound.setAttribute('aria-pressed','false');
  }
  function purr(yes) {
    if (!audio || purring === yes) return;
    purring = yes;
    audio.rumble.gain.setTargetAtTime(yes ? .25 : 0,audio.currentTime,.14);
  }
  function tone(freq,end,length,level=.035) {
    if (!audio) return;
    const now = audio.currentTime, osc = audio.createOscillator(), gain = audio.createGain();
    osc.frequency.setValueAtTime(freq,now);
    osc.frequency.exponentialRampToValueAtTime(end,now+length);
    gain.gain.setValueAtTime(0,now);
    gain.gain.linearRampToValueAtTime(level,now+.01);
    gain.gain.exponentialRampToValueAtTime(.0001,now+length);
    osc.connect(gain).connect(audio.destination);
    osc.start(); osc.stop(now+length);
  }
  sound.addEventListener('click',() => {
    if (audio) return off();
    try {
      audio = new AudioEngine();
      const rate = audio.sampleRate, buf = audio.createBuffer(1,rate*4,rate);
      const channel = buf.getChannelData(0);
      let noise = 0;
      for (let i=0; i<channel.length; i++) {
        const s = i/rate, breath = sin(s*PI), pulse = 2*PI*25*s + .85*sin(PI*s);
        noise = .975*noise+.025*(Math.random()-.5);
        channel[i] = (.24+.67*abs(breath))*(.55+.45*cos(pulse))*
          (.23*sin(3*pulse)+.09*sin(4*pulse)+noise*4);
      }
      const source = audio.createBufferSource();
      audio.rumble = audio.createGain();
      audio.rumble.gain.value = 0;
      source.buffer = buf; source.loop = true;
      source.connect(audio.rumble).connect(audio.destination);
      source.start(); purring = false;
      sound.setAttribute('aria-pressed','true');
      tone(660,890,.2);
      react('pet');
    } catch { off(); sound.hidden = true; }
  });

  const box = el => {
    const r = el.getBoundingClientRect();
    return {left:r.left+scrollX,right:r.right+scrollX,top:r.top+scrollY,bottom:r.bottom+scrollY};
  };
  function place(el,x,bottom,w) {
    el.style.transform = 'translate3d('+round(x-w/2)+'px,'+round(bottom-(el === pet ? w/1.27 : w))+'px,0)';
  }

  // The resting curve is drawn on a 562 × 54 strip. The last column is
  // distance along a taut strand, so pulling it opens the little loop.
  const strand = [
    [76,12,.13], [85,54,.20], [199,35,.33],
    [313,16,.46], [335,23,.53], [369,34,.60],
    [398,44,.64], [435,5,.68], [402,9,.72],
    [377,12,.76], [384,46,.80], [440,38,.84],
    [496,30,.88], [505,20,.92], [542,36,.96],
    [548,38.67,.973], [554.67,38.67,.987]
  ];
  let threadTop, threadScale, trailing;
  function drawThread(dt) {
    if (items[YARN].b.hidden) {
      if (trailing) thread.removeAttribute('d');
      trailing = null;
      return;
    }
    // The idle toy is painted 5px below the center of its 42px button.
    const active = tool?.type === YARN;
    const x = round(active ? tool.x : rack.x);
    const y = round(active ? tool.y : rack.y-16);
    if (trailing?.x === x && trailing.y === y) return;
    if (!trailing || reduced.matches) trailing = {x,y};

    // Only the middle of the thread lags. Both ends follow their anchors
    // exactly, including during a throw, a bat from Xixi and the return.
    const follow = 1-Math.exp(-dt*13);
    trailing.x = mix(trailing.x,x,follow);
    trailing.y = mix(trailing.y,y,follow);
    if (hypot(trailing.x-x,trailing.y-y)<.3) trailing = {x,y};
    const length = hypot(x,y-threadTop);
    const pull = clamp(hypot(x-rack.x,y-rack.y+16)/(rack.x*.52),0,1);
    const tension = pull*pull*(3-2*pull);
    const slack = max(0,rack.x-length);
    const sag = tension*min(92,20+slack*.32)*min(1,rack.x/max(1,length));
    const bendX = clamp(trailing.x-x,-70,70) + slack*.18;
    const bendY = clamp(trailing.y-y,-60,60) + sag;
    let d = 'M0 '+threadTop+' C';
    for (const [px,py,u] of strand) {
      const weight = 4*u*(1-u);
      const cx = x*mix(px/562,u,tension) + weight*bendX;
      const cy = mix(threadTop,y,u) + weight*bendY + (py-mix(14,36,u))*threadScale*(1-tension);
      d += ' '+cx.toFixed(2)+' '+cy.toFixed(2);
    }
    thread.setAttribute('d',d+' '+x+' '+y);
  }
  // Build ledges from real lines of type. Reserve text and links even when
  // the visitor changes font size, zooms, or wraps the publication title.
  function measure() {
    const photo = box(document.querySelector('.portrait'));
    const profile = box(document.querySelector('.intro'));
    const mobile = matchMedia('(max-width:650px)').matches;
    maxX = document.documentElement.clientWidth;
    pageH = Math.ceil(box(document.querySelector('footer')).bottom);
    page.style.height = pageH+'px';
    width = mobile ? clamp(maxX*.218,68,100) : clamp(maxX*.12,78,148);
    const x = (mobile ? photo.right-13 : photo.left-31)-width*.5;
    home = {x,y:mobile ? photo.top : profile.bottom,w:width};
    rack = {x:x-width*.5-(mobile ? 21 : 32),y:home.y};
    threadScale = (mobile ? 19 : clamp(maxX*.0475,34,54))/54;
    threadTop = rack.y - 40*threadScale - (mobile ? 5 : 0);
    const line = mobile ? profile.bottom : rack.y;
    const end = mobile ? (profile.left+profile.right)/2+88 : rack.x-46;
    for (const [j,key] of [FEATHER,FISH,PAD,LAP,0].entries()) {
      const item = items[key];
      if (item) item.pos = {x:end-44*j,y:line};
      place(item ? item.b : sound,end-44*j,line,42);
    }
    items[YARN].pos = rack;
    exclusion = [];
    const range = document.createRange();
    const walker = document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.textContent.trim() || page.contains(node) || node.parentElement.closest('script,svg')) continue;
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) {
        exclusion.push({left:r.left+scrollX,right:r.right+scrollX,top:r.top+scrollY,bottom:r.bottom+scrollY});
      }
    }
    for (const el of document.querySelectorAll('a, .emblem, .portrait, #theme')) exclusion.push(box(el));
    const lines = [home.y,photo.top,photo.bottom,profile.bottom];
    for (const el of document.querySelectorAll('main section:not(.intro),h2,article,footer')) {
      const r = box(el);
      lines.push(el.tagName === 'H2' ? r.bottom : r.top);
    }
    floors = [home];
    for (const y of new Set(lines)) {
      for (const w of [min(width,110),min(width,72),55]) {
        for (let x=profile.left+w/2; x<=profile.right-w/2; x+=12) {
          const blocked = exclusion.some(r => r.left < x+w/2+5 && r.right > x-w/2-5 &&
            r.top < y-1 && r.bottom > y-w*.8-4);
          if (!blocked) floors.push({x,y,w});
        }
      }
    }
    reset();
  }
  function nearest(x,y) {
    let dist = Infinity, best = home;
    for (const ledge of floors) {
      const cost = hypot(x-ledge.x,(y-ledge.y)*1.22) - ledge.w*.56;
      if (cost < dist) { dist=cost; best=ledge; }
    }
    return best;
  }
  function reset() {
    if (drag && drag.el.hasPointerCapture(drag.id)) drag.el.releasePointerCapture(drag.id);
    drag = tool = action = journey = null;
    trailing = null;
    expanded = false;
    goal = home;
    Object.assign(cat,home,{dir:1,lift:0});
    sleepyAt = t+10;
    render();
    start();
  }
  function approach(point) {
    goal = point;
    journey = null;
  }
  function goHome() {
    if (tool?.type===YARN && !reduced.matches) {
      tool.back ??= {x:tool.x,y:tool.y,angle:tool.angle,at:t};
    } else tool = null;
    action = null;
    expanded = false;
    approach(home);
    sleepyAt = t+3.6;
    if (audio) off();
  }
  function pawPrint() {
    if (reduced.matches || t-lastPrint < .17) return;
    lastPrint = t;
    const mark = document.createElementNS('http://www.w3.org/2000/svg','svg');
    mark.setAttribute('viewBox','0 0 20 19');
    mark.classList.add('trail');
    mark.innerHTML = '<ellipse cx="3" cy="8" rx="2" ry="2.6"/><ellipse cx="7" cy="4" rx="2" ry="2.7"/><ellipse cx="13" cy="4" rx="2" ry="2.7"/><ellipse cx="17" cy="8" rx="2" ry="2.6"/><path d="M4 15Q4 12 8 9Q10 7 12 9Q19 16 14 17Q10 16 6 17Q4 17 4 15"/>';
    mark.style.transform = 'translate('+round(cat.x+cat.dir*cat.w*.51)+'px,'+round(cat.y-16)+'px) rotate('+(-cat.dir*74)+'deg)';
    page.append(mark);
    mark.addEventListener('animationend',() => mark.remove(),{once:true});
  }

  function move(dt) {
    const dx = goal.x-cat.x, dy = goal.y-cat.y;
    if (reduced.matches || hypot(dx,dy)<1.4) {
      Object.assign(cat,goal,{lift:0});
      journey = null;
      return null;
    }
    if (!journey && abs(dx)>2) cat.dir = -sign(dx);
    if (!journey && abs(dy)>12) {
      journey = {start:t,x:cat.x,y:cat.y,w:cat.w,duration:clamp(hypot(dx,dy)/850,.36,.69)};
    }
    if (journey) {
      const u = clamp((t-journey.start-.09)/journey.duration,0,1);
      cat.x = mix(journey.x,goal.x,u);
      cat.y = mix(journey.y,goal.y,u);
      cat.w = mix(journey.w,goal.w,u);
      cat.lift = 4*u*(1-u)*min(88,journey.y*.44);
      if (u === 1) journey = null;
      return ['chase',u===0 ? 0 : u<.34 ? 1 : u<.76 ? 2 : 3];
    }
    const step = min(abs(dx),dt*clamp(abs(dx)*2.5,173,494));
    cat.x += step*sign(dx);
    cat.y += dy*min(1,dt*16);
    cat.w = mix(cat.w,goal.w,min(1,dt*10));
    cat.step += step/(cat.w*.17);
    cat.lift = 0;
    if (abs(dx)>25) pawPrint();
    return ['walk',Math.floor(cat.step)%6];
  }
  function sparkle(kind,x=0,y=-.72) {
    if (reduced.matches || t-sparkAt<.18) return;
    sparkAt = t;
    sparks = [0,1,2,3].map(i=>({kind,x:x*480,y:y*480,i}));
  }
  function react(name) {
    action = {name,start:t};
    sleepyAt = t+6;
    if (name==='paw') {
      sparkle('star',-.32,-.54);
      tone(680,1100,.25);
    } else if (name==='pet' || name==='roll' || name==='nap') {
      sparkle('heart',-.1,-.79);
      tone(380,622,.18,.018);
    }
  }
  function petAt(x,y,tap) {
    const u = (x-cat.x)*cat.dir/cat.w;
    if (action?.name==='roll') {
      sparkle('heart',u,-.56);
      return;
    }
    if (u>0 && (tap || t-lastRub>.24)) {
      rubs = t-lastRub<2 ? rubs+1 : 1;
      lastRub = t;
      if (rubs===3) {
        rubs = 0; react('roll'); return;
      }
    }
    if (tap && u<-.025 && y>cat.y-cat.w*.19) react('paw');
    else if (tap || !action || t-action.start>1.35) react('pet');
    else sparkle('heart',u,-.73);
  }

  function reveal() {
    expanded = true;
    useUntil = t+10;
    sleepyAt = t+8;
    preload();
    start();
  }
  function guide(x,y) {
    const side = x<cat.x-19 ? 1 : x>cat.x+19 ? -1 : cat.dir;
    const offset = (tool?.type===FEATHER ? .63 : .75)*min(width,114);
    goal = nearest(x+side*offset,y+20);
    sleepyAt = t+8;
  }
  function play(type) {
    reveal();
    action = null;
    tool = null;
    if (type === YARN || type === FEATHER) {
      const item = items[type];
      tool = {type,x:item.pos.x,y:item.pos.y-18,angle:0};
      const x = home.x > maxX*.5 ? maxX*.22 : maxX*.78;
      releaseToy(x,home.y-65,0);
    } else {
      if (type === LAP) {
        approach(home);
        react('nap');
      } else if (type === PAD) {
        react('scratch');
      } else if (type === FISH) {
        react('snack');
        tone(360,740,.19);
      }
    }
  }
  function releaseToy(x,y,vx) {
    const end = clamp(x+vx*.24,25,maxX-25);
    guide(end,y);
    const feather = tool.type===FEATHER;
    const dir = end < goal.x ? 1 : -1;
    const ty = goal.y-(feather ? goal.w*.89 : 16);
    // Fit the toy as well as the cat into whitespace. Both stay draggable.
    let target;
    for (const side of [dir,-dir]) {
      const tx = goal.x-side*(goal.w*.5+23);
      if (tx<22 || tx>maxX-22) continue;
      if (!exclusion.some(r => r.left<tx+21 && r.right>tx-21 && r.top<ty+22 && r.bottom>ty-25)) {
        target = tx;
        break;
      }
    }
    if (target===undefined) target = goal.x-dir*(goal.w*.5-13);
    Object.assign(tool,{fromX:tool.x,fromY:tool.y,fromAngle:tool.angle,back:null,hit:null,
      toX:target,toY:ty,at:t,dir:target<goal.x ? 1 : -1});
    useUntil = t+5.6;
  }
  function updateToy() {
    if (!tool || drag) return;
    if (tool.back) {
      const from = tool.back;
      const u = clamp((t-from.at)/.5,0,1);
      const ease = u*u*(3-2*u);
      tool.x = mix(from.x,rack.x,ease);
      tool.y = mix(from.y,rack.y-16,ease);
      const turns = round((from.angle+(rack.x-from.x)/16)/(2*PI));
      tool.angle = mix(from.angle,turns*2*PI,ease);
      if (u===1) tool = null;
      return;
    }
    const age = t-tool.at;
    const feather = tool.type===FEATHER;
    const u = reduced.matches ? 1 : min(1,age/.62);
    tool.x = mix(tool.fromX,tool.toX,u*(2-u));
    tool.y = mix(tool.fromY,tool.toY,u*u)-4*u*(1-u)*68;
    if (feather) {
      tool.angle = sin(age*5)*.52-.6;
      if (!reduced.matches) tool.y += 9*sin(6*age);
    } else {
      const rebound = max(0,age-.62);
      tool.angle = tool.fromAngle+(tool.x-tool.fromX)/16;
      if (!reduced.matches) tool.y -= abs(sin(rebound*11))*39*Math.exp(-rebound*4);
    }
    if (!tool.hit && u===1 && hypot(goal.x-cat.x,goal.y-cat.y)<3) {
      cat.dir = tool.dir;
      tool.hit = t;
      react(feather ? 'pounce' : 'bat');
      tone(feather ? 1200 : 210,feather ? 1600 : 424,.18);
    }
    if (tool.hit && !feather) {
      const v = min(1,(t-tool.hit)/.52);
      tool.x = clamp(tool.toX-tool.dir*32*sin(PI*v),18,maxX-18);
      tool.y = tool.toY-32*4*v*(1-v);
      tool.angle += 2*v;
    }
  }
  function pickUp(e,type) {
    if (drag || e.button!==0) return;
    reveal();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId,type,el,x:e.pageX,y:e.pageY,clientY:e.clientY,time:e.timeStamp,moved:false,vx:0};
    if (type) {
      tool = {type,x:e.pageX,y:e.pageY,angle:tool?.type===type ? tool.angle : 0};
      action = null;
    } else {
      tool = null;
      journey = null;
      goal = hypot(cat.x-home.x,cat.y-home.y)<2 ? home : nearest(cat.x,cat.y);
      petAt(e.pageX,e.pageY,true);
    }
  }
  function dragToy(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const x = clamp(e.pageX,19,maxX-19), y = clamp(e.pageY,23,pageH-24);
    const dx = x-drag.x, dy = y-drag.y;
    if (hypot(dx,dy)<3) return;
    drag.moved = true;
    drag.vx = clamp(dx*1000/max(14,e.timeStamp-drag.time),-1060,1060);
    Object.assign(drag,{x,y,clientY:e.clientY,time:e.timeStamp});
    useUntil = t+8;
    if (!drag.type) {
      if (abs(x-cat.x)<cat.w*.6 && abs(y-cat.y)<cat.w) petAt(x,y,false);
      return;
    }
    tool.x=x; tool.y=y;
    tool.angle = drag.type===YARN ? tool.angle+dx/17 : -.65+drag.vx*.0008;
    guide(x,y);
  }
  function followEdge(dt) {
    if (!drag?.type || !drag.moved || reduced.matches) return;
    const d = drag.clientY<40 ? drag.clientY-40 : max(0,drag.clientY-innerHeight+40);
    if (!d) return;
    const before = scrollY;
    window.scrollBy({top:clamp(d,-40,40)*dt*9,behavior:'instant'});
    if (scrollY===before) return;
    drag.y = tool.y = clamp(scrollY+drag.clientY,23,pageH-24);
    guide(drag.x,drag.y);
  }
  function drop(e) {
    if (!drag || e.pointerId!==drag.id) return;
    const hand = drag;
    drag = null;
    if (e.type==='pointercancel') return goHome();
    if (!hand.type) return;
    if (!hand.moved) play(hand.type);
    else releaseToy(hand.x,hand.y,e.timeStamp-hand.time<103 ? hand.vx : 0);
  }
  function aimWithKeys(e,type) {
    const delta = {ArrowUp:[0,-130],ArrowDown:[0,130],ArrowLeft:[-90,0],ArrowRight:[90,0]}[e.key];
    if (!delta || drag) return;
    e.preventDefault();
    reveal();
    if (tool?.type!==type) tool = {type,...items[type].pos,angle:0};
    const x = clamp((tool.toX ?? tool.x)+delta[0],25,maxX-25);
    const y = clamp((tool.toY ?? tool.y)+delta[1],70,pageH-24);
    releaseToy(x,y,0);
  }

  pet.addEventListener('pointerdown',e=>pickUp(e,0));
  pet.addEventListener('click',e=>{
    if (!e.detail && !drag) { reveal(); react('pet'); }
  });
  pet.addEventListener('pointerenter',() => {
    if (!action && !tool && !journey && !drag) react('look');
    preload();
    start();
  });
  page.addEventListener('pointermove',dragToy);
  for (const event of ['pointerup','pointercancel','lostpointercapture']) page.addEventListener(event,drop);
  document.addEventListener('pointermove',e=>{
    if (drag || e.pointerType==='touch') return;
    const x = e.pageX-cat.x+cat.dir*cat.w*.19;
    const y = e.pageY-cat.y+cat.w*.48;
    gazeAt = hypot(x,y)<260 ? {x:x*cat.dir,y} : null;
    if (gazeAt && t>sleepyAt) sleepyAt = t+5;
  },{passive:true});
  document.addEventListener('pointerdown',e=>{
    if (!drag && expanded && !page.contains(e.target)) goHome();
  },{passive:true});
  document.addEventListener('keydown',e=>{
    if (e.key==='Escape' && expanded) {
      if (drag) reset();
      else goHome();
      if (page.contains(document.activeElement)) pet.focus({preventScroll:true});
    }
  });
  sound.addEventListener('click',reveal);
  items[PAD].b.addEventListener('pointermove',e=>{
    if (!e.buttons || drag) return;
    if (action?.name!=='scratch' || t-action.start>.48) play(PAD);
  });

  function pose() {
    if (drag?.type) {
      if (abs(tool.x-cat.x)>15) cat.dir = tool.x<cat.x ? 1 : -1;
      return ['chase',tool.y<cat.y-cat.w*.68 ? 4 : 0];
    }
    if (action) {
      const a = t-action.start;
      switch(action.name) {
        case 'look': if (a<1) return ['rest',1]; break;
        case 'paw': if (a<1.1) return ['chase',4]; break;
        case 'pet':
          if (a<.6) return ['rest',2];
          if (a<2.3) return ['knead',Math.floor((a-.6)*7)%6];
          break;
        case 'bat':
          if (a<.46) return ['chase',5];
          if (a<1.4) return ['snack',0];
          break;
        case 'pounce':
          if (a<.16) return ['chase',0];
          if (a<.7) {
            cat.lift = reduced.matches ? 0 : sin(PI*(a-.16)/.54)*cat.w*.39;
            if (a>.31 && a<.41) sparkle('star',-.47,-.55);
            return ['chase',a<.46 ? 1 : 2];
          }
          if (a<1) return ['chase',3];
          if (a<1.9) return ['chase',4];
          break;
        case 'roll': {
          const frames = [0,1,2,3,3,4,4,5,5,3,3,4,4,5,5,4,4,3,2,1,0];
          const step = Math.floor(a*6);
          if (step<frames.length) return ['roll',frames[step]];
          break;
        }
        case 'scratch':
          if (a<2.4) {
            if (a%.42<.11) sparkle('chip',-.24,-.085);
            return ['knead',Math.floor(a*13)%6];
          }
          if (a<2.9) return ['snack',1];
          break;
        case 'snack':
          if (a<.48) return ['snack',0];
          if (a<.8) return ['snack',1];
          if (a<1.45) {
            if (a<.91) sparkle('crumb',-.23,-.15);
            return ['snack',a>1 && a<1.2 ? 1 : 2];
          }
          if (a<2.4) return ['snack',a<1.92 ? 3 : 4];
          break;
        case 'nap':
          if (a<.3) return ['rest',2];
          if (a<3.3) return ['knead',Math.floor((a-.3)*6.5)%6];
          sleepyAt = action.start+3.3;
          return sleepy(t-sleepyAt);
      }
      action = null;
    }
    if (t>sleepyAt) return sleepy(t-sleepyAt);
    const blink = t%4.8;
    if (blink>4.52) return ['look',blink>4.57 && blink<4.73 ? 5 : 4];
    if (gazeAt && hypot(gazeAt.x,gazeAt.y)>19) {
      const {x,y} = gazeAt;
      if (abs(y)>abs(x)*1.25) return ['look',y<0 ? 1 : 3];
      return ['look',x<0 ? 0 : 2];
    }
    return ['rest',0];
  }
  function sleepy(age) {
    if (age<.45) return ['rest',3];
    if (age<1) return ['snack',5];
    if (age<1.37) return ['rest',3];
    return ['rest',age<2 ? 4 : 5];
  }

  function drawPet() {
    const [key,i] = cat.pose;
    const asleep = key==='rest' && i===5;
    const mat = action?.name==='scratch' || action?.name==='nap';
    purr(expanded && (asleep || key==='knead' || key==='roll' || action?.name==='pet'));
    // Idle poses can stay painted. Only draw a new frame for a change of
    // pose or position, or while the short-lived details are animating.
    const moving = journey || cat.x!==goal.x || cat.y!==goal.y;
    pet.style.pointerEvents = moving && !drag ? 'none' : '';
    const dynamic = moving || asleep || t-sparkAt<.9 || action || tool;
    const signature = [key,i,cat.dir,cat.w,cat.x,cat.y].join('/');
    if (!dynamic && signature===stillFrame) return;
    stillFrame = dynamic ? null : signature;
    pet.style.width = cat.w+'px';
    place(pet,cat.x,cat.y,cat.w);
    c.canvas.style.transform = 'translateY('+round(-cat.lift)+'px)';
    c.clearRect(0,0,960,720);
    c.save();
    c.translate(480,624);
    if (cat.lift<10) art.shadow(c,0,-10,281,38,.24);
    if (mat) {
      if (action.name==='nap') {
        c.save();
        c.scale(1,.4);
        art.toy(c,LAP,0,-209,526);
        c.restore();
      } else art.toy(c,PAD,-106*cat.dir,-57,227);
    }
    if (mat) c.translate(0,-30);
    art.cat(c,cat.pose,0,0,.96,cat.dir);
    if (asleep && !reduced.matches) {
      c.save(); c.scale(1.6,1.6);
      art.dreams(c,cat.dir*79,-191,t,dark());
      c.restore();
    }
    if (action?.name==='snack' && t-action.start<.85) {
      const u = min(1,(t-action.start)/.57);
      art.toy(c,FISH,cat.dir*mix(-320,-107,u),-80-sin(PI*u)*207,108,u*PI*2);
    }
    if (t-sparkAt<.87) {
      c.scale(1.8,1.8);
      for (const s of sparks) art.particle(c,s.kind,s.x*cat.dir/1.8,s.y/1.8,(t-sparkAt)/.87,s.i);
    }
    c.restore();
  }
  function render(dt=0) {
    const show = expanded && (!tool || !!drag && !drag.type);
    for (const [id,item] of Object.entries(items)) {
      const index = Number(id);
      const active = tool?.type===index;
      const hide = !active && (index!==YARN ? !show : !!tool || goal!==home);
      if (item.b.hidden!==hide) item.b.hidden = hide;
      if (hide) continue;
      const {b,ctx,pos} = item;
      if (active) place(b,tool.x,tool.y+21,42);
      else place(b,pos.x,pos.y,42);
      ctx.clearRect(0,0,126,126);
      const yarn = index===YARN;
      const angle = active ? tool.angle : yarn && !reduced.matches ? .055*sin(t*2.5) : 0;
      art.toy(ctx,index,63,active ? 63 : yarn ? 78 : 70,active ? 121 : yarn ? 109 : 96,angle);
    }
    drawThread(dt);
    if (sound.hidden!==(!AudioEngine || !show)) sound.hidden = !AudioEngine || !show;
    drawPet();
  }
  function loop(now) {
    tick = null;
    if (document.hidden) return;
    const elapsed = now-last;
    if (elapsed >= (drag || journey || tool || action || expanded ? 16 : 59)) {
      const dt = min(.083,elapsed*.001);
      last = now;
      t += dt;
      if (expanded && !drag && t>useUntil && !page.querySelector(':focus-visible')) {
        if (tool || goal!==home) goHome();
        else expanded=false;
      }
      followEdge(dt);
      updateToy();
      cat.pose = move(dt) || pose();
      render(dt);
    }
    if (expanded || tool || drag || journey || cat.y-scrollY>-20 && cat.y-scrollY<innerHeight+cat.w+70) {
      tick = requestAnimationFrame(loop);
    }
  }
  function start() {
    if (!tick && ready && !document.hidden) {
      last = performance.now()-57;
      tick = requestAnimationFrame(loop);
    }
  }
  function preload() {
    for (const key of ['look','knead','snack','chase','walk','roll']) art.load(key).catch(()=>{});
  }
  window.addEventListener('scroll',start,{passive:true});
  document.addEventListener('visibilitychange',() => {
    if (document.hidden) {
      cancelAnimationFrame(tick);
      tick = null;
      audio?.suspend();
      if (drag) reset();
    } else {
      audio?.resume();
      start();
    }
  });
  Promise.all([art.load('rest'),art.load('toys')]).then(() => {
    ready = true;
    page.hidden = false;
    measure();
    new ResizeObserver(measure).observe(document.body);
    art.load('look').catch(()=>{});
    art.load('snack').catch(()=>{});
  }).catch(()=>{ page.hidden = true; });
})();
