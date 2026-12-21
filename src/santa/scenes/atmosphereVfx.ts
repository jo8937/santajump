import {auroraMotion,clamp01,weatherAt} from '../endless/skyBands';

type Emitter = Phaser.GameObjects.Particles.ParticleEmitter;
const KEY = 'santajump-atmo-';
const ticks = (x:number) => ({min:-x,max:x});

export function spaceVfxAt(m:number){
  const aurora=clamp01((m-1510)/205)*clamp01((2000-m)/154);
  const orbit=clamp01((m-1930)/205)*clamp01((4490-m)/305);
  const galactic=clamp01((m-4550)/390)*clamp01((5650-m)/155);
  return {aurora, orbit, galactic};
}

export class AtmosphereVfx {
  private snow:Emitter;
  private wind:Emitter;
  private embers:Emitter;
  private travel:Emitter;
  private staticSnow:Phaser.GameObjects.Graphics;
  private curtain?:Phaser.GameObjects.Image;
  private curtainEcho?:Phaser.GameObjects.Image;
  private last=0;
  private carry={snow:0,wind:0,embers:0,travel:0};
  private primed=false;
  private seed=4019;
  constructor(scene:Phaser.Scene,private width:number,private height:number,private still:boolean){
    for(const [name,w,h] of [['soft',24,24],['spark',18,18],['trail',12,76]] as const) {
      if(scene.textures.exists(KEY+name))continue;
      const t=scene.textures.createCanvas(KEY+name,w,h),c=t.context;
      if(name==='trail'){
        const g=c.createLinearGradient(0,0,0,h);
        g.addColorStop(0,'rgba(205,224,255,0)');
        g.addColorStop(.7,'rgba(208,230,255,.39)');
        g.addColorStop(1,'rgba(243,246,255,.9)');
        c.strokeStyle=g;c.lineWidth=2.5;
        c.beginPath();c.moveTo(w*.76,0);c.lineTo(w*.24,h);c.stroke();
      }else{
        const g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w*.5);
        g.addColorStop(0,'rgba(255,255,255,.96)');
        g.addColorStop(.19,'rgba(241,250,255,.74)');
        g.addColorStop(.55,'rgba(206,232,255,.30)');
        g.addColorStop(1,'rgba(206,232,255,0)');
        c.fillStyle=g;c.fillRect(0,0,w,h);
      }
      t.refresh();
    }
    const particles=(key:string,config:Phaser.Types.GameObjects.Particles.ParticleEmitterConfig)=>
      scene.add.particles(0,0,KEY+key,{emitting:false,...config}).setDepth(-4);
    this.snow=particles('soft',{maxAliveParticles:54,lifespan:{min:2900,max:4800},
      speedX:ticks(10),speedY:{min:34,max:68},alpha:{start:.8,end:.14},
      scale:{min:.08,max:.24},tint:[0xffffff,0xd9ebff,0xbdd6fc]});
    this.wind=particles('soft',{maxAliveParticles:84,lifespan:{min:900,max:1850},
      speedX:{min:95,max:240},speedY:{min:86,max:193},alpha:{start:.8,end:.15},
      scaleX:{min:.13,max:.40},scaleY:{min:.055,max:.135},rotate:26,
      tint:[0xffffff,0xd8eaff,0xa2bff8]});
    this.embers=particles('spark',{maxAliveParticles:38,lifespan:{min:1500,max:3600},
      speedX:ticks(16),speedY:{min:-36,max:-12},scale:{start:.10,end:.43},
      alpha:{start:.44,end:0},tint:[0x7bf6ae,0xa6ffd9,0xaaa8ff]});
    this.travel=particles('trail',{maxAliveParticles:28,lifespan:{min:480,max:1190},
      speedX:{min:-19,max:65},speedY:{min:130,max:298},rotate:{min:-12,max:23},
      scale:{start:.21,end:.49},alpha:{start:.38,end:0},
      tint:[0xafe1ff,0x9bafff,0xffd5bf]});
    this.embers.setBlendMode(Phaser.BlendModes.ADD);
    this.travel.setBlendMode(Phaser.BlendModes.ADD);
    this.staticSnow=scene.add.graphics().setDepth(-4);

