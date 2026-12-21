import {SKY_BANDS, skyAt, weatherAt, clamp01, scenicOffsets, travelOffsets, nordicTravel} from '../endless/skyBands';

type Band = typeof SKY_BANDS[number]['id'];
type Point = readonly [number, number];
const W = 200, H = 340;
const PREFIX = 'scenery-photo-v3-';
const SEAM = .035;
const PHOTOS: Record<Band,[sheet:'earth'|'space',tile:number,weight:number]> = {
  snowfield:['earth',0,.94], mountains:['earth',1,.93], glacier:['earth',2,.91],
  clouds:['earth',3,.94], stars:['earth',3,.61], aurora:['space',0,.94],
  moon:['space',1,.9], mars:['space',2,.53], jupiter:['space',2,.61],
  saturn:['space',2,.59], uranus:['space',2,.59], neptune:['space',2,.55],
  deep:['space',2,.72], galaxies:['space',2,.69], andromeda:['space',3,.88],
};

function photograph(scene:Phaser.Scene,ctx:CanvasRenderingContext2D,band:Band){
  const [sheet,tile,weight]=PHOTOS[band];
  const key='scenery-'+sheet+'-photo';
  if(!scene.textures.exists(key)) return;
  const img=scene.textures.get(key).getSourceImage() as HTMLImageElement;
  if(!img.width||!img.height)return;
  // Crop exact atlas quadrants; a two-pixel guard avoids colored seams.
  const halfW=img.width/2, halfH=img.height/2;
  const left=tile%2*halfW, top=Math.floor(tile/2)*halfH;
  const sw=Math.min(halfW-4,(halfH-4)*W/H);
  const sh=Math.min(halfH-4,(halfW-4)*H/W);
  ctx.save();
  ctx.globalAlpha=weight;
  ctx.drawImage(img,left+(halfW-sw)/2,top+(halfH-sh)/2,sw,sh,0,0,W,H);
  ctx.globalAlpha=1;
  const shade=ctx.createLinearGradient(0,0,0,H);
  shade.addColorStop(0,'rgba(13,19,35,.17)');
  shade.addColorStop(.52,'rgba(10,17,37,.25)');
  shade.addColorStop(1,'rgba(10,17,38,.20)');
  ctx.fillStyle=shade;ctx.fillRect(0,0,W,H);
  ctx.restore();
}

const PLANET_TILE: Partial<Record<Band,number>> = {mars:0,jupiter:1,saturn:2,uranus:3,neptune:4};
function photographedPlanet(scene:Phaser.Scene,ctx:CanvasRenderingContext2D,band:Band):boolean {
  const tile=PLANET_TILE[band], key='scenery-planet-photo';
  if(tile===undefined||!scene.textures.exists(key)) return false;
  const img=scene.textures.get(key).getSourceImage() as HTMLImageElement;
  if(!img.width||!img.height) return false;
  const cw=img.width/3,ch=img.height/2;
  const size=band==='jupiter'||band==='saturn'?165:138;
  const x=band==='uranus'?35:42,y=band==='saturn'?67:63;
  ctx.drawImage(img,tile%3*cw+3,Math.floor(tile/3)*ch+3,cw-6,ch-6,x,y,size,size);
  ctx.globalCompositeOperation='destination-in';
  const opacity=ctx.createRadialGradient(x+size*.5,y+size*.5,size*.38,x+size*.5,y+size*.5,size*.50);
  opacity.addColorStop(0,'rgba(255,255,255,1)');
  opacity.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=opacity;ctx.fillRect(0,0,W,H);
  ctx.globalCompositeOperation='source-over';
  // In the generated atlas pure black is the staging background, not a halo.
  const cut=ctx.getImageData(0,0,W,H), rgba=cut.data;
  for(let i=0;i<rgba.length;i+=4){
    const light=Math.max(rgba[i],rgba[i+1],rgba[i+2]);
    rgba[i+3]*=clamp01((light-2)/17);
  }
  ctx.putImageData(cut,0,0);
  return true;
}

function points(ctx: CanvasRenderingContext2D, color: string, vertices: readonly Point[]) {
  ctx.fillStyle = color;
  ctx.beginPath();
  vertices.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.closePath();
  ctx.fill();
}

function ellipse(ctx: CanvasRenderingContext2D, color: string | CanvasGradient, x:number,y:number,rx:number,ry:number,angle=0) {
  ctx.fillStyle=color;
  ctx.beginPath();
  ctx.ellipse(x,y,rx,ry,angle,0,Math.PI*2);
  ctx.fill();
}

