/* 自由驾驶只记录走过的折线和操作。停船、改向与照明均不消耗战斗回合。 */
(function (root) {
  'use strict';
  const Locker = typeof module === 'object' && module.exports ? require('./locker.js') : root.Locker;
  const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  const bounds = (v,lo,hi) => Math.max(lo,Math.min(hi,v));
  const gate = {x:210,y:505,id:-2,kind:'gate'};
  const labels = {gate:'开门', chest:'开箱', eel:'退鳗', signal:'搜寻', star:'取星', burst:'引爆', lock:'解锁', vent:'喷发', ice:'共鸣'};
  const usable = n => n && !n.gone && Object.hasOwn(labels,n.kind);
  function create(engine) {
    const s=engine.state;
    let locker=null, preferred=-1;
    Object.assign(s,{moving:false,destination:null,scanRadius:96+10*s.mods.hullLevel || 96,seen:[],highlight:-1,pingAt:null,locker:null});
    const reach = 69;
    // 探照灯扫过的整条走廊都会显形。重放路径不依赖用户的帧率。
    function reveal(x,y,r=s.scanRadius){
      const dx=x-s.x, dy=y-s.y, len=dx*dx+dy*dy;
      for(const n of s.nodes){
        if(!usable(n)||s.seen.includes(n.id))continue;
        const k=len?bounds(((n.x-s.x)*dx+(n.y-s.y)*dy)/len,0,1):0;
        if(n.kind==='eel'|| Math.hypot(n.x-s.x-dx*k,n.y-s.y-dy*k)<=r)s.seen.push(n.id);
      }
      s.seen.sort((a,b)=>a-b);
    }
    function target(id){return id===-2 ? (!s.locks?gate:null) : s.nodes[id];}
    function near(p, radius=30){
      const list=s.nodes.filter(usable);
      if(!s.locks)list.push(gate);
      return list.filter(n=>distance(n,p)<=radius).sort((a,b)=>distance(a,p)-distance(b,p))[0];
    }
    function refresh(){
      if(s.phase!=='aim'){s.highlight=-1;return;}
      if(s.chest&&!locker){
        locker=Locker.create(s.seed,s.stage,s.pearls>=4);
        s.locker=locker.state;
      }
      const n=target(preferred);
      const best=usable(n)&&distance(n,s)<=reach?n:near(s,reach);
      s.highlight=best?.id??-1;
    }
    function stop(){
      s.moving=false;
      s.destination=null;
    }
    function steer(p, snap=false){
      const n=snap?near(p):null;
      preferred=n?.id??-1;
      let {x,y}=n||p;
      // 停靠在物件一侧，避免船身盖住新发现。
      if(n){
        const d=distance(s,n);
        const k=d>0?Math.min(1,44/d):1;
        x+=(s.x-x)*k; y+=(s.y-y)*k;
      }
      s.destination={x:bounds(x,54,366), y:bounds(y,165,596)};
      s.moving=distance(s,s.destination)>.01;
      if(!s.moving)stop();
      refresh();
    }
    function sail(x,y){
      if(s.phase!=='aim'|| !Number.isFinite(x)||!Number.isFinite(y)||x<54||x>366||y<165||y>596)return false;
      if(distance(s,{x,y})<1e-6)return false;
      reveal(x,y);
      s.angle=Math.atan2(y-s.y,x-s.x);
      return engine.sweep(x,y);
    }
    function advance(dt){
      if(!s.destination||s.phase!=='aim'||!s.moving||dt<=0)return null;
      const end=s.destination;
      const d=distance(s,end);
      const k=Math.min(1,(s.perk==='wake'?345:252)*dt/d);
      const x=k===1?end.x:s.x+(end.x-s.x)*k, y=k===1?end.y:s.y+(end.y-s.y)*k;
      if(k===1)stop();
      if(!sail(x,y))return null;
      refresh();
      return ['sail',x,y];
    }
    function unpacking(){return !!locker&&locker.state.phase!=='done';}
    function act(mode,x=0,y=0){
      if(unpacking()){
        if(mode!=='dig'&&mode!=='pack')return false;
        if(!locker.act(mode==='pack'?'pack':x))return false;
        if(mode==='pack')s.pickups.push('locker');
        return true;
      }
      if(s.phase!=='aim')return false;
      if(mode==='sail')return sail(x,y);
      if(mode==='ping'){
        s.pingAt=s.t;
        reveal(s.x,s.y,s.scanRadius+90);
        return true;
      }
      if(mode==='open'&&(s.locks||distance(s,gate)>reach))return false;
      if(mode==='search'||mode==='claw'){
        const n=near({x,y},1);
        if(!n||n===gate||(mode==='search'&&distance(n,s)>reach))return false;
      } else if(!['pulse','tide','friend','open'].includes(mode))return false;
      return engine.act(mode,x,y);
    }
    reveal(s.x,s.y);
    refresh();
    return {refresh,act,advance,stop,steer,near,target,unpacking};
  }
  // 只合并同向同线的采样点，转弯处保留，避免刷新后横穿捷径捡到别的物品。
  function record(moves,m){
    const b=moves.at(-1),a=moves.at(-2);
    if(m[0]==='sail'&&a?.[0]==='sail'&&b?.[0]==='sail'){
      const dx=b[1]-a[1],dy=b[2]-a[2],u=m[1]-b[1],v=m[2]-b[2];
      if(dx*u+dy*v>=0 && Math.abs(dx*v-dy*u)<1e-8){moves[moves.length-1]=m;return;}
    }
    if(m[0]==='ping'&&b?.[0]==='ping')return;
    moves.push(m);
  }
  root.Helm={create,record,labels,gate};
  if(typeof module==='object'&&module.exports)module.exports=root.Helm;
})(globalThis);