    const texture='scenery-space-photo',glow=KEY+'curtain';
    if(scene.textures.exists(texture)){
      if(!scene.textures.exists(glow)) {
        const t=scene.textures.createCanvas(glow,210,330),ctx=t.context;
        const img=scene.textures.get(texture).getSourceImage() as HTMLImageElement;
        // Isolate green and violet light from the atlas. The backdrop uses no
        // aurora photograph: every colored curtain lives in this effect.
        ctx.drawImage(img,3,3,img.width/2-6,img.height/2-6,0,0,210,330);
        const im=ctx.getImageData(0,0,210,330),p=im.data;
        for(let i=0;i<p.length;i+=4){
          const y=Math.floor(i/4/210)/330;
          const green=clamp01((p[i+1]-Math.max(p[i]+7,p[i+2]-15))/91);
          const violet=clamp01((p[i+2]-p[i+1]-28)/78)*clamp01((p[i]-25)/58);
          p[i+3]=255*Math.max(green,violet*.65)*clamp01((.69-y)/.27);
        }
        ctx.putImageData(im,0,0);
        t.refresh();
      }
      this.curtain=scene.add.image(width/2,0,glow).setOrigin(.5,0)
        .setDepth(-10).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
      if(!still) this.curtainEcho=scene.add.image(width/2,0,glow).setOrigin(.5,0)
        .setDepth(-11).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    }
  }
  private rand(){
    this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;
    return this.seed/4294967296;
  }
  paint(m:number,time:number){
    const {snow,wind}=weatherAt(m);
    const {aurora,orbit,galactic}=spaceVfxAt(m);
    const elapsed=this.last?Math.min(42,Math.max(0,time-this.last)):16;
    this.last=time;
    if(this.curtain){
      const motion=auroraMotion(time,this.still);
      this.curtain.setVisible(aurora>.005).setDisplaySize(this.width*motion.spread,this.height*motion.depth)
        .setPosition(this.width*(.5+motion.x),this.height*(-.045+motion.y))
        .setRotation(motion.tilt).setAlpha(aurora*motion.glow);
      this.curtainEcho?.setVisible(aurora>.005).setDisplaySize(this.width*1.22,this.height*1.12)
        .setPosition(this.width*(.5+motion.echoX),this.height*(-.057+motion.echoY))
        .setRotation(motion.echoTilt).setAlpha(aurora*motion.echoGlow);
    }
    this.staticSnow.clear();
    if(this.still){
      if(snow>.005){
        const amount=Math.ceil(21*snow);
        for(let i=0;i<amount;i++)this.staticSnow.fillStyle(0xe4f1ff,.36)
          .fillCircle((i*113+39)%this.width,(i*83+21)%this.height,1.05+i%2*.65);
      }
      return;
    }
    if(!this.primed&&snow>.005){
      this.primed=true;
      for(let i=0;i<15;i++)this.snow.emitParticleAt(this.rand()*this.width,this.rand()*this.height,1);
    }
    const emit=(key:keyof typeof this.carry,emitter:Emitter,rate:number,spawn:()=>[number,number])=>{
      if(rate<=0){
        this.carry[key]=0;
        if(emitter.getAliveParticleCount()) emitter.killAll();
        return;
      }
      this.carry[key]+=rate*elapsed/1000;
      while(this.carry[key]>=1){const [x,y]=spawn();emitter.emitParticleAt(x,y,1);this.carry[key]-=1;}
    };
    emit('snow',this.snow,snow*(11+9*(1-wind)),()=>[this.rand()*this.width,-10]);
    emit('wind',this.wind,snow*wind*49,()=>[-38+this.rand()*(this.width*.96),-30+this.rand()*this.height*.50]);
    emit('embers',this.embers,aurora*12,()=>[this.rand()*this.width,this.height*(.24+this.rand()*.44)]);
    emit('travel',this.travel,(orbit*.52+galactic)*15,()=>[this.rand()*this.width,this.rand()*this.height*.72]);
  }
}
