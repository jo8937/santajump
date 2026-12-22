import {ChallengeScenery} from './challengeScenery';
import {AtmosphereVfx} from './atmosphereVfx';
import {SKY_BANDS, skyAt, weatherAt, clamp01, scenicOffsets, travelOffsets, nordicTravel} from '../endless/skyBands';

type Band = typeof SKY_BANDS[number]['id'];
type Point = readonly [number, number];
const W = 200, H = 340;
const PREFIX = 'scenery-photo-v4-';
const SEAM = .035;
const ORBIT_SEAM = .235;
const orbitFrom = (band:Band) => band==='moon'||band==='mars';
const orbitTo = (band:Band) => band==='mars'||band==='jupiter';
const seamFor = (band:Band, incoming:boolean) => incoming&&orbitTo(band)?ORBIT_SEAM:SEAM;

function aerialWash(ctx:CanvasRenderingContext2D,band:Band){
  // Only terrestrial background photos are subject to aerial perspective.
  if(band!=='snowfield'&&band!=='mountains'&&band!=='glacier'&&band!=='clouds') return;
  const tint=ctx.createLinearGradient(0,0,0,H);
  tint.addColorStop(0,'rgba(133,171,203,.16)');
  tint.addColorStop(.57,'rgba(133,171,203,.10)');
  tint.addColorStop(1,'rgba(104,133,171,0)');
  ctx.fillStyle=tint;ctx.fillRect(0,0,W,H);
}

function makeOrbitalBridge(scene:Phaser.Scene){
  const key=PREFIX+'orbital-bridge';
  if(scene.textures.exists(key)) return key;
  const texture=scene.textures.createCanvas(key,W,120),ctx=texture.context;
  // The strip's shared night-sky tone is only visible while changing
  // zones. Once settled, the undimmed photo has no added haze or vignette.
  const bridge=ctx.createLinearGradient(0,0,0,120);
  for(const [p,a] of [[0,0],[.18,.11],[.4,.51],[.52,.68],[.7,.39],[.87,.12],[1,0]]){
    bridge.addColorStop(p,`rgba(18,29,55,${a})`);
  }
  ctx.fillStyle=bridge;ctx.fillRect(0,0,W,120);
  for(let i=0;i<42;i++){
    const x=(19+i*71)%W,y=9+(i*37)%102;
    const alpha=.42*Math.sin(Math.PI*y/120);
    ellipse(ctx,`rgba(184,207,244,${alpha})`,x,y,i%6===0?.75:.39,i%6===0?.75:.39);
  }
  texture.refresh();
  return key;
}

const PHOTOS: Partial<Record<Band,[sheet:'earth'|'space',tile:number,weight:number]>> = {
  snowfield:['earth',0,.94], mountains:['earth',1,.93], glacier:['earth',2,.91],
  // The aurora atlas is used only by AtmosphereVfx, never by the sky backdrop.
  clouds:['earth',3,.94],
  moon:['space',1,.9], mars:['space',2,.53], jupiter:['space',2,.61],
  saturn:['space',2,.59], uranus:['space',2,.59], neptune:['space',2,.55],
  deep:['space',2,.72], galaxies:['space',2,.69], andromeda:['space',3,.88], 'andromeda-core':['space',3,.93],
  'andromeda-rift':['space',3,.90], 'last-orbit':['space',3,.86],
};

function photograph(scene:Phaser.Scene,ctx:CanvasRenderingContext2D,band:Band){
  const asset=PHOTOS[band];
  if(!asset) return;
  const [sheet,tile,weight]=asset;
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
    case 'aurora': stars(ctx,113,104,.64); break;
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
    case 'andromeda': case 'andromeda-core': case 'andromeda-rift': case 'last-orbit':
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
}

type Layers = {sky: Phaser.GameObjects.Image; far: Phaser.GameObjects.Image; near: Phaser.GameObjects.Image; index:number};

