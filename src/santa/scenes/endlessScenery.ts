import {SKY_BANDS, skyAt} from '../endless/skyBands';

type Band = typeof SKY_BANDS[number]['id'];
type Point = readonly [number, number];
const W = 200, H = 340;
const PREFIX = 'scenery-v1-';

function points(ctx: CanvasRenderingContext2D, color: string, vertices: readonly Point[]) {
  ctx.fillStyle = color;
  ctx.beginPath();
  vertices.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.closePath();
  ctx.fill();
}

function ellipse(ctx: CanvasRenderingContext2D, color: string, x:number,y:number,rx:number,ry:number,angle=0) {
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

type Layers = {sky: Phaser.GameObjects.Image; far: Phaser.GameObjects.Image; near: Phaser.GameObjects.Image};

export class EndlessScenery {
  private layers: Layers[]=[];
  private snow: Phaser.GameObjects.Graphics;
  constructor(private scene:Phaser.Scene,private width:number,private height:number,private still:boolean) {
    for(const [i,b] of SKY_BANDS.entries()) {
      const textures = ['sky','far','near'].map((part,j) => {
        const key=PREFIX + b.id + '-' + part;
        if(!scene.textures.exists(key)) {
          const texture=scene.textures.createCanvas(key,W,H);
          const ctx=texture.context;
          if(j===0) {
            const tone=ctx.createLinearGradient(0,0,0,H);
            b.colors.forEach((color,n)=>tone.addColorStop([0,.54,1][n],color));
            ctx.fillStyle=tone;ctx.fillRect(0,0,W,H);
          } else if(j===1) far(ctx,b.id);
          else near(ctx,b.id);
          texture.refresh();
        }
        return scene.add.image(0,0,key).setOrigin(0).setDisplaySize(width,height)
          .setDepth(-40+j*9+i).setVisible(false);
      });
      this.layers.push({sky:textures[0],far:textures[1],near:textures[2]});
    }
    this.snow=scene.add.graphics().setDepth(-3);
  }

  paint(height:number,camera:number,time:number) {
    const meters = Math.max(0,height/10);
    const {low,high,mix}=skyAt(meters);
    for(const [i,{sky,far,near}] of this.layers.entries()) {
      const opacity=i===high&&high!==low?mix:i===low?1-mix:0;
      sky.setVisible(i===low||opacity>0).setAlpha(i===low?1:opacity);
      const shift=Math.min(1,Math.max(0,(camera/10-SKY_BANDS[i].at+57)/105));
      far.setVisible(opacity>0).setAlpha(opacity).setY(this.still?0:shift*22);
      near.setVisible(opacity>0).setAlpha(opacity).setY(this.still?0:shift*52);
    }
    this.snow.clear();
    const density=Math.max(0,1-Math.abs(meters-155)/108);
    if(density===0) return;
    for(let i=0;i<19;i++) {
      const drift=this.still?0:time*(.015+(i%5)*.004);
      const y=((i*61+drift)%this.height);
      const x=(i*113+Math.sin(i+drift*.012)*8+this.width)%this.width;
      this.snow.fillStyle(0xe4f1ff,(i%3===0?.52:.29)*density);
      this.snow.fillCircle(x,y,i%4===0?1.4:.85);
    }
  }
}
