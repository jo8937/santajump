import {tr,uiFont,currentLanguage} from '../endless/i18n.ts';
import type {SKY_BANDS} from '../endless/skyBands';

type Stage=(typeof SKY_BANDS)[number];
type PhotoKey='scenery-nordic-panorama'|'scenery-earth-photo'|'scenery-space-photo'|'scenery-planet-photo';
type Panel={source:PhotoKey;rect:readonly [number,number,number,number];accent:string;contain?:boolean;index:number};
const EARTH='scenery-earth-photo', SPACE='scenery-space-photo', PLANET='scenery-planet-photo';
const W=216, H=52, ART_W=64, SPLIT=77, SCALE=2;
const TILE_STAMPS:Record<Stage['id'],Panel>={
  snowfield:{source:'scenery-nordic-panorama',rect:[.025,.838,.95,.154],accent:'#f6d7a1',index:1},
  mountains:{source:EARTH,rect:[.51,.255,.48,.242],accent:'#cdeaff',index:2},
  glacier:{source:EARTH,rect:[.01,.707,.48,.281],accent:'#a9ebfa',index:3},
  clouds:{source:EARTH,rect:[.51,.557,.48,.391],accent:'#b4c9ff',index:4},
  aurora:{source:SPACE,rect:[.005,.005,.487,.295],accent:'#a3fbd4',index:5},
  moon:{source:SPACE,rect:[.53,.008,.46,.179],accent:'#d9e5ff',index:6},
  mars:{source:PLANET,rect:[0,0,1/3,.5],accent:'#ffbe9d',contain:true,index:7},
  jupiter:{source:PLANET,rect:[1/3,0,1/3,.5],accent:'#f3d7b6',contain:true,index:8},
  saturn:{source:PLANET,rect:[2/3,0,1/3,.5],accent:'#fbe5ae',contain:true,index:9},
  uranus:{source:PLANET,rect:[0,.5,1/3,.5],accent:'#b6f5e5',contain:true,index:10},
  neptune:{source:PLANET,rect:[1/3,.5,1/3,.5],accent:'#b6ceff',contain:true,index:11},
  deep:{source:SPACE,rect:[.015,.68,.455,.247],accent:'#ccd9ff',index:12},
  galaxies:{source:SPACE,rect:[.008,.507,.476,.161],accent:'#d6bbff',index:13},
  andromeda:{source:SPACE,rect:[.508,.506,.485,.233],accent:'#f6c5ff',index:14},
  'andromeda-core':{source:SPACE,rect:[.614,.591,.275,.151],accent:'#ffd98c',index:15},
  'andromeda-rift':{source:SPACE,rect:[.515,.581,.25,.152],accent:'#e1a3ff',index:16},
  'last-orbit':{source:SPACE,rect:[.682,.595,.242,.133],accent:'#ffcc8c',index:17},
};
const COUNT=Object.keys(TILE_STAMPS).length;
const keyOf=(id:Stage['id'])=>'travel-stamp-v1-'+id;

function roundedPath(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number){
  // Arc paths work on older mobile Safari without Canvas roundRect.
  ctx.beginPath();
  ctx.moveTo(x+r,y);
  ctx.arcTo(x+w,y,x+w,y+h,r);
  ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r);
  ctx.arcTo(x,y,x+w,y,r);
  ctx.closePath();
}

function stampTexture(scene:Phaser.Scene,stage:Stage){
  const key=keyOf(stage.id);
  if(scene.textures.exists(key)) return key;
  const panel=TILE_STAMPS[stage.id];
  const t=scene.textures.createCanvas(key,W*SCALE,H*SCALE), ctx=t.context;
  ctx.scale(SCALE,SCALE);
  roundedPath(ctx,1,1,W-2,H-2,9);
  ctx.save();ctx.clip();
  const base=ctx.createLinearGradient(0,0,W,H);
  base.addColorStop(0,'#202d49');base.addColorStop(.43,'#101a32');base.addColorStop(1,'#0f152e');
  ctx.fillStyle=base;ctx.fillRect(0,0,W,H);

  const dx=7,dy=7,dw=ART_W,dh=H-14;
  ctx.save();
  roundedPath(ctx,dx,dy,dw,dh,5);ctx.clip();
  ctx.fillStyle=stage.colors[1];ctx.fillRect(dx,dy,dw,dh);
  if(scene.textures.exists(panel.source)){
    const photo=scene.textures.get(panel.source).getSourceImage() as HTMLImageElement;
    const [u,v,rw,rh]=panel.rect;
    const sx=u*photo.width,sy=v*photo.height, sw=rw*photo.width,sh=rh*photo.height;
    if(panel.contain) {
      const sky=ctx.createLinearGradient(dx,dy,dx+dw,dy+dh);
      sky.addColorStop(0,stage.colors[0]);sky.addColorStop(1,'#071124');
      ctx.fillStyle=sky;ctx.fillRect(dx,dy,dw,dh);
      ctx.globalCompositeOperation='screen';
      const s=Math.min(dw/sw,dh/sh)*1.05;
      ctx.drawImage(photo,sx,sy,sw,sh,dx+(dw-sw*s)/2,dy+(dh-sh*s)/2,sw*s,sh*s);
      ctx.globalCompositeOperation='source-over';
    }else{
      const s=Math.max(dw/sw,dh/sh),cw=dw/s,ch=dh/s;
      ctx.drawImage(photo,sx+(sw-cw)/2,sy+(sh-ch)/2,cw,ch,dx,dy,dw,dh);
    }
  }
  const vignette=ctx.createLinearGradient(dx,dy,dx,dy+dh);
  vignette.addColorStop(0,'rgba(6,13,31,.02)');vignette.addColorStop(.76,'rgba(6,13,31,.04)');
  vignette.addColorStop(1,'rgba(6,13,31,.44)');
  ctx.fillStyle=vignette;ctx.fillRect(dx,dy,dw,dh);
  ctx.restore();

  // Dashed perforations separate the scene photo from the readable text.
  ctx.strokeStyle=panel.accent;ctx.globalAlpha=.35;
  ctx.lineWidth=.8;ctx.setLineDash([1.6,2.6]);ctx.beginPath();
  ctx.moveTo(SPLIT,9);ctx.lineTo(SPLIT,H-9);ctx.stroke();ctx.setLineDash([]);
  ctx.globalAlpha=.75;ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(SPLIT+9,H-5);ctx.lineTo(SPLIT+47,H-5);ctx.stroke();
  ctx.globalAlpha=.17;
  ctx.beginPath();ctx.moveTo(SPLIT+47,H-5);ctx.lineTo(W-12,H-5);ctx.stroke();
  ctx.restore();

  ctx.strokeStyle=panel.accent;ctx.globalAlpha=.57;ctx.lineWidth=1;
  roundedPath(ctx,1,1,W-2,H-2,9);ctx.stroke();
  t.refresh();
  return key;
}