function cloud(ctx: CanvasRenderingContext2D, x:number,y:number,scale:number, bright:boolean) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(scale,scale);
  const wash=ctx.createRadialGradient(0,5,2,0,5,71);
  wash.addColorStop(0,bright?'rgba(208,228,239,.48)':'rgba(185,209,229,.42)');
  wash.addColorStop(1,'rgba(153,189,218,0)');
  ctx.scale(1,.38);
  ellipse(ctx,wash,0,5,71,71);
  ctx.restore();
}

function stars(ctx: CanvasRenderingContext2D, seed: number, count: number, strength = 1) {
  let n=seed;
  const rand = () => {n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
  for(let i=0;i<count;i++) {
    const x=rand()*W, y=7+rand()*(H-14), a=(.085+rand()*.48)*strength;
    ellipse(ctx,`rgba(221,233,251,${a})`,x,y,i%17===0?1:.45,i%17===0?1:.45);
  }
}


function planet(ctx:CanvasRenderingContext2D,id:Band) {
  const model = {
    mars:    {x:135,y:143,r:37,c:'#bb7664',shade:'#794659',band:'#d99679'},
    jupiter: {x:146,y:147,r:53,c:'#c0a78f',shade:'#8d6672',band:'#eed0a6'},
    saturn:  {x:126,y:146,r:39,c:'#d4bd95',shade:'#8f7b87',band:'#e9d9ab'},
    uranus:  {x:108,y:146,r:38,c:'#99c9c3',shade:'#517f9e',band:'#c6e4db'},
    neptune: {x:136,y:151,r:44,c:'#628bce',shade:'#384f94',band:'#a4c4ed'},
  } as const;
  const p=model[id as keyof typeof model];
  if(!p) return;
  const ring=id==='saturn'||id==='uranus';
  const tilt=id==='saturn'?-.27:1.12;
  const r1=id==='saturn'?85:61;
  if(ring) {
    ctx.lineWidth=id==='saturn'?4:1.5;
    ctx.strokeStyle=id==='saturn'?'#84718b':'#5f8e9a';
    ctx.beginPath();ctx.ellipse(p.x,p.y,r1,15,tilt,0,Math.PI*2);ctx.stroke();
    if(id==='saturn'){ctx.lineWidth=1;ctx.strokeStyle='#ad95a4';ctx.beginPath();ctx.ellipse(p.x,p.y,91,17,tilt,0,Math.PI*2);ctx.stroke();}
  }
  const g=ctx.createLinearGradient(p.x-p.r,p.y-p.r,p.x+p.r,p.y+p.r);
  g.addColorStop(0,p.band);g.addColorStop(.48,p.c);g.addColorStop(1,p.shade);
  ellipse(ctx,'rgba(172,178,220,.08)',p.x,p.y,p.r+6,p.r+6);
  ellipse(ctx,g,p.x,p.y,p.r,p.r);
  ctx.save();ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.clip();
  if(id==='mars') {
    ellipse(ctx,'rgba(102,53,69,.32)',p.x+7,p.y+12,32,9,-.34);
    ellipse(ctx,'rgba(243,186,147,.33)',p.x-12,p.y-9,16,5,-.35);
    ellipse(ctx,'#c78570',p.x+2,p.y+1,5,3);
  } else {
    for(let i=-3;i<=3;i++) {
      ellipse(ctx,i%2===0?p.band:p.shade,p.x-5,p.y+i*p.r/4,p.r*1.15,(id==='jupiter'?3.8:2.2),-.09);
    }
  }
  ctx.restore();
  if(ring) {
    ctx.lineWidth=id==='saturn'?5:1.3;
    ctx.strokeStyle=id==='saturn'?'#c3b7aa':'#9ac2c1';
    ctx.beginPath();ctx.ellipse(p.x,p.y,r1,15,tilt,0,Math.PI);ctx.stroke();
  }
}

function far(ctx: CanvasRenderingContext2D, band:Band) {
  switch(band) {
    case 'snowfield':
      cloud(ctx,30,145,1.15,false); cloud(ctx,162,127,.9,false);
      points(ctx,'#7894a4',[[0,249],[33,221],[70,226],[98,205],[137,228],[177,199],[200,222],[200,340],[0,340]]);
      points(ctx,'#9db2be',[[0,252],[33,221],[66,227],[99,205],[124,224],[99,218],[82,229],[49,232],[20,254]]);
      break;
    case 'mountains':
      cloud(ctx,111,113,1.25,false);
      points(ctx,'#536e8a',[[0,230],[29,154],[53,190],[98,100],[129,176],[146,122],[200,214],[200,340],[0,340]]);
      points(ctx,'#a1b9cb',[[17,182],[29,154],[49,180],[34,175],[31,185],[25,177]]);
      points(ctx,'#c3d1db',[[73,149],[98,100],[122,156],[110,146],[106,154],[98,139],[95,150],[86,142]]);
      points(ctx,'#93adbf',[[135,146],[146,122],[169,164],[151,151],[146,158],[144,145]]);
      break;
    case 'glacier':
      points(ctx,'#4f778e',[[0,193],[35,95],[58,148],[92,114],[121,177],[153,107],[200,195],[200,340],[0,340]]);
      points(ctx,'#afc9d4',[[13,155],[35,95],[59,150],[44,136],[40,141],[32,130],[26,143]]);
      points(ctx,'#9cbbcb',[[139,139],[153,107],[169,139],[158,134],[156,144],[150,132]]);
      cloud(ctx,165,177,1.3,false);
      break;
    case 'clouds':
      for (const [x,y,s] of [[34,126,1.3],[124,153,1.3],[188,119,.95],[18,219,1.2],[166,230,1.15]]) cloud(ctx,x,y,s,true);
      break;
    case 'stars':
      stars(ctx,113,108); cloud(ctx,8,304,1.05,false); cloud(ctx,196,315,1.05,false);
      break;
    case 'aurora':
      stars(ctx,113,104,.9);
      {
        const ribbon=ctx.createLinearGradient(0,62,0,235);
        ribbon.addColorStop(0,'rgba(82,197,166,0)');
        ribbon.addColorStop(.5,'rgba(89,209,170,.33)');
        ribbon.addColorStop(1,'rgba(120,218,184,0)');
        ctx.beginPath();
        ctx.moveTo(-15,125);ctx.bezierCurveTo(58,183,79,59,147,101);ctx.quadraticCurveTo(190,124,216,76);
        ctx.lineTo(216,145);ctx.bezierCurveTo(159,195,155,117,97,157);ctx.quadraticCurveTo(41,219,-15,179);
        ctx.closePath();ctx.fillStyle=ribbon;ctx.fill();
        ctx.beginPath();ctx.moveTo(-12,162);ctx.bezierCurveTo(50,194,76,110,126,128);ctx.quadraticCurveTo(168,151,216,110);
        ctx.lineWidth=1.5;ctx.strokeStyle='rgba(162,229,210,.29)';ctx.stroke();
      }
      break;
    case 'moon':
      stars(ctx,113,130);
      ellipse(ctx,'rgba(166,197,234,.075)',145,112,44,44);
      ellipse(ctx,'rgba(177,202,231,.12)',145,112,34,34);
      ellipse(ctx,'#cbd6e4',145,112,27,27);
      ellipse(ctx,'#b5c4d8',137,103,7,4,-.3);
      ellipse(ctx,'#aabdd4',152,118,10,5,-.55);
      ellipse(ctx,'#b2c3d6',148,98,4,3);
      ellipse(ctx,'#bbc9db',135,126,6,3,-.4);
      break;
    case 'mars': case 'jupiter': case 'saturn': case 'uranus': case 'neptune':
      stars(ctx,113,98,.85); planet(ctx,band); break;
    case 'deep':
      stars(ctx,331,43,.72); break;
    case 'galaxies':
      stars(ctx,133,126,.78);
      for (const [x,y,scale,a] of [[43,90,1,-.35],[153,159,.68,.4],[83,208,.45,-.6]]) {
        ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.scale(scale,scale*.23);
        const tint=ctx.createRadialGradient(0,0,1,0,0,33);
        tint.addColorStop(0,'rgba(244,213,182,.65)');tint.addColorStop(1,'rgba(124,108,174,0)');
        ellipse(ctx,tint,0,0,33,33);ctx.restore();
      }
      break;
    case 'andromeda':
      stars(ctx,113,153);
      ctx.save();
      ctx.translate(109,139);
      ctx.rotate(-.47);
      {
        const glow=ctx.createRadialGradient(0,0,1,0,0,91);
        glow.addColorStop(0,'rgba(230,216,163,.60)');
        glow.addColorStop(.14,'rgba(193,177,168,.41)');
        glow.addColorStop(.53,'rgba(131,123,187,.24)');
        glow.addColorStop(1,'rgba(80,92,163,0)');
        ctx.scale(1,.32);ellipse(ctx,glow,0,0,91,91);
      }
      ctx.restore();
      ctx.save();ctx.translate(109,139);ctx.rotate(-.47);
      for(let arm=0; arm<2; arm++) {
        ctx.beginPath();
        for(let i=0;i<=70;i++) {
          const t=i/70, a=arm*Math.PI+.25+t*4.5, r=6+t*77;
          const x=Math.cos(a)*r, y=Math.sin(a)*r*.3;
          i?ctx.lineTo(x,y):ctx.moveTo(x,y);
        }
        ctx.lineWidth=1.15;ctx.strokeStyle='rgba(170,168,218,.27)';ctx.stroke();
      }
      ellipse(ctx,'rgba(244,222,169,.77)',0,0,5.5,2.5);
      ctx.restore();
      break;
  }
}

function near(ctx: CanvasRenderingContext2D, band:Band) {
  if(band==='snowfield') {
    points(ctx,'#a5bbc4',[[0,287],[29,274],[64,286],[117,257],[175,269],[200,257],[200,340],[0,340]]);
    points(ctx,'#a3bbba',[[0,309],[29,298],[60,308],[101,283],[136,289],[169,276],[200,288],[200,340],[0,340]]);
    points(ctx,'#c9d6d7',[[0,320],[25,310],[62,318],[90,300],[117,305],[153,291],[188,304],[200,297],[200,340],[0,340]]);
    points(ctx,'#839f9f',[[28,326],[36,316],[45,321],[63,319],[60,324],[41,327]]);
    points(ctx,'#8da5a2',[[151,309],[170,301],[177,302],[183,309],[169,307]]);
  }
  if(band==='mountains') {
    points(ctx,'#637d92',[[0,307],[39,256],[71,272],[115,215],[154,247],[177,220],[200,251],[200,340],[0,340]]);
    points(ctx,'#9cb4c3',[[0,308],[39,256],[72,274],[54,270],[41,274],[32,268],[19,286]]);
    points(ctx,'#9fb6c4',[[88,249],[115,215],[150,246],[123,238],[117,247],[110,238]]);
  }
  if(band==='glacier') {
    points(ctx,'#648fa5',[[0,269],[26,244],[58,256],[78,212],[106,225],[124,206],[144,233],[169,217],[200,244],[200,340],[0,340]]);
    points(ctx,'#92c0cf',[[0,272],[25,244],[56,257],[79,212],[106,225],[124,206],[129,229],[118,260],[110,239],[83,261],[75,279],[32,272],[15,290]]);
    points(ctx,'rgba(209,233,237,.55)',[[77,220],[84,229],[75,260],[79,266],[70,278],[72,254]]);
    points(ctx,'#7daac0',[[145,238],[160,235],[170,217],[183,229],[166,250],[164,273],[151,285],[154,254]]);
  }
  if(band==='clouds') {
    cloud(ctx,25,280,1.75,true);cloud(ctx,135,253,1.4,true);cloud(ctx,194,298,1.5,true);
    cloud(ctx,102,322,1.9,true);
  }
  if(band==='stars') {
    cloud(ctx,0,327,1.25,false);cloud(ctx,199,335,1.5,false);
  }
}

type Layers = {sky: Phaser.GameObjects.Image; far: Phaser.GameObjects.Image; near: Phaser.GameObjects.Image; index:number};

export class EndlessScenery {
  private layers: Layers[]=[];
  private movement: Phaser.GameObjects.Graphics;
  private driftingMist: Phaser.GameObjects.Image[]=[];
  private ground?: Phaser.GameObjects.Image;
  public visibleBands: number[]=[];
  constructor(private scene:Phaser.Scene,private width:number,private height:number,private still:boolean) {
    for(let i=0;i<2;i++) {
      const image=(depth:number)=>scene.add.image(0,0,'bg').setOrigin(0).setDepth(depth).setVisible(false);
      this.layers.push({sky:image(-40+i),far:image(-30+i),near:image(-20+i),index:-1});
    }
    if(scene.textures.exists('scenery-nordic-panorama')) {
      this.ground=scene.add.image(0,0,'scenery-nordic-panorama').setOrigin(.5,0)
        .setDepth(-39.5).setTint(0xd6e0f2);
    }
    this.movement=scene.add.graphics().setDepth(-3);
    const key=PREFIX+'moving-mist';
    if(!scene.textures.exists(key)) {
      const mist=scene.textures.createCanvas(key,160,64);
      const ctx=mist.context;
      for (let k=0;k<15;k++){
        const x=17+k*9,y=35+Math.sin(k*.68)*8;
        ctx.save();ctx.translate(x,y);ctx.scale(1,.29+Math.sin(k)*.04);
        const grad=ctx.createRadialGradient(0,0,1,0,0,29);
        grad.addColorStop(0,'rgba(210,231,244,.24)');grad.addColorStop(.5,'rgba(181,210,231,.13)');
        grad.addColorStop(1,'rgba(162,198,227,0)');
        ellipse(ctx,grad,0,0,29,29);ctx.restore();
      }
      mist.refresh();
    }
    for(let i=0;i<4;i++)this.driftingMist.push(scene.add.image(0,0,key).setDepth(-8).setVisible(false));
  }

  private setBand(slot:Layers,index:number,incoming:boolean) {
    if(slot.index===index) return;
    slot.index=index;
    const band=SKY_BANDS[index];
    [slot.sky,slot.far,slot.near].forEach((image,j)=>{
      const key=PREFIX+band.id+'-'+j+(j===0&&incoming?'-edge':'');
      if(!this.scene.textures.exists(key)){
        const texture=this.scene.textures.createCanvas(key,W,H);
        const ctx=texture.context;
        if(j===0){
          const tone=ctx.createLinearGradient(0,0,0,H);
          band.colors.forEach((color,n)=>tone.addColorStop([0,.54,1][n],color));
          ctx.fillStyle=tone;ctx.fillRect(0,0,W,H);
          photograph(this.scene,ctx,band.id);
          if(incoming){
            const edge=ctx.createLinearGradient(0,0,0,H);
            edge.addColorStop(0,'white');
            edge.addColorStop(1/(1+SEAM),'white');
            edge.addColorStop(1,'rgba(255,255,255,0)');
            ctx.globalCompositeOperation='destination-in';
            ctx.fillStyle=edge;ctx.fillRect(0,0,W,H);
            ctx.globalCompositeOperation='source-over';
          }
        } else if(j===1) { if(!photographedPlanet(this.scene,ctx,band.id)) far(ctx,band.id); }
        else near(ctx,band.id);
        texture.refresh();
      }
      image.setTexture(key).setDisplaySize(this.width,this.height);
    });
  }

  paint(height:number,camera:number,time:number) {
    const meters = Math.max(0,height/10);
    const {low,high,mix}=skyAt(meters);
    this.visibleBands=high===low?[low]:[low,high];
    const hasGround=Boolean(this.ground && low<=3);
    const leavingGround=hasGround && high>=4;
    if(this.ground){
      this.ground.setVisible(hasGround);
      if(hasGround){
        const source=this.scene.textures.get('scenery-nordic-panorama').getSourceImage() as HTMLImageElement;
        const tall=this.height*2.65;
        const width=Math.max(this.width,tall*source.width/source.height);
        const handoff=leavingGround&&!this.still?travelOffsets(mix,this.height).sky:0;
        this.ground.setDisplaySize(width,tall)
          .setPosition(this.width*.50,(nordicTravel(meters)-1)*(tall-this.height)+handoff)
          .setAlpha(1);
      }
    }
    this.layers.forEach((slot,k)=>{
      const slotVisible=k===0||low!==high;
      const index=k===0?low:high;
      const travel=this.still?{sky:0,far:0,near:0}:travelOffsets(mix,this.height);
      const entry=!this.still&&k===1?-this.height:0;
      const opacity=this.still?(k===0?1-mix:mix):1;
      if(slotVisible) this.setBand(slot,index,k===1);
      slot.sky.setVisible(slotVisible&&(!hasGround||(k===1&&leavingGround))).setAlpha(k===0?1:opacity);
      slot.sky.setDisplaySize(this.width,this.height*(1+SEAM))
        .setPosition(0,travel.sky+entry);
      const {at,id}=SKY_BANDS[index];
      const offset=this.still?{far:0,near:0}:scenicOffsets(height,camera,at,this.height);
      const scale=id==='andromeda'?1+clamp01((meters-at+270)/650)*.105:1;
      const photographedPlanet=['mars','jupiter','saturn','uranus','neptune'].includes(id);
      const loadedPhoto=this.scene.textures.exists('scenery-'+PHOTOS[id][0]+'-photo');
      const emphasis=hasGround&&index<=3?0:loadedPhoto?(photographedPlanet?.88:id==='moon'||id==='andromeda'?0:id==='aurora'?.25:.26):1;
      slot.far.setVisible(slotVisible&&opacity>0&&emphasis>0).setAlpha(opacity*emphasis)
        .setPosition((1-scale)*this.width/2,travel.far+entry+offset.far+(1-scale)*this.height*.36)
        .setDisplaySize(this.width*scale,this.height*scale);
      slot.near.setVisible(slotVisible&&opacity>0&&(!hasGround||index>3)).setAlpha(opacity*(loadedPhoto?.38:1)).setY(travel.near+entry+offset.near);
    });

    const g=this.movement;
    g.clear();
    const t=this.still?0:time;
    const {snow,clouds}=weatherAt(meters);
    this.driftingMist.forEach((mist,i)=>{
      const width=176+i*28;
      const x=(i*147+t*(.012+i*.0035))%(this.width+width)+(-width/2);
      mist.setVisible(clouds>0).setAlpha(clouds*(.40+i*.095)).setPosition(x,this.height*(.25+i*.168))
        .setDisplaySize(width,this.height*(.14+i*.014));
    });
    if(snow>0) for(let i=0;i<33;i++){
      const drift=t*(.029+(i%5)*.008);
      const y=(i*61+drift)%this.height;
      // Two apparent depths, with the near snow bending a little more in crosswind.
      const x=(i*113+drift*(i%3===0?1.02:.58)+this.width)%this.width;
      g.fillStyle(0xe4f1ff,(i%3===0?.59:.30)*snow);
      g.fillCircle(x,y,i%3===0?1.75:.85);
    }

    const weights=(id:Band)=>(SKY_BANDS[low].id===id?(1-mix):0)+(high!==low&&SKY_BANDS[high].id===id?mix:0);
    const aurora=weights('aurora');
    if(aurora>0){
      for(let j=0;j<2;j++){
        const y=(u:number)=>this.height*(.39+j*.065+Math.sin(u*5.1+t*.00033+j*.75)*.052+Math.cos(u*6.4-t*.00024)*.025);
        g.fillStyle(j?0xa28cfc:0x5bffb4,aurora*(j?.24:.36));
        g.beginPath();g.moveTo(0,y(0));
        for(let i=1;i<=26;i++)g.lineTo(this.width*i/26,y(i/26));
        for(let i=26;i>=0;i--)g.lineTo(this.width*i/26,y(i/26)+this.height*(j?.045:.073));
        g.closePath();g.fillPath();
        for(let k=0;k<46;k++){
          const u=(k+.5)/46;
          const pulse=.5+.5*Math.sin(k*.8+t*.0012+j);
          g.lineStyle(1,j?0xd0a7ff:0x99ffe0,aurora*(.07+pulse*.16));
          g.beginPath();g.moveTo(this.width*u,y(u)+1);
          g.lineTo(this.width*u+Math.sin(u*5+t*.00017)*7,
            y(u)+this.height*(.042+pulse*.047));g.strokePath();
        }
        if(!this.still){const x=(t*.000095+j*.29)%1;g.fillStyle(j?0xd7c2ff:0xbcffe5,aurora*.45);g.fillEllipse(x*this.width,y(x)+3,35,4);}
      }
    }
    const touring=clamp01((meters-540)/170) * clamp01((5050-meters)/350);
    if(touring>0) for (let i=0;i<11;i++){
      const tick=t*(.014+(i%4)*.006);
      const x=(i*101.1+(i%2?tick*.32:-tick*.22)%this.width+this.width)%this.width;
      const y=(i*53+tick)%this.height;
      g.lineStyle(1, i%3===0?0xe7d7fb:0xb2d6fd, touring*(.11+(i%3)*.055));
      g.beginPath();g.moveTo(x,y);g.lineTo(x+(i%2?1:-1),y+(this.still?1:5+i%5));g.strokePath();
    }
    const jupiter=weights('jupiter');
    if(jupiter>0&&!this.scene.textures.exists('scenery-planet-photo')){
      const x=this.width*(.75+Math.sin(t*.0005)*.037);
      const y=this.height*.475+Math.sin(t*.001)*2+(this.still?0:scenicOffsets(height,camera,1080,this.height).far);
      g.fillStyle(0x875568,jupiter*.83);g.fillEllipse(x,y,this.width*.105,this.height*.023);
      g.fillStyle(0xe1a389,jupiter*.86);g.fillEllipse(x+Math.sin(t*.002)*3,y,this.width*.065,this.height*.013);
    }
  }
}
