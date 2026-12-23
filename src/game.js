/* 浏览器控制器。所有视图共享一个引擎，弹窗期间冻结模拟。 */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const {levels,create}=SalvageEngine;
  const view=DiveView.create($('sea')), dialog=$('modal'), body=$('dialogBody');
  const save=DiveSave.load();
  const pad=n=>String(n).padStart(2,'0');
  const end=levels.length-1;
  const unlocked=i=>i===0||!!save.best[i-1];
  const medal=n=>'★'.repeat(Math.max(1,4-n))+'☆'.repeat(Math.min(2,n-1));
  let engine, state, panel='', lastTime=0, saved=true, lastButton=null, returnTo='';
  let lastStatus='';
  SeaAudio.setEnabled(save.sound);
  function persist(){saved=DiveSave.write(save);}
  // 自动化只能读取快照，不提供跳关或写状态的接口。
  window.diveState=()=>({...state,miss:state.miss&&{...state.miss},panel});
  function soundIcon(){
    $('sound').querySelector('use').setAttribute('href',save.sound?'#sound-on':'#sound-off');
    let label=save.sound?'关闭音效':'开启音效';
    $('sound').title=label;$('sound').setAttribute('aria-label', label);
  }
  function drawItem(canvas,index){
    const ctx=canvas.getContext('2d');
    ctx.clearRect(0,0,canvas.width,canvas.height);
    Sprites.loot(ctx,index,canvas.width/2,canvas.height/2,.3,1.97);
  }
  function update(){
    const s=state,ready=s.phase==='aim', scan=s.scan>0;
    const hint=s.miss?s.miss.reason:s.carrying?'已夹住，正在收缆':s.phase==='down'?'吊爪下潜中':scan?'跟着声呐轨迹，瞄准后放钩':s.index===3&&s.magnet?'磁力已开启，瞄准日志上方':s.level.hint;
    const key=[hint,s.attempts,s.phase,Math.ceil(s.cooldown),s.magnet,scan].join('/');
    if(lastStatus===key)return;
    lastStatus=key;
    $('shots').textContent=pad(s.attempts);
    $('hint').textContent=hint;$('hint').classList.toggle('warn',!!s.miss);
    $('drop').disabled=!ready;$('drop').querySelector('span').textContent=ready?'放钩':s.phase==='down'?'下潜':'收钩';
    $('sonar').disabled=!ready||s.cooldown>0;
    $('sonar').classList.toggle('on',scan);
    $('sonar').querySelector('span').textContent=scan?'扫描':s.cooldown>0?Math.ceil(s.cooldown)+' 秒':'声呐';
    $('magnet').disabled=!ready;$('magnet').classList.toggle('on',s.magnet);
    $('magnet').setAttribute('aria-pressed',String(s.magnet));
    $('magnet').querySelector('span').textContent=s.magnet?'已通电':'磁力';
  }
  function start(i){
    if(!levels[i]||!unlocked(i))return;
    panel='';if(dialog.open)dialog.close();
    engine=create(i);state=engine.state;save.index=i;persist();
    lastStatus='';lastTime=0;
    $('stage').textContent=pad(i+1);$('place').textContent=state.level.name;
    $('nodes').innerHTML=levels.map((_,j)=>'<i class="'+(i===j?'here':save.best[j]?'passed':'')+'"></i>').join('');
    $('objective').textContent=state.level.item;$('meters').textContent=state.level.depth+' m';
    drawItem($('item'),i);
    $('sonar').hidden=i<2;$('magnet').hidden=i<3;
    view.draw(engine);update();
  }
  function open(name,html,canClose=true){
    panel=name;
    if(!dialog.open)lastButton=document.activeElement;
    $('closeBtn').hidden=!canClose;
    body.innerHTML=html;
    for(const art of body.querySelectorAll('canvas[data-item]'))drawItem(art,+art.dataset.item);
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
    (body.querySelector('[autofocus]')||$('closeBtn')).focus({preventScroll:true});
  }
  function dismiss(){
    if(!panel||panel==='won')return;
    if(panel==='record'){journal();return}
    if(panel==='journal'&&returnTo==='won'){reward();return}
    if(panel==='route'&&returnTo==='pause'){pause();return}
    dialog.close();panel='';lastTime=0;
    if(lastButton?.isConnected)lastButton.focus({preventScroll:true});
  }
  function launch(){
    if(panel)return;
    SeaAudio.unlock();
    if(engine.drop()){SeaAudio.play('drop');update()}
  }
  function pause(){
    if(panel&&panel!=='route')return;
    open('pause','<p class="kicker">潜星 07</p><h2 id="heading">下潜暂停</h2>'+
      '<p class="story">'+state.level.hint+'。吊爪会自动收回，空钩后可以再试。</p>'+
      '<button id="resume" autofocus class="full gold">继续打捞</button>'+
      '<div class="pair"><button id="restart" class="ghost">重试本关</button><button id="map" class="ghost">查看航线</button></div>'+
      '<p class="tip">'+(saved?'当前关卡与最佳成绩已保存在本机。':'本次无法持久存档，请在同一页面继续。')+'</p>');
  }
  function route(){
    returnTo=panel;
    open('route','<p class="kicker">第一章 · 明天的求救信号</p><h2 id="heading">下潜航线</h2>'+
      levels.map((l,i)=>'<button data-level="'+i+'" class="row '+(i===state.index?'active':'')+'" '+(unlocked(i)?'':'disabled')+'><b>'+pad(i+1)+'</b>'+l.name+
        '<small>'+(save.best[i]?save.best[i]+' 钩 · '+medal(save.best[i]):i===state.index?'当前海域':unlocked(i)?l.depth+' m':'未解锁')+'</small></button>').join('')+
      '<p class="tip">完成上一关可解锁下一片海域。<br>切换航线会重新开始所选关卡。</p>');
  }
  const art=(i,large=false)=>'<canvas class="'+(large?'bigItem':'')+'" width="128" height="100" data-item="'+i+'"></canvas>';
  function journal(){
    if(panel!=='record')returnTo=panel;
    const n=save.best.filter(Boolean).length;
    open('journal','<p class="kicker">已打捞 '+n+' / '+levels.length+'</p><h2 id="heading">打捞图鉴</h2>'+
      levels.map((l,i)=>'<button class="row" data-record="'+i+'" '+(save.best[i]?'':'disabled')+'>'+
        (save.best[i]?art(i):'<b>？</b>')+(save.best[i]?l.item:'未发现')+'<small>'+l.name+'</small></button>').join('')+
      '<p class="tip">'+(n?'选择藏品，重读航行记录。':'打捞第一件藏品，解开潜星 07 的秘密。')+'</p>');
  }
  function record(i){
    const l=levels[i];
    open('record','<p class="kicker">'+l.name+' · '+l.depth+' m</p>'+art(i,true)+
      '<h2 id="heading">'+l.item+'</h2><p class="story">'+l.story+'</p><div class="fact">最佳 '+save.best[i]+' 钩 <span class="medal">'+medal(save.best[i])+'</span></div>'+
      '<button class="full gold" id="backBook" autofocus>返回图鉴</button>');
  }
  function reward(){
    const {index:i,level:l,attempts:n}=state;
    const done=i===end;
    const extra=['下一潜 · 学会预判横流','已解锁声呐，可预览下钩轨迹','已解锁磁力钩，可隔栅打捞','最后一潜 · 穿过双向暗流','五件藏品已集齐，可从航线挑战一钩通关。'][i];
    open('won','<div class="kicker">'+(done?'第一章完成 · 潜星 07 已返航':'第 '+pad(i+1)+' 潜 · 打捞成功')+'</div>'+art(i,true)+
      '<h2 id="heading">'+l.item+'</h2><p class="story">'+l.story+'</p>'+
      '<div class="fact">本关 '+n+' 钩 <span class="medal">'+medal(n)+'</span>最佳 '+save.best[i]+' 钩</div>'+
      '<h3>'+extra+'</h3>'+
      '<p class="tip">'+(saved?'':'仅本页保留进度，浏览器未能保存。')+'</p>'+
      '<button class="gold full" autofocus id="'+(done?'finish':'next')+'">'+(done?'查看全章战绩':'下一潜 · '+levels[i+1].name)+'</button>'+
      '<div class="pair"><button class="ghost" id="restart">重试本关</button><button class="ghost" id="openBook">打捞图鉴</button></div>',false);
  }
  function finish(){
    const total=save.best.reduce((a,b)=>a+b,0);
    open('won','<p class="kicker">明天的求救信号</p><h2 id="heading">航行圆满结束</h2>'+
      '<h3>五关最佳合计 '+total+' 钩</h3>'+levels.map((l,i)=>'<button data-level="'+i+'" class="row">'+art(i)+l.name+'<small>'+save.best[i]+' 钩 · '+medal(save.best[i])+'</small></button>').join('')+
      '<p class="tip">'+(total===5?'每关一钩，完美航程！':'选择任意一关，挑战一钩打捞。')+'</p>'+
      '<button autofocus class="gold full" data-level="0">再玩一轮</button>',false);
  }
  function won(){
    const i=state.index;
    save.best[i]=Math.min(save.best[i]||Infinity,state.attempts);
    save.index=Math.min(i+1,end);persist();
    SeaAudio.play(i===end?'finish':'win');reward();
  }
  function tool(magnet){
    if(panel)return;
    if(magnet?engine.toggleMagnet():engine.sonar()){
      SeaAudio.unlock();SeaAudio.play(magnet?'magnet':'sonar');update();
    }
  }
  $('drop').onclick=launch;$('sea').onclick=launch;
  $('route').onclick=route;$('journal').onclick=journal;$('pauseBtn').onclick=pause;
  $('closeBtn').onclick=dismiss;
  $('sonar').onclick=()=>tool(false);$('magnet').onclick=()=>tool(true);
  $('sound').onclick=()=>{
    save.sound=!save.sound;persist();SeaAudio.setEnabled(save.sound);soundIcon();
    if(save.sound){SeaAudio.unlock();SeaAudio.play('ui')}
  };
  const actions={resume:dismiss,backBook:journal,map:route,restart:()=>start(state.index),next:()=>start(state.index+1),openBook:journal,finish};
  body.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return;
    SeaAudio.unlock();SeaAudio.play('ui');
    if(b.dataset.level!==undefined)start(+b.dataset.level);
    else if(b.dataset.record!==undefined)record(+b.dataset.record);
    else actions[b.id]?.();
  });
  dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
  dialog.addEventListener('click',e=>{if(e.target===dialog)dismiss()});
  window.addEventListener('keydown',e=>{
    if(panel||e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.code==='Space'){e.preventDefault();launch()}
    if(e.key==='Escape'||e.code==='KeyP')pause();
    if(e.code==='KeyS')tool(false);
    if(e.code==='KeyM')tool(true);
  });
  function loop(now){
    if(!panel&&!document.hidden){
      const before=state.phase;
      engine.step(lastTime?Math.min(.1,(now-lastTime)/1000):0);
      if(before==='down'&&state.phase==='up')SeaAudio.play(state.carrying?'catch':'miss');
      view.draw(engine);update();
      if(state.phase==='won')won();
    }
    lastTime=now;requestAnimationFrame(loop);
  }
  window.addEventListener('resize',()=>{view.resize();view.draw(engine)});
  document.addEventListener('visibilitychange',()=>{
    lastTime=0;
    if(document.hidden&&!panel&&state.attempts)pause();
  });
  soundIcon();start(save.index);requestAnimationFrame(loop);
})();
