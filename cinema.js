// High-resolution renderer for the standalone edition. All coordinates remain in game units.
window.Cinema = (() => {
  let active=false, loading=null, request=0, busy=false;
  const styles=['像素','写实'];
  function init() {
    $('.toolbox').insertAdjacentHTML('afterbegin','<button id="artSwitch" class="tool" data-cmd="art-toggle"></button>');
    sync();
    if(meta.artStyle==='real') choose('real');
  }
  function options() {
    return lineRow('游戏画风','<div class="artModes">'+['pixel','real'].map((value,i)=>
      btn('art-'+value,styles[i],'sub','aria-pressed="'+(active===!!i)+'"')).join('')+'</div>');
  }
  function sync() {
    const control=$('#artSwitch');
    control.innerHTML=icon('eye')+(busy?'加载中':styles[+active]);
    control.setAttribute('aria-label',busy?'取消加载写实画风':'切换到'+styles[+!active]+'画风');
    for (const button of document.querySelectorAll('.artModes button')) {
      const real=button.dataset.cmd==='art-real';
      button.setAttribute('aria-pressed',String(real===active));
      button.textContent=busy && real?'加载中':styles[+real];
    }
  }
  async function choose(value) {
    const real=value==='toggle'?!(active||busy):value==='real';
    const ticket=++request;
    busy=real&&!active;
    sync();
    if(busy) {
      // Share pending decodes across rapid taps, including retries after cancellation.
      loading ||= Promise.allSettled(skies.map(name=>loadArt('real-'+name)));
      const results=await loading;
      if(ticket!==request) return;
      busy=false;
      if(results.some(result=>result.status==='rejected')) {
        loading=null;
        sync();
        toast('写实场景加载失败，已保留像素画风');
        return;
      }
    }
    active=real;
    meta.artStyle=real?'real':'pixel';
    stage.classList.toggle('cinematic',active);
    sync();
    resize();
    dress();
    save();
  }

  const ink='#100f19', gold='#eac27d', ivory='#fff4d8';
  const atmospheres=[
    ['#ffcc7c','#da5321','#553733','#1d1b25'],
    ['#b8e4ff','#74ceff','#344760','#101d31'],
    ['#ffad62','#ff4b1f','#532d2c','#1d121e']
  ];
  function gradient(ctx,x,y,u,v,...colors) {
    const g=ctx.createLinearGradient(x,y,u,v);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  }
  function path(ctx,color,...xy) {
    ctx.beginPath();
    for(let i=0;i<xy.length;i+=2)ctx.lineTo(xy[i],xy[i+1]);
    ctx.closePath();ctx.fillStyle=color;ctx.fill();
  }
  function stroke(ctx,color,width,...xy) {
    ctx.beginPath();
    for(let i=0;i<xy.length;i+=2)ctx.lineTo(xy[i],xy[i+1]);
    ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
  }
  function ball(ctx,x,y,rx,ry,col,rotation=0) {
    ctx.beginPath();ctx.ellipse(x,y,rx,ry,rotation,0,PI*2);
    ctx.fillStyle=col;ctx.fill();
  }
  function landscape(cam,b,t,home) {
    const img=images['real-'+skies[b]];
    const width=max(W*(home?1:1.08),B*img.width/img.height);
    const height=width*img.height/img.width;
    const shift=round((width-W)*(home ? .46 : .5+.46*sin(cam/960)));
    const offset=-max(0,height-B)*.18;
    const key='film:'+b+':'+shift+':'+home;
    sunX=width*[.277,.835,.52][b]-shift;
    if(skyKey!==key) {
      bg.imageSmoothingQuality='high';
      bg.drawImage(img,-shift,offset,width,height);
      bg.fillStyle=gradient(bg,0,B-55,0,B, '#04051100','#15112228','#09081799');
      bg.fillRect(0,B-55,W,55);
      skyKey=key;
    }
    const [rim,fire]=atmospheres[b];
    light(sunX,offset+height*[.30,.106,.42][b],70,rim,.14+.03*sin(t*1.6));
    // Foreground bronze lamps scroll more slowly than the floor.
    for(let i=floor(cam*.8/270)-1;i*270<cam*.8+W;i++) {
      const x=i*270-cam*.8+36, y=B-18;
      if(home && i!==0) continue;
      c.save();c.translate(x,y);
      const brass=gradient(c,-6,0,6,0,ink,'#70513c','#3c2922','#1b1319',rim);
      path(c,brass,-7,0,-5,-3,-3,-4,-1.7,-19,2,-19,3,-4,6,-3,8,0);
      ball(c,0,-17,5,2,brass);
      c.fillStyle=gradient(c,-4,0,4,0,fire,ivory,'#ffb03d');
      c.fillRect(-4,-26,8,8);
      for(const u of [-4,0,4])stroke(c,ink,.8,u,-26,u,-18);
      path(c,brass,-9,-26,-4,-28,0,-33,4,-28,9,-26,6,-25,-6,-25);
      stroke(c,rim,.45,-8,-26,-4,-28,0,-33,4,-28,8,-26);
      ball(c,0,-33,1.3,1.7,brass);
      light(0,-22,27,'#ff932d',.54+.08*sin(t*6+i));c.restore();
      lamps.push(x);
    }
  }
  // Bake seeded chipped flagstones once per biome. No game RNG is consumed.
  const decks=[];
  function bake(b) {
    const tile=document.createElement('canvas'), ctx=tile.getContext('2d');
    tile.width=1536;tile.height=384;ctx.scale(3,3);
    const [rim,fire,medium,deep]=atmospheres[b];
    let seed=127;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    ctx.fillStyle='#0d0e18';ctx.fillRect(0,0,512,128);
    let y=0;
    for(const [row,h] of [3,5,7,9,12,16,5,24,30,30].entries()){
      const width=row>6?64:512/max(4,16-2*row);
      const n=round(512/width);
      for(let j=0;j<=n;j++){
        const w=512/n, x=(j-(row%2)*.5)*w;
        const lit=row<7;
        ctx.fillStyle=gradient(ctx,x,y,x,y+h,lit?medium:deep,lit?deep:'#080815');
        ctx.fillRect(x+.4,y+.4,w-.7,h-.6);
        ctx.fillStyle='rgba(190,205,225,'+rand()*.16+')';ctx.fillRect(x+.5,y+.5,w-1,h-1);
        stroke(ctx,rim+'94',.42,x+.6,y+h*.68,x+.6,y+.4,x+w*.95,y+.4);
        for(let k=0;k<4;k++){
          const u=x+w*rand(),v=y+h*rand();
          stroke(ctx,'#12111c77',.35,u,v,u+2,v-.6,u+4,v-2,u+7,v-2.5);
        }
      }
      y+=h;
    }
    for(let i=0;i<31000;i++){
      const x=rand()*512,y=rand()*112;
      ctx.fillStyle=i%3?'#00000040':'#ffe6c52e';
      ctx.fillRect(x,y,rand()*(y<55?3:1.1),rand()*.9);
    }
    for(let i=0;i<210;i++){
      const x=512*rand(),y=rand()<.65?rand()*8:rand()*46+4;
      ball(ctx,x,y,.3+rand()*1.7,.28+rand()*.5,i%3?fire+'8a':rim+'b0',rand()-.5);
    }
    ctx.fillStyle=gradient(ctx,0,32,0,96,'#07061100','#07061163','#070611');
    ctx.fillRect(0,32,512,96);
    return tile;
  }
  function road(y,cam,b) {
    const tile=decks[b] ||= bake(b);
    const top=y-19;
    c.fillStyle='#070611';c.fillRect(0,top,W,H-top);
    for(let x=-mod(cam,512);x<W;x+=512)c.drawImage(tile,x,top,512,128);
    const rim=atmospheres[b][0];
    light(sunX,y,87,rim,.27,29);
    for(const x of lamps)light(x,y-9,24,'#fb812e',.33,10);
    stroke(c,rim+'bb',.65,0,top,W,top);
    stroke(c,rim+'80',.55,0,top+52,W,top+52);
    // Warm reflected streaks break across the joints in the wet stone.
    c.save();
    c.globalCompositeOperation='lighter';
    for(let i=0;i<55;i++){
      const v=mod(i*17.24,49), spread=12+v*.78;
      const x=sunX+spread*sin(i*31.8+floor(cam/8)*.04);
      stroke(c,rim+'30',.25+i%4*.15,x-i%7,top+v,x+2+i%8,top+v);
    }
    c.restore();
  }
  function weather(b,t,cam) {
    const col=['#f05619','#dff9ff','#ff7321'][b];
    for(let i=0;i<46;i++){
      const a=i*12+t*1.8;
      const x=mod(i*113.7+sin(a)*6-t*(7+i%12)-cam*(.36+i%5*.2),W+24)-12;
      const y=mod(i*41.7+cos(a)*3+t*(b===2?-20:11),B+15);
      if(b!==1 && i%4===0)light(x,y,5,col,.42);
      ball(c,x,y,(b===0?1.7:.6)*(.9+.5*sin(a)),.3+i%3*.15,col+'cf',a);
    }
  }
  function coin(t,seed) {
    const w=1.6+3.1*abs(sin(t*3.4+seed*.34));
    light(0,0,13,'#ffb500',.38);
    ball(c,0,0,w+.45,5.6,'#602909');
    ball(c,0,-.4,w,5.3,gradient(c,-w,-4,w,3,'#da711a','#fffcb4','#ce6712','#ffd955'));
    ball(c,0,0,w*.68,3.8,'#9b4802');ball(c,0,0,w*.54,3.3,'#ffa907');
    path(c,'#fff093',0,-2,w*.36,0,0,2,-w*.36,0);
  }

  const costumes=[
    ['#21455a','#b61925','#fff1d2'],['#957cb0','#b63158','#fff7fa'],['#ae5e22','#792116','#ffd280'],
    ['#24213e','#7960b3','#665895'],['#13435a','#0d9b93','#78d7ba'],['#371e38','#9a1247','#ece9ff'],
    ['#cb822a','#ba1726','#de261c'],['#d2d2e3','#e6eaff','#fcfbec'],['#a91c1e','#d93821','#ffe7c0'],
    ['#161e32','#323758','#242437'],['#92c4e5','#f2effc','#fff2dd'],['#881531','#e61f27','#e24717']
  ];
  const blades=['#b5e3ff','#83efff','#ff875b','#c584ed','#83bfff','#abbed4','#ffe182','#bcabff','#90ff69','#54caff','#ffd2f7','#ff2454'];
  function steel(ctx,x,w,col) {
    return gradient(ctx,x-w,0,x+w,0,ink,col,'#fff3c9',col,ink);
  }
  function limb(ctx,x,y,u,v,r,s,col) {
    const length=hypot(u-x,v-y);
    ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(v-y,u-x));
    const shade=gradient(ctx,0,-r,0,r,ink,col,col,'#100e19');
    path(ctx,shade,-.3,-r,length,-s,length,s,-.3,r);
    ball(ctx,length,0,s*.77,s,shade);
    stroke(ctx,'#ffecbe88',.34,0,-r+.22,length,-s+.12);
    ctx.restore();
  }
  function cloth(ctx,x,y,u,v,w,col,wave) {
    const k=(x+u)/2;
    ctx.beginPath();ctx.moveTo(x,y-w*.5);
    ctx.bezierCurveTo(k,y+wave-w,k,v-wave,u,v);
    ctx.bezierCurveTo(k,v-wave+w,k,y+wave+w,x,y+w*.5);
    ctx.fillStyle=gradient(ctx,u,v,x,y,ink,col,col,'#210f1d');ctx.fill();
    ctx.beginPath();ctx.moveTo(x,y-w*.5);ctx.bezierCurveTo(k,y+wave-w,k,v-wave,u,v);
    ctx.lineWidth=.42;ctx.strokeStyle='#ffddb688';ctx.stroke();
  }
  function blade(ctx,id,time) {
    const col=blades[id], w=[1.1,1.3,1.9,1.5,2.4,1.3,2,1.25,1.2,1.65,1.3,1.8][id];
    const end=29+id%4, guard=id===6||id===9?6:3.6;
    stroke(ctx,ink,2.3,-7,0,6,0);
    for(let i=-6;i<4;i+=1.3)stroke(ctx,gold,.4,i,-1,i+.5,1);
    const bladeMetal=gradient(ctx,0,-w,0,w,'#ffffff','#8693ac',col,ivory,'#293249');
    path(ctx,bladeMetal,3,-w, end-5,-w*.7,end,-1, end-3,.35,5,w);
    stroke(ctx,col,.55,5,w,end-3,.35,end,-1);
    if(id===3)path(ctx,bladeMetal,end,-1,end-6,-10,end-3,0);
    if(id===4 || id===9 || id===11)for(const d of [-1,1])
      path(ctx,col,6,0,7,3*d,16,2*d,10,0);
    for(const d of [-1,1]) {
      path(ctx,steel(ctx,4,3,gold),2,0,3,d*guard,5+d,d*(guard+1),4,d*3,8,0);
      if(id===6)stroke(ctx,gold,.8,4,4*d,9,6*d,11,4*d,8,3*d,6,0);
    }
    ball(ctx,4,0,1.5,1.5,col);
    if(id!==0){
      ctx.save();ctx.globalAlpha*=.2;
      for(let j=0;j<3;j++)stroke(ctx,col,3+j*1.6,6,0,end-1,-.4);
      ctx.restore();
      const f=mod(time*14,32);
      if(f>6)ball(ctx,f,-.5,.7,1.6,ivory);
    }
  }
  function head(ctx,id,crown) {
    const [coat,trim,hair]=costumes[id];
    const animal=id<5||id===7;
    ctx.save();ctx.scale(.87,.91);
    const face=animal?hair:id===11?coat:'#e5af85';
    ball(ctx,-.7,-.5,5.1,6,steel(ctx,0,6,hair));
    path(ctx,gradient(ctx,-3,-5,5,4,ink,face,ivory),-2,-5,4,-3,5,0,animal?7:5.7,1,4,4,2,5,-2,3);
    if(animal || id===11){
      for(const side of [-1,1]){
        const a=side*4,tip=id===1?-15:-10;
        path(ctx,steel(ctx,a,3,hair),a-2,-3,a+side*2,tip,a+2,-3);
        stroke(ctx,trim,1,a,-4,a+side*1.5,tip+2);
      }
      stroke(ctx,trim,1.15,-3,-3,1,.6,-1,2.7);
      if(id===11)stroke(ctx,gold,1.4,-5,-3,2,1,5,-3);
    } else {
      ball(ctx,-.7,-3,5.3,3.6,steel(ctx,0,6,hair));
      for(let i=0;i<6;i++)path(ctx,hair,i-4,-5,i-2,-4,i-4+(i%3),2-i*.6);
      if(id!==9)ball(ctx,-3,-6,2.8,2.7,steel(ctx,-3,4,hair));
      if(id===6 || id===10) {
        stroke(ctx,gold,.7,-4,-4,2,-2.5,4,-4);
        ball(ctx,2,-2.4,.75,1,id===6?'#fe1b35':'#2bddff');
        path(ctx,trim,-4,-2,-7,-10,-1,-5);
        stroke(ctx,gold,.6,-5,-5,-7,-9);
        stroke(ctx,ivory,.45,-2,1,-2,5);
      }
      if(id===5)path(ctx,ink,-1,1,6,1,4,4.5,2,5,-2,3);
      if(id===9)path(ctx,hair,-5,-1,-7,-5,-4,-4,-4,-7,0,-6,2,-8,3,-6,6,-6,4,-4,5,-1,3,-3,-1,2);
      for(let j=0;j<4;j++)stroke(ctx,'#fff5ce77',.23,-4+j,-4,-2+j,-5,1+j,-4);

    }
    stroke(ctx,ink,1,-.3,-.4,2.4,.4,3.3,0);ball(ctx,2,.2,.6,.48,id===11?'#51ffff':'#feb934');
    stroke(ctx,animal?trim:'#94493b',.5,3,2.8,4.4,2.6);
    if(animal)ball(ctx,6.3,1,.95,.68,ink);
    if(id===0||id===7){
      stroke(ctx,trim,.6,-1,1,-2,3,-3,3.8);
      stroke(ctx,ink,.5,3.5,3,5,2);
      if(id===0)path(ctx,'#bd1521',-.5,-5,1,-2,1.8,-5,.9,-6);
    }
    if(id===11 || id===4) {
      path(ctx,steel(ctx,0,6,coat),-5,0,-8,-10,0,-4,6,-9,4,-1,2,-3);
      stroke(ctx,gold,1,-6,-5,2,-1,5,-4);
      ball(ctx,0,-4,1,1.3,'#62faff');
    }
    if(crown){
      const col=['', '#5bedbe',gold,'#be89f6','#8acfff'][crown];
      path(ctx,steel(ctx,0,6,col),-5,-5,-6,-10,-2,-7,0,-10-crown,2,-7,5,-10,5,-5);
      ball(ctx,1,-6,1.1,1.5,col);
    }
    ctx.restore();
  }
  function thumbnail(canvas,id,isSword) {
    canvas.width=canvas.height=96;
    const ctx=canvas.getContext('2d');
    ctx.scale(3,3);
    if(isSword){
      ctx.translate(6,26);ctx.rotate(-.78);ctx.scale(.96,.96);
      blade(ctx,id,0);
    } else {
      ctx.fillStyle=gradient(ctx,0,0,32,32,ink,costumes[id][0],ink);
      ctx.fillRect(0,0,32,32);
      ctx.translate(15,19);ctx.scale(1.95,1.95);
      head(ctx,id,0);
      cloth(ctx,0,4,-9,9,4,costumes[id][1],1);
    }
  }
  function hero(ctx,look,x,h,pace,front,back,hx,hy,angle,t,pose) {
    const [wing,id,crown,weapon,aura]=look;
    const [coat,trim,hair]=costumes[id];
    const run=pose==='run'||pose==='dash', flow=run?13:0;
    const lean=x*1.2, neck=h-8, hip=h+4, k=sin(t*5);
    const armour=id===5||id===6||id===11;
    const trimMetal=id===5||id===11?'#4ef5ee':id===9?'#b0d7ff':gold;
    ctx.lineCap='round';ctx.lineJoin='round';
    if(wing || id===11) {
      const col=[trim,'#69ecd3','#fb6127','#b36dfa','#83afff'][wing];
      for(let j=0;j<9;j++){
        const end=neck-16+j*4+sin(t*3)*3;
        cloth(ctx,lean-1,neck+4,lean-32+j*1.9,end,3,col,-6);
        stroke(ctx,col,.55,lean-4,neck+2,lean-21+j,end-2,lean-32+j*1.9,end);
      }
    }
    if(aura)for(let i=0;i<10;i++)ball(ctx,16*cos(i*3+t),-mod(i*11+t*16,46),.6,.95,
      [null,'#acff93','#ff9040','#d494ff','#a0efff'][aura]);
    if(id===7)cloth(ctx,-2,hip,-16-flow,-18+k*3,7,hair,8);
    else for(let j=0;j<3;j++)cloth(ctx,lean-2,neck+3,-8-flow-j*3,-3-j*3+k*2,6,j?coat:trim,3);
    for(let j=0;j<2;j++){
      const u=j?-pace-1:pace,v=(j?back:front)-2;
      const knee=u*.56+2+(v<-3?4:0), ky=hip*.5+v*.5;
      limb(ctx,j?-2:1,hip,knee,ky,3.3,2.2,j?coat:ink);
      limb(ctx,knee,ky,u,v,2.4,1.45,id===7?hair:'#382633');
      limb(ctx,u-1,v,u+3,v+.7,1.7,1.1,id===7?hair:ink);
      stroke(ctx,trimMetal,.6,knee-2,ky,knee+1.6,ky+.6,u+1,v-1);
    }
    const reach=run?13:7;
    limb(ctx,lean+3,neck+3,reach,h+2,2.9,1.8,coat);
    limb(ctx,reach,h+2,reach+2,h+6,1.95,1.3,trim);
    path(ctx,steel(ctx,lean,8,coat),lean-6,neck+1,lean+3,neck,lean+6,neck+4,4,hip-3,7,hip+5,1,hip+3,-6,hip+7,-4,hip-4);
    for(let j=0;j<5;j++)stroke(ctx,j%2?trimMetal:ink,.65,lean-4,neck+2+j*1.55,lean+1,neck+5+j*1.4,lean+4,neck+3+j*1.4);
    if(id===8||id===10||id===9)for(let j=0;j<4;j++)cloth(ctx,-3+j*2,hip-2,-14+j*6-flow,-2+sin(t*5+j)*2,3.5,j%2?trim:coat,-1);
    for(let i=0;i<5;i++){
      const u=i*1.95-4;
      path(ctx,i%2?coat:trim,u,hip-3,u+1.9,hip-3,u+1.6-flow*.22,hip+3,u-flow*.23,hip+4);
      stroke(ctx,trimMetal,.36,u,hip-2,u-flow*.23,hip+4,u+1.6-flow*.22,hip+3);
    }
    stroke(ctx,ink,2.5,-4,hip-2,4,hip-2);
    stroke(ctx,gold,.6,-4,hip-3,4,hip-3);
    ball(ctx,1,hip-2,1.5,1.4,trimMetal);
    if([5,6,8,10].includes(id))
      for(let i=0;i<8;i++)cloth(ctx,lean-2,neck-9,-10-i*1.5-flow,h-6+i*1.8+3*k,1.2,i%3?hair:ivory,-8);
    for(let j=0;j<2;j++)cloth(ctx,lean-2,neck,-24-flow-j*6,neck+j*3+k*3,2.5-j,trim,-2+k*3);
    ctx.save();ctx.translate(lean,neck-5);
    head(ctx,id,crown);
    ctx.restore();
    stroke(ctx,trim,2.3,lean-4,neck,lean+2,neck+1,lean+4,neck);
    const elbow=(lean+hx)*.5-4, ey=(neck+hy)*.5+3;
    limb(ctx,lean-4,neck+2,elbow,ey,3.5,2.5,coat);
    limb(ctx,elbow,ey,hx,hy,2.6,1.5,armour?trim:coat);
    ball(ctx,lean-4,neck+3,4.2,3.3,steel(ctx,lean-3,6,coat),-.35);
    stroke(ctx,trimMetal,.7,lean-8,neck+3,lean-5,neck+5,lean,neck+3);
    for(let j=0;j<3;j++) {
      const fx=lean-4+(elbow-lean+4)*(.32+j*.18);
      const fy=neck+2+(ey-neck-2)*(.32+j*.18);
      stroke(ctx,ink,1.6,fx-2,fy,fx,fy+1.4,fx+2,fy);
      stroke(ctx,trimMetal,.46,fx-2,fy,fx,fy+1.4,fx+2,fy);
    }
    if(armour){
      path(ctx,steel(ctx,lean-5,5,trim),lean-8,neck+3,lean-10,neck-4,lean-1,neck+2);
      ball(ctx,lean-5,neck+2,1.6,1.4,trimMetal);
    }
    ctx.save();ctx.translate(hx,hy);ctx.rotate(angle);blade(ctx,weapon,t);ctx.restore();
    ball(ctx,hx,hy,2.2,1.85,steel(ctx,hx,3,coat));
  }

  function enemy(ctx,type,pose,f,t,b) {
    const height=ENEMIES[type][3], wind=pose==='windup', strike=pose==='attack';
    const beat=sin(t*(pose==='run'?15:4)), swing=strike?sin(PI*f):wind?-f:0;
    const glow=beasts[type]?.color || ({slime:'#ba76ff',bat:'#ff6d8d',mage:'#b48aff',oni:'#ff7762'})[type] || atmospheres[b][1];
    const hide=({slime:'#6d399b',stag:'#7fc8da',boar:'#93422e',cap:'#9534c0',shell:'#548bd4',drum:'#c77744'})[type] || '#482a43';
    const skin=steel(ctx,0,20,hide);
    ctx.lineJoin='round';ctx.lineCap='round';
    ctx.translate(swing*3,0);
    ctx.scale(1+max(0,swing)*.11,1-(wind ? .15*f : pose==='hurt'?.12:0));
    function eyes(x,y) {
      for(const i of [-1,1]){
        ball(ctx,x+i*3,y,2.7,1.35,ink,-i*.35);
        ball(ctx,x+i*3,y,1.9,.68,glow,-i*.35);
        ball(ctx,x+i*3,y,.65,.5,ivory);
      }
    }
    const y=-height*.5+beat;
    if(type==='slime'){
      const gel=ctx.createRadialGradient(-4,y-5,0,0,y,14);
      gel.addColorStop(0,'#e1ccff');gel.addColorStop(.45,'#9653b9');gel.addColorStop(.84,'#3a165e');gel.addColorStop(1,'#be65ff');
      ball(ctx,0,y+1,12-beat,10-beat,gel);ball(ctx,0,-3,13,3,gel);
      eyes(2,y+2);ball(ctx,-5,y-5,3,1.3,'#fff9',-.55);return;
    }
    if(['boss','mage','oni'].includes(type)){
      const mage=type==='mage', boss=type==='boss', armor=boss?['#a05937','#446ca4','#9c2a22'][b]:hide;
      ctx.scale(height/43,height/43);
      for(const d of [-1,1]){
        limb(ctx,d*3,-19,d*6+beat*d*2,-3,5,3.8,armor);
        limb(ctx,d*6-1,-2,d*6+4,-2,2,1.6,ink);
        const u=d*12+swing*5, v=-18-4*beat*d;
        limb(ctx,d*8,-29,u,v,5,4,armor);
        if(d>0){
          ctx.save();ctx.translate(u,v);ctx.rotate(-.8+1.6*swing);
          stroke(ctx,'#472d22',2,-12,0,22,0);
          if(mage)ball(ctx,21,0,4,4,glow);
          else path(ctx,steel(ctx,20,7,armor),16,-5,24,-11,28,-1,25,11,15,6);
          ctx.restore();
        }
      }
      path(ctx,steel(ctx,0,14,armor),-12,-31,10,-32,7,-21,12,mage?0:-9,0,-14,-13,mage?-1:-7,-8,-21);
      for(let j=0;j<6;j++)stroke(ctx,j===4?gold:ink,1,-9,-30+j*3,0,-27+j*3,8,-30+j*3);
      for(const d of [-1,1]){
        ball(ctx,d*9,-29,6,5,steel(ctx,d*9,8,armor));
        path(ctx,armor,d*7,-31,d*17,-39,d*13,-26);
        path(ctx,gold,d*3,-38,d*11,-46,d*7,-36);
      }
      ball(ctx,0,-35,7.6,7,steel(ctx,0,10,armor));
      if(mage)path(ctx,ink,-11,-35,0,-45,10,-35);
      eyes(1,-35);path(ctx,ink,-4,-32,5,-32,1,-26);
      for(const d of [-1,1])path(ctx,ivory,d*4,-30,d*6,-35,d*2,-31);
      return;
    }
    if(type==='cap'){
      limb(ctx,0,-19,0,-3,4,8,'#e9d8bd');
      ball(ctx,0,-18,17,5,'#c38ccf');ball(ctx,0,-21+beat,16,9,skin);
      for(let i=0;i<5;i++)ball(ctx,i*5-10,-24+sin(i*4)*2,1.8,1,glow);
      eyes(1,-12);return;
    }
    if(type==='wheel'){
      ctx.save();ctx.translate(0,-16);ctx.rotate(t*(strike?10:3));
      for(let i=0;i<12;i++){
        ctx.rotate(PI/6);path(ctx,glow,10,0,19,-6,16,3,12,6);
      }
      ball(ctx,0,0,14,14,skin);ctx.restore();eyes(1,-16);return;
    }
    if(beasts[type]?.fly || type==='bat'){
      const flap=sin(t*12);
      for(const d of [-1,1])for(let i=0;i<7;i++){
        const tip=d*(22-i*1.6),v=y-7-11*flap+i*2.7;
        path(ctx,steel(ctx,d*13,14,type==='moth'?'#9061bc':'#30223b'),0,y+5,d*9,y-9,tip,v,d*10,v+4);
        stroke(ctx,glow,.45,d*9,y-9,tip,v);
      }
      ball(ctx,0,y,7,9,skin);eyes(1,y-2);
      path(ctx,gold,2,y,9,y+2,2,y+4);return;
    }
    const base=type==='stag'?-19:-12;
    for(let i=0;i<4;i++){
      const x=i<2?-9:9;
      limb(ctx,x,base,x+sin(t*10+i*2)*4,-2,3.5,1.55,hide);
    }
    ball(ctx,0,base,15,9,skin);
    if(type==='scorpion'){
      stroke(ctx,hide,4,-10,-10,-20,-22,-12,-29,-6,-25);
      path(ctx,glow,-8,-27,-3,-19,-4,-25);
      for(const d of [-1,1])ball(ctx,16+d*4,-7+d*3,5,3,skin);
    } else if(type==='drum') {
      ball(ctx,-3,-18,11,12,steel(ctx,-3,16,'#b67a46'));
      ball(ctx,-3,-18,8,9,'#763f29');ball(ctx,-3,-18,6,7,'#ebc785');
    } else for(let j=0;j<7;j++){
      const x=j*4-12;
      path(ctx,skin,x-3,base-4,x-5,base-11-4*sin(j*.7),x+4,base-6);
      stroke(ctx,glow,.5,x-5,base-11-4*sin(j*.7),x+3,base-6);
    }
    const hy=type==='stag'?-30:base-3;
    limb(ctx,8,base,13,hy,6,5,hide);
    if(type==='stag')for(const d of [-1,1]){
      stroke(ctx,glow,1,12,hy,9+6*d,-38,5+7*d,-45);
      stroke(ctx,glow,.7,9+6*d,-38,9+10*d,-43);
    }
    ball(ctx,14,hy,7,6,steel(ctx,13,9,hide));eyes(15,hy);
    if(type==='boar')path(ctx,ivory,16,hy+4,24,hy-3,20,hy+5);
  }
  return {thumbnail,get active(){return active;},init,options,choose,landscape,weather,road,coin,hero,enemy};
})();
