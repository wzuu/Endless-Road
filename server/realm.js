// Server edition: transmit intent only. No combat state or score is accepted upstream.
window.Realm = (() => {
  let socket, retry, failures=0, waiting=false, applying=false, scene, prior, lastMove='', originTime;
  const realm = {connect, action, send, changed, frame, controls, press, settings, profile:null};
  const prefs=['sfxVol','musicVol','music','sfx','shake','muted','bindings'];
  function settings(){
    try {
      localStorage.setItem('road-prefs',JSON.stringify(Object.fromEntries(prefs.map(k=>[k,meta[k]]))));
    } catch {}
  }
  function send(...msg) {
    if(socket?.readyState!==1) return false;
    socket.send(JSON.stringify(msg));
    return true;
  }
  function controls(){
    if (applying || mode!=='run') return;
    const move=[Math.round(input.x*100)/100,Math.round(input.depth*100)/100,input.attack];
    if(lastMove!==move.join()) {send('move',...move);lastMove=move.join();}
  }
  function press(key){
    const i=slotKeys.indexOf(key);
    send('press',i<0?key:i%4);
  }
  function changed(next){
    if(applying) return;
    if(next==='pause'){ waiting=true;send('pause'); }
    if(next==='run' && mode==='pause')send('resume');
    if(next==='title' && mode!=='title')send('home');
  }
  function action(cmd){
    if(!socket || socket.readyState!==1) return true;
    if(cmd==='wear') {send(cmd,fitting,preview);return true;}
    if(cmd.startsWith('equip-')) {send(cmd,selectedSlot);return true;}
    if(/^(stat-|train-|study-|order-|autoBuy-|plan[012]$|auto$|reroll$|contract$|tonic$|rest$|edge$|gift$|pick[012]$)/.test(cmd)){
      if(cmd==='auto') resetInput();
      send(cmd);
      return true;
    }
    return false;
  }
  function frame(){
    if(!scene || !prior || !G) return;
    const t=Math.min(1,(performance.now()-originTime)/50);
    const mix=(a,b)=>a+(b-a)*t;
    G.cam=mix(prior.cam,scene.cam);
    G.age=mix(prior.age,scene.age);
    for(const k of ['x','y','depth']) G.p[k]=mix(prior.p[k],scene.p[k]);
    for(const [i,e] of G.enemies.entries()) {
      const old=prior.enemies.find(a=>a.id===e.id);
      if(!old)continue;
      e.x=mix(old.x,scene.enemies[i].x);e.y=mix(old.y,scene.enemies[i].y);
    }
    if(t===1)prior=null;
  }
  function receive(packet){
    if(waiting && packet.mode==='run' && !packet.event) return;
    waiting=false;
    const was=mode, next=packet.mode, cmd=packet.event || '';
    const picked=was==='level' && next==='run' && /^pick[012]$/.test(cmd) && G.cards?.[+cmd.at(-1)];
    if(packet.meta){
      Object.assign(meta,packet.meta);
      checkpoint=packet.checkpoint;
      slots=packet.slots;
      dress();
    } else meta.bank=packet.bank;
    realm.profile.joined=packet.joined;
    realm.rated=packet.rated;
    prior=null;
    if(packet.game) {
      const game=packet.game;
      game.cam+=(480-W)*(game.arena ? .5 : .285);
      if(was==='run' && next==='run' && G && G.stage===game.stage && !game.cut) {
        prior={cam:G.cam,age:G.age,p:G.p,enemies:G.enemies};
        originTime=performance.now();
      }
      scene={cam:game.cam,age:game.age,p:{...game.p},enemies:game.enemies.map(({x,y})=>({x,y}))};
      G=game;
      effects=packet.effects;
      shake=packet.shake;
      flash=packet.flash;
    }
    applying=true;
    try {
      if(picked) acknowledge(picked,cmd);
      else if(next!==was || packet.initial || cmd==='read' || cmd.startsWith('fate-')) {
        lastMove='';
        changeMode(next);
        if(next==='run') fade();
      } else if(cmd==='write')show('slots');
      else if(cmd && page && !['board','bindings','settings'].includes(page)) {
        if(cmd.startsWith('equip-') || cmd.startsWith('study-')) {
          const empty=G.deck.indexOf(null);
          if(empty>=0)selectedSlot=empty;
        }
        show(page);
      }
    } finally {applying=false;}
    if(packet.info) toast(packet.info);
    for(const sound of packet.sounds)Sound.fx(sound);
    if(G && next==='run') {
      Sound.scene(G.arena?'boss':'road');
      controls();
      if(document.hidden)pause();
    }
  }
  async function connect(){
    clearTimeout(retry);
    ready=false;
    toast('正在连接云端旅程…');
    try {
      const session=async()=>{
        const response=await fetch('/session',{method:'POST',signal:AbortSignal.timeout(8000)});
        if(!response.ok)throw Error('session');
        return response.json();
      };
      realm.profile=navigator.locks?await navigator.locks.request('wjzl-session',session):await session();
      const ws=socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/play');
      let first=true;
      ws.onmessage=e=>{
        const packet=JSON.parse(e.data);
        if(first){
          first=false;
          packet.initial=true;
          failures=0;
          ready=true;
          $('#toast').hidden=true;
          Board.init();
        }
        receive(packet);
      };
      ws.onclose=e=>{
        ready=false;
        if(e.code===4001) return toast('旅程已在其他窗口打开，请刷新重连');
        reconnect(e.code===1011);
      };
    } catch {reconnect();}
  }
  function reconnect(saveError=false){
    ready=false;
    toast(saveError ? '云端异常，最近进度可能未保存，正在重连…' : '连接中断，正在重连…');
    retry=setTimeout(connect,Math.min(15000,1000*2**failures++));
  }
  return realm;
})();
