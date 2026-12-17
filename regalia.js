// Static edition only. The five original IDs stay stable in existing saves.
window.Regalia = (() => {
  const sets = [
    // Name, blade, shadow, plate, highlight, metal, jewel, hair, hair shadow, blade light.
    ['幽冥卫','断魂','28112f','602144','b13652','fa554a','18ffe1','ede7ff','857d9c','b6bed6'],
    ['绯凰','曦光','621528','cb3826','fc951e','ffdc66','ff5743','ff3c39','951436','fff2ae'],
    ['雪灵犬','霜虹','69658d','bfbddd','f4efff','fffdee','57faff','fffdf7','b6b9d1','d7c3ff'],
    ['焚心客','流萤','4b1427','aa1025','f62b32','ffc454','ff8537','fff1c9','cd927f','9eff72'],
    ['夜行者','星霆','101229','202341','414873','adcfff','54cbff','252443','111126','56caff'],
    ['澜歌','月白','24467b','408aca','a4eaff','ffcd68','50ffff','fff7e6','95b7e5','ffdcf4'],
    ['赤狱将','劫火','340d2f','9f1236','f53c31','ffa72f','00ffff','ec203e','6b0c37','ff417f']
  ].map(([name,weapon,...palette],i)=>{
    const [dark,base,lit,metal,gem,hair,shade,edge]=palette.map(s=>'#'+s);
    wardrobe[1].push(name); wardrobe[3].push(weapon); heroTraits.push('外观');
    return {name,weapon,dark,base,lit,metal,gem,hair,shade,edge,id:i+5};
  });
  const has=(slot,id)=>(slot===1 || slot===3) && Number.isInteger(id) && !!sets[id-5];
  const selected=()=>[meta.outfit[1],meta.outfit[3]].find(id=>has(1,id)) || 5;
  const {round,cos,sin,PI}=Math, ink='#120e24', white='#fffef4', skin='#ffdab2';
  // Horizontal spans and stepped lines keep small sprites crisp on the game canvas.
  function brush(c) {
    const grid=window.PixelHD?.active?2:1;
    const snap=n=>round(n*grid)/grid;
    function dot(color,x,y,w=1,h=1) {
      c.fillStyle=color; c.fillRect(snap(x),snap(y),w,h);
    }
    function line(color,x,y,u,v,w=1) {
      const n=Math.max(1,Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-y))*grid)), r=(w-1)/2;
      c.fillStyle=color;
      for(let i=0;i<=n;i++) c.fillRect(snap(x+(u-x)*i/n-r),snap(y+(v-y)*i/n-r),w,w);
    }
    function poly(color,...xy) {
      c.fillStyle=color;
      let top=Infinity,bottom=-Infinity;
      for(let j=1;j<xy.length;j+=2) {top=Math.min(top,xy[j]);bottom=Math.max(bottom,xy[j]);}
      for(let y=snap(top);y<snap(bottom);y+=1/grid){
        const xs=[];
        for(let i=0,j=xy.length-2;i<xy.length;j=i,i+=2){
          const a=xy[i+1],b=xy[j+1];
          if ((a>y+.5/grid)!==(b>y+.5/grid)) xs.push(xy[i]+(xy[j]-xy[i])*(y+.5/grid-a)/(b-a));
        }
        xs.sort((a,b)=>a-b);
        for(let i=0;i<xs.length;i+=2)c.fillRect(snap(xs[i]),y,snap(xs[i+1])-snap(xs[i]),1/grid);
      }
    }
    function jewel(x,y,col,size=2) {
      for(let i=-size;i<=size;i++)dot(ink,x-size+Math.abs(i),y+i,2*(size-Math.abs(i))+1);
      dot(col,x-1,y-1,3,3);dot(white,x,y-1);dot('#fff8',x-1,y);
      if(grid===2){
        dot('#14204b99',x-1,y+1.5,2.5,.5);
        dot('#ffffffbb',x-.5,y-.5,.5,.5);
        dot('#fcf6bb',x+1.5,y,.5,1);
      }
    }
    return {dot,line,poly,jewel};
  }

  // The head is shared by the combat sprite, wardrobe tiles and HUD portrait.
  function head(c,s,x,y,t) {
    const {id,dark,lit,metal,gem,hair,shade}=s;
    const {dot,line,poly,jewel}=brush(c);
    c.save();c.translate(round(x),round(y));
    if(id===7){
      for(const a of [-7,3]){
        poly(ink,a,-10,a+1,-22,a+8,-12);
        poly(white,a+1,-11,a+2,-20,a+7,-12);
        poly('#f698a2',a+2,-13,a+2,-17,a+5,-13);
      }
      poly(ink,-8,-14,5,-16,9,-11,9,-7,14,-6,12,-2,7,0,4,3,-7,1,-10,-6);
      poly(shade,-7,-13,4,-15,8,-11,8,-6,13,-5,9,-1,4,2,-6,1,-9,-6);
      poly(white,-7,-12,4,-15,8,-10,8,-6,13,-5,10,-3,6,-3,3,0,-4,-1,-8,-7);
      line(ink,3,-10,6,-9);dot(ink,5,-9,2,2);dot('#379cdd',6,-8);
      line('#c4d1eb',-3,-8,2,-6);dot('#fa8c82',3,-6,2);
      dot(ink,11,-6,3,2);line(ink,6,-4,8,-2);line('#b13d54',8,-2,11,-3);
      poly(white,-6,-8,-10,-2,-6,-4,-7,4,1,-2);dot('#ffc54b',-5,-9,2,2);
    } else if(id===11){
      poly(ink,-9,-7,-7,-15,-2,-18,6,-15,10,-9,7,0,2,3,-6,0);
      poly(lit,-8,-7,-6,-14,0,-17,6,-14,9,-9,5,-1,2,-3,-5,0);
      poly(dark,-7,-8,-1,-13,2,-9,8,-12,7,-4,3,1,-5,-2);
      for(const side of [-1,1]){
        c.save();c.scale(side,1);
        poly(ink,3,-10,10,-20,11,-12,7,-6);
        poly(metal,4,-10,10,-18,9,-12,6,-8);
        line(lit,6,-10,9,-15,2); c.restore();
      }
      line(metal,-6,-11,3,-7,2);line(metal,3,-7,8,-11,2);
      line(gem,0,-7,3,-6);line(gem,5,-6,7,-8);
      line('#ff4e4b',-5,-6,0,-2);line('#d4602c',-1,-3,1,0);
      poly(metal,2,-5,7,-5,4,1);dot(lit,3,-4,2,3);jewel(2,-12,gem);
    } else {
      const long=id!==9, fringe=id===6 || id===10;
      poly(ink,-9,-4,-8,-13,-4,-17,4,-17,9,-13,10,-6,7,0,3,2,-4,-1);
      poly(shade,-8,-4,-7,-13,-3,-16,4,-16,8,-12,9,-5,6,-2,-4,0);
      poly('#bf7461',-4,-10,7,-11,8,-5,6,-1,3,1,-2,-2);
      poly(skin,-2,-9,7,-10,8,-5,6,-1,2,0,-1,-4);
      line(ink,0,-7,3,-6);dot(ink,2,-6,2,2);dot(gem,2,-5);
      dot(ink,7,-7,1,2);dot('#983f49',5,-2);
      poly(hair,-9,-7,-6,-14,-2,-16,5,-15,9,-11,10,-7,6,-11,5,-6,3,-11,-2,-6,-4,-2,-5,-6,-9,-2);
      poly(shade,-7,-10,-5,-5,-2,-8,-5,0,-8,2,-7,-4,-10,-1);
      poly(hair,-6,-9,-4,-6,-5,long?4:0,-7,-2,-9,0);
      line(id===9?'#635986':white,-4,-13,0,-14);dot(id===9?'#9790bd':white,2,-13,2);
      line(id===9?'#444469':shade,-3,-12,-1,-11);
      dot(id===6?'#feae66':id===9?'#57567a':white,1,-14,2);
      dot('#e19d82',0,-4,2);dot(ink,1,-6,3);dot(ink,2,-5,2);dot(id===8?'#d9351c':gem,3,-5);
      if(id===9){
        poly(hair,-9,-9,-12,-12,-7,-12,-8,-16,-2,-14,2,-20,3,-15,10,-16,8,-12,12,-10,8,-9);
        line('#8385ba',-7,-12,-3,-15);line('#535088',-3,-15,2,-16);line('#676297',0,-12,4,-10);line('#57568e',-4,-6,-6,-2);
        dot(metal,-4,-4);line(ink,-1,-1,5,0,2);
      }
      if(id===5 || id===8){
        poly(shade,-6,-14,-5,-20,0,-22,4,-19,1,-15);
        line(hair,-4,-18,0,-20,3);line(metal,-6,-16,-2,-15,2);
        line(hair,5,-12,3,-5);line(hair,-2,-8,-3,2);
        if(id===5){
          poly(ink,-3,-4,2,-3,8,-4,6,1,2,2,-4,0);line(lit,1,-2,5,-1);
          poly(dark,-9,-5,-13,-15,-8,-11,-5,-5);line(lit,-12,-13,-9,-7);
          jewel(-6,-5,gem);line('#de2752',-3,-4,2,0);dot('#ff6875',6,-2);
        } else {line('#d34226',-1,-9,2,-8);dot(metal,-5,-4,1,4);}
      }
      if(fringe){
        line(hair,7,-10,9,2,2);line(hair,-3,-7,-4,4,2);
        line(metal,-6,-12,3,-9);line(metal,3,-9,7,-12);
        jewel(3,-10,id===6?'#ff3656':gem);
        if(id===6){
          poly('#711933',-5,-12,-10,-21,-4,-18,0,-13,7,-20,6,-14,4,-12);
          line('#ff5b37',-8,-19,-4,-15,2);line(metal,-7,-17,-5,-13);line('#ff5b37',5,-14,7,-19);
          line(hair,-8,-11,-12,-8,3);
        } else {
          line(white,-7,-13,-12,-16,2);line(metal,-6,-10,-9,-5);
          dot(gem,-9,-4,2,3);dot(metal,8,-4,1,4);
        }
      }
    }
    if(window.PixelHD?.active) {
      if(id===7){
        for(let i=0;i<5;i++)line('#b9c9e8',-7+i,-5,-8+i,-3+i%2,.5);
        line('#f4bdc5',7,-4,10,-3,.5);dot(white,5.5,-9,.5,.5);
        line('#9a8fac',8,-5,9.5,-5.5,.5);
      } else if(id===11){
        for(const d of [-1,1]){
          line('#fff0a6',d*6,-10,d*9,-16,.5);
          line(dark,d*6,-9,d*8,-12,.5);
          line('#ff7053',d*2,-14,d*4,-12,.5);
        }
        line('#ffcf7e',-6,-12,1,-8,.5);line('#ffe198',4,-9,7,-12,.5);
        for(let i=0;i<3;i++)line(dark,3+i,-4,3.5+i,-2,.5);
      } else {
        const shine=id===9?'#686998':id===6?'#ff9b61':'#fffdf2';
        for(let i=0;i<3;i++){
          line(shine,-6+i*2,-12-i%2,-3+i*2,-14-i%2,.5);
          line(shade,-6+i*2,-10,-7+i*2,-7-i%2,.5);
        }
        dot(white,2.5,-5.5,.5,.5);dot('#f99b75',5.5,-3,.5,.5);
        if(id===5||id===8)line(metal,-5,-17,-2,-16,.5);
      }
    }
    c.restore();
  }
  function portrait(c,id){
    const s=sets[id-5];
    c.fillStyle=s.dark;c.fillRect(0,0,32,32);
    c.fillStyle=s.base;c.fillRect(0,20,32,12);
    c.save();c.scale(1.3,1.3);head(c,s,11,21,0);c.restore();
  }
  function hero(c,look,x,h,pace,front,back,hx,hy,angle,t,pose,blade) {
    const s=sets[look[1]-5], {id,dark,base,lit,metal,gem,hair,shade}=s;
    const {dot,line,poly,jewel}=brush(c);
    const moving=['dash','run','jump','fall'].includes(pose), wave=sin(5*t);
    const wind=moving?10:0, waist=round(x*.35), hip=round(h+10);
    const dog=id===7, red=id===8, armored=id===5||id===11;
    // Layered ribbons trail the upper body and change direction in a sprint.
    function ribbon(ax,ay,bx,by,width,col,light,bias=0) {
      let u=ax,v=ay;
      for(let j=1;j<=7;j++){
        const f=j/7, k=sin(f*PI);
        const a=ax+(bx-ax)*f+k*bias, b=ay+(by-ay)*f+k*2*sin(5*t-4*f);
        line(col,u,v,a,b,Math.max(1,round(width*(1-f*.78))));
        if(window.PixelHD?.active && width>3){
          line('#180d313b',u,v+.5,a,b+.5,.5);
          line('#ffefce55',u,v-1,a,b-1,.5);
        }
        line(light,u,v-width*(1-f)*.32,a,b-width*(1-f)*.32);
        u=a;v=b;
      }
    }
    if(id===11 && !look[0]){
      for(let i=0;i<5;i++){
        const u=x-28+i*2-wind, v=h-20+i*7+wave*3;
        poly('#390e37',x,h+7,x-14,v+5,u-5,v-4,u+6,v+5,u,v+9);
        line('#bb0847',x-6,h+5,x-16,v+6,3);line('#ff175c',x-16,v+6,u,v,2);
        line('#ff91bb',u+5,v+2,u,v);dot('#ff3868',u-4,v-1,2);
      }
    }
    if(id===5||id===9||id===11){
      const u=x-14-wind+wave*2;
      poly(ink,x-6,h,x+5,h+4,3,-2,-6,-5,u,-1,u+2,-6,u-4,-4);
      poly(id===5?'#67134b':base,x-5,h,x+1,h+6,-3,-5,u+1,-2,u+4,-8,u-2,-6);
      line(lit,x-6,h+4,u,-6);line(dark,x-3,h+7,u+6,-5,2);
    }
    if(dog){
      ribbon(-3,hip,-21-wind,-14+wave*4,9,shade,white,-4);
      ribbon(-5,hip-1,-18-wind,-17+wave*4,7,white,'#e1faff',-4);
    } else if(id!==9 && id!==11){
      for(let i=0;i<3;i++){
        const ax=x-4-i, ay=h-(id===8||id===5?17:9);
        ribbon(ax,ay,-10-i*5-wind+wave*3,hip-i*4-wind*.6,6,shade,hair,-5);
        ribbon(ax,ay-1,-10-i*5-wind+wave*3,hip-i*4-2-wind*.6,4,hair,id===6?'#ff8760':white,-6);
      }
      if(id===6||id===10) ribbon(-2,hip-2,-26-wind,-4+wave*4,3,base,metal,-1);
    }
    function leg(px,py,far) {
      const knee=px*.67+2, ky=(hip+py)/2-1;
      const cloth=dog?white:id===6?'#ffead2':id===10?'#eeeaff':base;
      const boot=red?'#522038':dog?white:id===6?metal:id===10?'#f0ebff':base;
      const width=dog?7:red?8:5;
      for(const [color,w] of [[ink,width+2],[far?dark:cloth,width]]) {
        line(color,waist,hip-1,knee,ky,w);line(color,knee,ky,px,py-4,w);
      }
      line(far?base:lit,knee-1,ky,px-1,py-4,2);
      line(ink,px-2,py-2,px+3,py-2,4);
      line(boot,px-2,py-2,px+3,py-2,2);
      line(far?base:metal,px-2,py-5,px+1,py-6);
      dot(far?lit:white,px+2,py-3,2);
      if(armored || id===6) {
        poly(metal,knee-3,ky-3,knee+3,ky-2,knee,ky+2);
        dot(gem,knee,ky-2);
      }
    }
    leg(pace,front,true);leg(-pace-1,back,false);
    if(red||id===10||id===9){
      for(const sign of [-1,1]){
        const end=waist+sign*(red?9:7)-wind;
        poly(dark,waist-5,hip-4,waist+5,hip-4,end+4,-4,end,-1,end-4,-3);
        poly(red?'#e11d27':id===10?white:base,waist+sign*3,hip-4,end+3,-5,end,-2,end-3,-4);
        line(metal,waist+sign*4,hip-3,end,-3);
      }
    }
    const farX=moving?13+2*wave:x+7;
    line(ink,x+4,h+3,farX,h+9,5);line(dog?white:lit,x+4,h+3,farX,h+9,3);
    dot(metal,farX-1,h+8,3,2);
    poly(ink,x-7,h-1,x+6,h-1,waist+6,hip+3,waist-6,hip+2);
    poly(dog?white:base,x-6,h,x+5,h,waist+5,hip+1,waist-5,hip+1);
    poly(dog?'#d7e3ff':dark,x-5,h+1,x+5,h+5,waist-2,hip,waist-5,hip);
    line(metal,waist-5,hip-1,waist+5,hip-2,2);
    if(!dog){
      line(red?'#fb5140':metal,x-5,h,x+2,h+6,2);
      line(id===10?white:metal,x+5,h,x+2,h+6,2);
      if(armored||id===6) for(let j=0;j<3;j++)
        line(j===1?lit:metal,x-3,h+3*j,waist+2,h+2+j*3);
      jewel(waist+2,hip-2,gem);
    } else {
      line('#774055',x-4,h,x-3,h+6);line('#774055',x+5,h,x+5,h+5);
      dot('#ffb242',x-4,h+5,2,2);
    }
    if(id===6) {
      poly('#ffca48',x+2,h,x+7,h+1,x+5,h+5,x+2,h+6);
      line(white,x+3,h+1,x+5,h+2);
    }
    head(c,s,x,h,t);
    if(id===10) ribbon(x-4,h-1,-10-wind,-3+wave,3,white,metal,-2);
    if(id===5 || id===9) line(dark,x-5,h,x+4,h+1,3);
    const shoulder=x-5, elbow=(shoulder+hx)/2-2, ey=(h+4+hy)/2+2;
    for(const [col,w] of [[ink,6],[dog?white:red?skin:id===10?white:base,4]]){
      line(col,shoulder,h+3,elbow,ey,w);line(col,elbow,ey,hx,hy,w);
    }
    line(dog?lit:metal,elbow,ey-2,hx,hy-2);
    if(armored||id===6||id===10){
      poly(ink,x-11,h-4,x-2,h,x-3,h+6,x-10,h+7);
      poly(id===6?metal:lit,x-10,h-2,x-3,h+1,x-5,h+5,x-9,h+5);
      line(metal,x-10,h-2,x-7,h+2);
      jewel(x-7,h+3,gem);
    } else if(id===9) line(metal,shoulder-2,h+2,shoulder,h+1);
    else if(red) line('#bc3b2c',shoulder-2,h+4,shoulder+1,h+3,2);
    if(id===9) {line('#a4baff',shoulder-2,h+3,elbow-2,ey);dot(white,x+4,h+4);}
    if(id===5||id===11) {
      line(metal,elbow-2,ey-1,elbow-1,ey+2);
      line('#e94454',x-11,h-4,x-9,h+1);
      jewel(x-7,h+3,gem);
    }
    if(window.PixelHD?.active){
      // Embroidered hems, segmented vambraces and boot seams follow the same joints.
      for(let j=1;j<=3;j++){
        const f=j/4, u=elbow+(hx-elbow)*f,v=ey+(hy-ey)*f;
        line(dog?shade:dark,u-.5,v-1.5,u+.5,v+1,.5);
        dot(dog?white:metal,u,v-1,.5,.5);
      }
      for(const [u,v] of [[pace,front],[-pace-1,back]]){
        line(dog?shade:dark,u-1.5,v-1,u+2,v-1,.5);
        dot(dog?shade:metal,u+1,v-3,1,.5);
      }
      if(armored || id===6) {
        line(white,x-9,h-.5,x-4,h+1,.5);
        line(metal,x-9,h+5,x-6,h+6,.5);
      }
      if(red||id===10||id===9)line(metal,waist-5,hip-1,waist-8-wind,-4,.5);
    }
    blade(c,hx,hy,pose==='idle' ? .29 : angle,t,look[3]);
    dot(ink,hx-2,hy-2,5,5);dot(dog?white:lit,hx-1,hy-1,3,3);dot(metal,hx-1,hy-1,3);dot(white,hx-1,hy-1);
    for(let i=0;i<5;i++){
      const u=(t*12+i*7)%34, px=x-15+sin(i*4+t*2)*8;
      dot(i%2?gem:metal,px,-u,i===1?2:1,1);
      if(i===1)dot(white,px,-u-1,1,2);
    }
  }
  function sword(c,x,y,angle,t,id) {
    const s=sets[id-5], {dark,base,metal,gem,edge}=s;
    const {dot,line,poly,jewel}=brush(c);
    const a=cos(angle),b=sin(angle), len=[31,33,29,32,31,34,32][id-5];
    const X=(u,v)=>x+a*u-b*v, Y=(u,v)=>y+b*u+a*v;
    const stroke=(color,u,v,r,q,w=1)=>line(color,X(u,v),Y(u,v),X(r,q),Y(r,q),w);
    const facet=(color,...coords)=> {
      const points=[];
      for(let i=0;i<coords.length;i+=2) points.push(X(coords[i],coords[i+1]),Y(coords[i],coords[i+1]));
      poly(color,...points);
    };
    stroke(ink,-7,0,6,0,4); stroke(dark,-7,0,5,0,2);
    stroke(metal,-6,-1,-5,1,2);
    c.save();c.globalAlpha*=.25;
    stroke(edge,6,0,len-2,0,id===5?5:7);c.restore();
    // Different profiles: black sabre, sun lance, crystal, verdant, lightning, moon, inferno.
    if(id===5){
      facet(ink,3,-3,25,-2,len,-3,27,1,4,3);
      stroke('#694d80',5,-1,26,-1,2);stroke(edge,6,1,25,0);
      stroke(white,25,0,len,-3);stroke(gem,6,0,12,0);
      stroke('#a54578',4,4,3,-4,2);
    } else if(id===6){
      facet('#ae591d',4,-4,10,-2,26,-2,25,-4,len,0,25,4,26,2,10,2,4,4);
      facet(metal,4,-3,11,-1,27,-1,26,-3,len,0,26,3,26,1,11,2,4,3);
      stroke(white,7,0,len,0,2);
      for(const v of [-1,1]){
        stroke('#8a3919',3,0,8,v*6,3);stroke(metal,3,0,8,v*6,2);
        stroke(metal,8,v*6,11,v*5);stroke(white,6,v*2,9,v*4);
      }
    } else if(id===7){
      facet('#967ff7',3,0,10,-3,len,-1,12,2);
      stroke(edge,5,0,len,-1,2);stroke(white,6,-1,len,-1);
      for(const side of [-1,1]) facet(white,2,side*4,5,0,10,side*3,5,side*2);
    } else if(id===8){
      stroke('#25c899',4,0,len-3,0,4);stroke(edge,5,0,len,0,2);
      stroke(white,6,-1,len,-1);
      for(let i=7;i<30;i+=5)stroke('#fff36a',i,1,i+2,-1);
      stroke(ink,3,-4,3,4,3);stroke(metal,3,-3,3,3);
    } else if(id===9){
      facet('#1c4bc9',3,0,9,-4,13,-2,27,-2,len,0,26,2,13,2,9,4);
      facet(edge,4,0,10,-3,12,-1,27,-1,len,0,12,2,9,3);
      stroke(white,5,0,len,0);
      for(const side of [-1,1]){
        stroke('#95edff',2,side*6,8,0,2);stroke(white,2,side*6,5,side*2);
        stroke(edge,8,side*2,14,side*4);stroke(white,14,side*4,12,side);
      }
    } else if(id===10){
      facet('#a261b1',4,-3,29,-1,len,0,28,2,5,3);
      facet(edge,4,-2,30,-1,len,0,6,2);
      stroke(white,6,-1,len,0);stroke('#fff9cf',6,1,27,1);
      for(const sign of [-1,1]){
        stroke(metal,3,sign*5,7,0,2);
        stroke(white,3,sign*5,9,sign*3);
      }
    } else {
      facet('#780632',4,-4,25,-2,len,0,28,3,5,3);
      stroke(edge,5,0,len-3,0,4);stroke('#ffab96',6,0,len,0);
      stroke(white,6,1,28,1);
      for(let n=0;n<5;n++){
        const d=7+(n*5+t*14)%21;
        stroke(n%2?edge:'#ff783a',d,-2,d-2,-4-2*sin(t*9+n));
      }
      stroke(metal,3,-5,5,4,2);
    }
    if(window.PixelHD?.active){
      stroke('#ffffffbd',7,-.5,len-2,-.5,.5);
      stroke(dark,-5,-.5,1,-.5,.5);
      for(let i=8;i<17;i+=3){
        stroke(metal,i,-1,i+1,0,.5);stroke(metal,i+1,0,i,1,.5);
      }
      for(let i=-5;i<2;i+=1.5)stroke(metal,i,-1,i+.5,1,.5);
    }
    jewel(X(4,0),Y(4,0),gem);
    const glint=6+(t*16)%37;
    if(glint<len-1) {
      dot(white,X(glint,0)-2,Y(glint,0),5);
      dot(white,X(glint,0),Y(glint,0)-2,1,5);
    }
  }
  const poses=['待机','奔跑','连斩'];
  let motion=0;
  function cycle() {
    motion=(motion+1)%poses.length;
    document.querySelector('[data-cmd="pose"]').textContent='演武 · '+poses[motion];
  }
  function panel(slot,id) {
    const suit=slot===5, multi=suit || slot===1 || slot===3;
    const wearing=i=>suit ? meta.outfit[1]===i && meta.outfit[3]===i : meta.outfit[slot]===i;
    const available=i=>suit || unlocked(slot,i);
    const tabs=[5,1,3,0,2,4].map(i=>btn('fit-'+i,i===5?'套装':wardrobe[i][0],
      'school'+(slot===i?' selected':''))).join('');
    const list=suit ? [...sets.map(s=>s.id),0] : wardrobe[slot].slice(2).map((_,i)=>i);
    const name=i=>wardrobe[suit?1:slot][i+2];
    const weapon=i=>wardrobe[3][i+2];
    const tiles=list.map(i=>{
      const active=wearing(i), open=available(i);
      const thumb=multi?'<canvas width="32" height="32" data-tile="'+i+'"></canvas>':'';
      const sub=suit?weapon(i):!open?'×'+tiers[i]:multi?'':'已解锁';
      return btn('try-'+i,thumb+'<span>'+name(i)+(sub?'<small>'+sub+'</small>':'')+'</span>'+
        (active?'<b>✓</b>':!open?'<b>锁</b>':''),'silk'+(i===id?' chosen':'')+(open?'':' locked'),
        'aria-pressed="'+(i===id)+'" aria-label="'+name(i)+(active?' 已穿戴':'')+'"');
    }).join('');
    const label=suit?name(id)+' · '+weapon(id):name(id)+(slot===1 && id<5?' · '+heroTraits[id]:'');
    const inspect=window.PixelHD?.active ? btn('inspect','放大','inspect') : '';
    const hint=!available(id)?chapters[slot][0]+' ×'+tiers[id]+' 任一成就解锁':label;
    return panelTitle('行装阁','<div class="tiers silkTabs">'+tabs+'</div><div class="atelier">'+
      '<div class="plinth"><canvas id="model" width="104" height="72"></canvas>'+inspect+'<div>'+hint+'</div></div>'+
      '<div class="silks '+(suit?'pairs':multi?'singles':'extras')+'">'+tiles+'</div></div>'+
      row(btn('pose','演武 · '+poses[motion],'sub'),btn('wear',wearing(id)?'已穿戴':!available(id)?'仅预览':suit?'整套穿戴':'穿戴',
        'primary',wearing(id)||!available(id)?'disabled':'')));
  }
  function previewLook(slot,id) {
    const look=meta.outfit.slice();
    if(slot===5) look[1]=look[3]=id;
    else look[slot]=id;
    return look;
  }
  function paint(canvas,slot,id,t) {
    const look=previewLook(slot,id);
    if(!canvas.dataset.ready){
      if(window.PixelHD?.active){
        canvas.width=208;canvas.height=144;
        canvas.getContext('2d').scale(2,2);
      }
      for(const icon of document.querySelectorAll('canvas[data-tile]')){
        const i=+icon.dataset.tile, ctx=icon.getContext('2d');
        if(window.PixelHD?.active){ icon.width=icon.height=64;ctx.scale(2,2); }
        ctx.imageSmoothingEnabled=false;
        if(slot===3){
          ctx.scale(.95,.95);
          Actors.blade(ctx,7,26,-.78,0,i);
        } else if(i>=5) portrait(ctx,i);
        else {
          ctx.translate(15,54);ctx.scale(1.4,1.4);
          Actors.hero(ctx,0,0,1,'idle',0,0,[0,i,0,0,0]);
        }
      }
      canvas.dataset.ready='1';
    }
    const c=canvas.getContext('2d'), s=sets[look[1]-5] || sets[look[3]-5];
    const glow=s?.gem || '#ffaa4a',x=motion===2?47:51;
    if(!canvas.sky){
      const sky=c.createRadialGradient(52,36,2,52,36,54);
      sky.addColorStop(0,s?.base || '#59425d');sky.addColorStop(.63,s?.dark || '#302744');sky.addColorStop(1,'#100e20');
      canvas.sky=sky;
    }
    c.fillStyle=canvas.sky;c.fillRect(0,0,104,72);
    const {dot,line}=brush(c);
    for(let i=0;i<34;i++){
      const u=(i*41+8)%104, v=(i*27+80-t*(3+i%4))%80;
      c.globalAlpha=.35+.26*sin(t*3+i);
      dot(i%2?white:glow,u,(v+80)%80);
    }
    c.globalAlpha=.28;line(glow,12,57,92,57);
    for(const radius of [18,25,28]){
      c.globalAlpha=radius===25?.85:.45;
      for(let i=0;i<160;i++){
        const a=i*PI/80;
        if(radius===28 && sin(a*8+t*2)<0)continue;
        dot(glow,x+radius*cos(a),57+radius*.22*sin(a));
      }
    }
    c.globalAlpha=1;
    const frame=t*1.6;
    const pose=motion===0?'idle':motion===1?'run':'attack'+(1+Math.floor(frame)%3);
    Actors.hero(c,x,57,1,pose,frame%1,t,look);
  }
  const trail=id=>sets[id-5]?.edge;
  return {trail,has,selected,previewLook,hero,sword,portrait,panel,paint,cycle};
})();