const clamp=(x:number)=>Math.max(0,Math.min(1,x));
export function travelStampMotion(elapsed:number,still:boolean) {
  const enter=clamp(elapsed/220), exit=clamp((elapsed-1540)/400);
  const ease=1-(1-enter)**3;
  return {
    visible:elapsed>=0&&elapsed<1940,
    x:still?0:-32*(1-ease)+17*exit*exit,
    y:still?0:-6*(1-ease)-3*exit,
    alpha:Math.min(1,still?clamp(elapsed/90):.25+.75*ease)*(1-exit*exit),
    light:still?0:Math.sin(Math.PI*clamp(elapsed/640))*.62,
  };
}

export class StageStamp {
  readonly title:Phaser.GameObjects.Text;
  readonly card:Phaser.GameObjects.Container;
  private readonly eyebrow:Phaser.GameObjects.Text;
  private readonly panel:Phaser.GameObjects.Image;
  private readonly shine:Phaser.GameObjects.Graphics;
  private shownAt:number|undefined;
  private hue=0xffffff;

  constructor(scene:Phaser.Scene,private readonly width:number,private readonly still:boolean){
    this.panel=scene.add.image(-W/2,-H/2,'__WHITE').setOrigin(0).setDisplaySize(W,H);
    const left=SPLIT+9-W/2;
    this.eyebrow=scene.add.text(left,-H/2+7,'',{
      fontFamily:uiFont(),fontSize:'9px',fontStyle:'700',color:'#e4e9ff',
    });
    this.eyebrow.setLetterSpacing(.85);
    this.title=scene.add.text(left,-H/2+19,'',{
      fontFamily:currentLanguage()==='en'?'Georgia, serif':uiFont(),fontSize:'18px',fontStyle:'bold',color:'#fbfbfb',
    });
    this.shine=scene.add.graphics();
    this.card=scene.add.container(width/2-15,116,[this.panel,this.eyebrow,this.title,this.shine])
      .setName('endless-travel-stamp').setDepth(5).setVisible(false);
  }

  show(zone:Stage,now:number){
    const style=TILE_STAMPS[zone.id];
    this.panel.clearTint().setTexture(stampTexture(this.card.scene,zone)).setDisplaySize(W,H);
    this.eyebrow.setText(String(style.index).padStart(2,'0')+' / '+COUNT+'   ·   '+zone.at.toLocaleString('en-US')+' m')
      .setColor(style.accent);
    this.title.setText(tr(zone.title)).setScale(1).setVisible(true);
    if(this.title.width>W-SPLIT-18) this.title.setScale((W-SPLIT-18)/this.title.width,1);
    this.hue=Number('0x'+style.accent.slice(1));
    this.shownAt=now;
    this.paint(now);
  }

  showStellar(zone:{name:string;at:number;color:number},now:number){
    this.panel.setTexture('__WHITE').setDisplaySize(W,H).setTint(0x242b4d);
    this.eyebrow.setText('✦  '+zone.at.toLocaleString('en-US')+' m').setColor('#'+zone.color.toString(16));
    this.title.setText(tr(zone.name)).setScale(1).setVisible(true);
    if(this.title.width>W-SPLIT-18) this.title.setScale((W-SPLIT-18)/this.title.width,1);
    this.hue=zone.color;
    this.shownAt=now;
    this.paint(now);
  }

  paint(now:number){
    if(this.shownAt===undefined)return;
    const elapsed=now-this.shownAt,{visible,x,y,alpha,light}=travelStampMotion(elapsed,this.still);
    this.card.setVisible(visible).setPosition(this.width/2-15+x,116+y).setAlpha(alpha);
    this.shine.clear();
    if(light>0){
      const x=-W/2+12+clamp(elapsed/640)*(W-64);
      this.shine.lineStyle(1,this.hue,light).lineBetween(x,-H/2+1.5,x+37,-H/2+1.5);
    }
  }

  hide(){
    this.shownAt=undefined;
    this.card.setVisible(false);
  }
}