export class EndlessScenery {
  private layers: Layers[]=[];
  private challenge:ChallengeScenery;
  private vfx: AtmosphereVfx;
  private driftingMist: Phaser.GameObjects.Image[]=[];
  private ground?: Phaser.GameObjects.Image;
  private terrainHaze?: Phaser.GameObjects.Image;
  private orbitalBridge?: Phaser.GameObjects.Image;
  public visibleBands: number[]=[];
  constructor(private scene:Phaser.Scene,private width:number,private height:number,private still:boolean) {
    this.challenge=new ChallengeScenery(scene,width,height,still);
    for(let i=0;i<2;i++) {
      const image=(depth:number)=>scene.add.image(0,0,'bg').setOrigin(0).setDepth(depth).setVisible(false);
      this.layers.push({sky:image(-40+i),far:image(-30+i),near:image(-20+i),index:-1});
    }
    if(scene.textures.exists('scenery-nordic-panorama')) {
      this.ground=scene.add.image(0,0,'scenery-nordic-panorama').setOrigin(.5,0)
        .setDepth(-39.5).setTint(0xd6e0f2);
      const hazeKey=PREFIX+'distance-haze';
      if(!scene.textures.exists(hazeKey)){
        const tex=scene.textures.createCanvas(hazeKey,4,128), ctx=tex.context;
        const mist=ctx.createLinearGradient(0,0,0,128);
        mist.addColorStop(0,'rgba(117,160,213,.245)');
        mist.addColorStop(.53,'rgba(114,155,206,.17)');
        mist.addColorStop(.81,'rgba(121,162,207,.085)');
        mist.addColorStop(1,'rgba(131,175,214,.015)');
        ctx.fillStyle=mist;ctx.fillRect(0,0,4,128);tex.refresh();
      }
      this.terrainHaze=scene.add.image(0,0,hazeKey).setOrigin(.5,0).setDepth(-39.45);
    }
    if(!still) this.orbitalBridge=scene.add.image(0,0,makeOrbitalBridge(scene))
      .setOrigin(0,.5).setDepth(-38.9).setVisible(false);
    this.vfx = new AtmosphereVfx(scene,width,height,still);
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
      const feather=j===0&&incoming&&!this.still;
      const key=PREFIX+band.id+'-'+j+(feather?'-edge':'');
      if(!this.scene.textures.exists(key)){
        const seam=seamFor(band.id,feather);
        const canvasH=Math.round(H*(1+seam)/(1+SEAM));
        const texture=this.scene.textures.createCanvas(key,W,canvasH);
        const ctx=texture.context;
        if(j===0){
          const tone=ctx.createLinearGradient(0,0,0,H);
          band.colors.forEach((color,n)=>tone.addColorStop([0,.54,1][n],color));
          ctx.fillStyle=tone;ctx.fillRect(0,0,W,H);
          photograph(this.scene,ctx,band.id);
          aerialWash(ctx,band.id);
          if(feather){
            // Extend into the feather rather than scaling the visible
            // photograph. The view must not jump when this slot becomes
            // the outgoing sky. Mirrored pixels only live below its crop.
            const extra=canvasH-H;
            if(extra>0){
              const tail=ctx.getImageData(0,H-extra,W,extra);
              const flipped=ctx.createImageData(W,extra);
              for(let y=0;y<extra;y++){
                const row=(extra-y-1)*W*4;
                flipped.data.set(tail.data.subarray(row,row+W*4),y*W*4);
              }
              ctx.putImageData(flipped,0,H);
            }
            const edge=ctx.createLinearGradient(0,0,0,canvasH);
            const start=H/(1+SEAM)/canvasH;
            edge.addColorStop(0,'white');
            edge.addColorStop(start,'white');
            for(let i=1;i<=5;i++){
              const t=i/5,remaining=1-t*t*(3-2*t);
              edge.addColorStop(start+(1-start)*t,`rgba(255,255,255,${remaining})`);
            }
            ctx.globalCompositeOperation='destination-in';
            ctx.fillStyle=edge;ctx.fillRect(0,0,W,canvasH);
            ctx.globalCompositeOperation='source-over';
          }
        } else if(j===1) { if(!photographedPlanet(this.scene,ctx,band.id)) far(ctx,band.id); }
        else near(ctx,band.id);
        texture.refresh();
      }
      image.setTexture(key).setDisplaySize(this.width,this.height);
    });
  }

  paint(height:number,camera:number,time:number,challenge=false,practiceAt?:number) {
    const meters = Math.max(0,height/10);
    this.challenge.paint(challenge,meters,time,practiceAt);
    const {low,high,mix}=skyAt(meters);
    this.visibleBands=high===low?[low]:[low,high];
    const hasGround=Boolean(this.ground && low<=2);
    const leavingGround=hasGround && high>=3;
    if(this.ground){
      this.ground.setVisible(hasGround);
      this.terrainHaze?.setVisible(hasGround);
      if(hasGround){
        const source=this.scene.textures.get('scenery-nordic-panorama').getSourceImage() as HTMLImageElement;
        const tall=this.height*2.76;
        const width=Math.max(this.width,tall*source.width/source.height);
        const handoff=leavingGround&&!this.still?travelOffsets(mix,this.height).sky:0;
        this.ground.setDisplaySize(width,tall)
          .setPosition(this.width*.50,(nordicTravel(meters)-1)*(tall-this.height)+handoff)
          .setAlpha(1);
        this.terrainHaze?.setDisplaySize(width,tall).setPosition(this.ground.x,this.ground.y);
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
      const {at,id}=SKY_BANDS[index];
      slot.sky.setDisplaySize(this.width,this.height*(this.still?1:(1+SEAM)*slot.sky.frame.height/H))
        .setPosition(0,travel.sky+entry);
      const offset=this.still?{far:0,near:0}:scenicOffsets(height,camera,at,this.height);
      const galaxyCore=id.startsWith('andromeda')||id==='last-orbit';
      const scale=galaxyCore?1+clamp01((meters-at+270)/650)*.105:1;
      const photographedPlanet=['mars','jupiter','saturn','uranus','neptune'].includes(id);
      const photo=PHOTOS[id];
      const loadedPhoto=!!photo&&this.scene.textures.exists('scenery-'+photo[0]+'-photo');
      const emphasis=hasGround&&index<=2?0:loadedPhoto?(photographedPlanet?.88:id==='moon'||galaxyCore?0:.26):1;
      slot.far.setVisible(slotVisible&&opacity>0&&emphasis>0).setAlpha(opacity*emphasis)
        .setPosition((1-scale)*this.width/2,travel.far+entry+offset.far+(1-scale)*this.height*.36)
        .setDisplaySize(this.width*scale,this.height*scale);
      slot.near.setVisible(slotVisible&&opacity>0&&(!hasGround||index>2)).setAlpha(opacity*(loadedPhoto?.38:1)).setY(travel.near+entry+offset.near);
    });

    // The matched star strip moves with the spatial overlap (not a
    // full-screen cross-fade or a permanent fog over the planets).
    const orbitalHandoff=low!==high&&orbitFrom(SKY_BANDS[low].id)&&orbitTo(SKY_BANDS[high].id);
    this.orbitalBridge?.setVisible(orbitalHandoff)
      .setDisplaySize(this.width,this.height*.51)
      .setPosition(0,(mix+ORBIT_SEAM*.46)*this.height)
      .setAlpha(orbitalHandoff?Math.sin(Math.PI*mix)**.6:0);
    const t=this.still?0:time;
    const {clouds}=weatherAt(meters);
    this.driftingMist.forEach((mist,i)=>{
      const width=176+i*28;
      const x=(i*147+t*(.006+i*.0017))%(this.width+width)+(-width/2);
      mist.setVisible(clouds>0).setAlpha(clouds*(.52+i*.09)).setPosition(x,this.height*(.25+i*.168))
        .setDisplaySize(width,this.height*(.14+i*.014));
    });
    this.vfx.paint(meters,time);
  }
}
