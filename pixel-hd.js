/* Double the pixel grid without changing the simulation or the palette of a region. */
window.PixelHD = (() => {
  const cache = new WeakMap();
  let active = false;
  function sync() {
    const button = $('#artSwitch');
    button.textContent = active ? '高清' : '像素';
    button.setAttribute('aria-label',active ? '切换到原版像素' : '切换到高清像素');
    for (const el of document.querySelectorAll('.artModes button'))
      el.setAttribute('aria-pressed',String((el.dataset.cmd==='art-hd')===active));
  }
  function options() {
    return lineRow('游戏画风','<div class="artModes">'+['原版像素','高清像素'].map((name,i)=>
      btn(i?'art-hd':'art-pixel',name,'sub','aria-pressed="'+(!!i===active)+'"')).join('')+'</div>');
  }
  function choose(value) {
    const next=value==='toggle' ? !active : value==='hd';
    if(next===active) return;
    active=next;
    meta.artStyle=active?'hd':'pixel';
    sync();
    resize();
    dress();
    save();
  }
  function init() {
    $('.toolbox').insertAdjacentHTML('afterbegin','<button id="artSwitch" class="tool" data-cmd="art-toggle"></button>');
    active=['real','hd'].includes(meta.artStyle);
    meta.artStyle=active?'hd':'pixel';
    sync();
  }
  // Bake half-unit bevels and broken highlights into reusable pixel sheets once.
  // Alpha and the four child pixels' footprint always match the original cell.
  function detail(src,terrain=false) {
    if (!active) return src;
    if (cache.has(src)) return cache.get(src);
    const {width:w,height:h}=src;
    const out=document.createElement('canvas');
    out.width=w*2;out.height=h*2;
    const ctx=out.getContext('2d');
    const data=src.getContext('2d').getImageData(0,0,w,h).data;
    const result=ctx.createImageData(2*w,2*h), pixels=result.data;
    const tone=i=>data[i+3] ? (data[i]+data[i+1]*2+data[i+2])/4 : 0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=(y*w+x)*4;
      if(!data[i+3])continue;
      const l=tone(i), top=y?tone(i-4*w):0, bottom=y<h-1?tone(i+4*w):0;
      const left=x?tone(i-4):0,right=x<w-1?tone(i+4):0;
      const hash=((x*461+y*997+x*y*11)>>>0)%31;
      const bright=l-top>16, shade=l-bottom>16;
      for(let j=0;j<4;j++){
        const index=((y*2+(j>>1))*2*w+x*2+(j&1))*4;
        let delta=0;
        if(l>37){
          if(j<2 && bright)delta+=terrain?14:23;
          if(j>=2 && shade)delta-=19;
          if(!(j&1) && l-left>24)delta+=10;
          if((j&1) && l-right>24)delta-=10;
          if(terrain && hash<6 && j===hash%4)delta+=hash%2?17:-15;
          if(!terrain && hash===2 && j===0)delta+=21;
        }
        for(let k=0;k<3;k++)pixels[index+k]=data[i+k]+delta;
        pixels[index+3]=data[i+3];
      }
    }
    ctx.putImageData(result,0,0);
    cache.set(src,out);
    return out;
  }
  function inspect(look) {
    const [,id,,weapon]=look;
    const dialog=document.createElement('dialog');
    dialog.className='heroStudy';
    dialog.innerHTML='<canvas width="184" height="128"></canvas><strong></strong><button aria-label="关闭预览">×</button>';
    dialog.querySelector('strong').textContent=wardrobe[1][id+2]+' · '+wardrobe[3][weapon+2];
    const ctx=dialog.querySelector('canvas').getContext('2d');
    ctx.scale(2,2);
    Actors.hero(ctx,44,53,1,'idle',0,1.3,look);
    dialog.onkeydown=e=>e.stopPropagation();
    dialog.onclick=()=>dialog.close();
    dialog.onclose=()=>dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
  }
  return {get active(){return active;},detail,init,options,choose,inspect};
})();
