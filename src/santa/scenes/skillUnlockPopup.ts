import {tr,uiFont} from '../endless/i18n.ts';
// A short, non-interactive arcade callout. All coordinates are HUD-space;
// world motion, score, input and camera are deliberately untouched.
const POP_MS=1230;
const clamp=(value:number)=>Math.max(0,Math.min(1,value));
export function skillPopupMotion(elapsed:number,still:boolean){
  const enter=clamp(elapsed/150), settle=clamp((elapsed-150)/130);
  const exit=clamp((elapsed-890)/(POP_MS-890));
  const ease=1-(1-enter)**3;
  return {
    visible:elapsed>=0&&elapsed<POP_MS,
    x:still?0:-86*(1-ease)+85*exit*exit,
    y:still?0:5*(1-ease)-9*exit*exit,
    scale:still?1:(enter<1?.72+.42*ease:1+.14*(1-settle))*(1-.12*exit),
    alpha:clamp(elapsed/90)*(1-exit**1.5),
    burst:still?0:Math.sin(Math.PI*clamp(elapsed/390)),
  };
}
export class SkillUnlockPopup {
  readonly card:Phaser.GameObjects.Container;
  readonly title:Phaser.GameObjects.Text;
  readonly eyebrow:Phaser.GameObjects.Text;
  private readonly accents:Phaser.GameObjects.Graphics;
  private readonly baseY:number;
  private readonly centerX:number;
  private shownAt:number|undefined;
  private hue=0xffffff;
  private readonly still:boolean;
  constructor(scene:Phaser.Scene,width:number,height:number,still:boolean){
    this.still=still;
    this.centerX=width/2;
    this.baseY=Math.min(208,Math.max(178,height*.26));
    this.accents=scene.add.graphics();
    this.eyebrow=scene.add.text(0,-22,tr('SKILL UNLOCKED!'),{
      fontFamily:uiFont(),fontSize:'12px',fontStyle:'bold italic',
      color:'#fff2a6',stroke:'#111a35',strokeThickness:3,
    }).setOrigin(.5);
    this.eyebrow.setLetterSpacing(1.25);
    this.title=scene.add.text(0,4,'',{
      fontFamily:uiFont(),fontSize:'28px',fontStyle:'bold italic',
      color:'#ffffff',stroke:'#111a35',strokeThickness:4,
      shadow:{offsetX:2,offsetY:3,color:'#111a35',stroke:true,fill:true},
    }).setOrigin(.5);
    this.card=scene.add.container(this.centerX,this.baseY,[this.accents,this.eyebrow,this.title])
      .setName('skill-unlock-popup').setDepth(6.5).setAngle(still?0:-5).setVisible(false);
  }
  show(label:string,hue:number,now:number){
    this.hue=hue;
    this.title.setText(label.toUpperCase()).setColor('#'+hue.toString(16).padStart(6,'0')).setScale(1);
    if(this.title.width>228)this.title.setScale(228/this.title.width,1);
    this.shownAt=now;
    this.paint(now);
  }
  paint(now:number){
    if(this.shownAt===undefined)return;
    const {visible,x,y,scale,alpha,burst}=skillPopupMotion(now-this.shownAt,this.still);
    this.card.setVisible(visible).setPosition(this.centerX+x,this.baseY+y).setScale(scale).setAlpha(alpha);
    const g=this.accents;
    g.clear();
    if(!visible){this.shownAt=undefined;return;}
    if(this.still)return;
    // A thin comic-book speed burst, open in the center so platforms remain visible.
    const edge=Math.min(120,this.title.displayWidth/2+8);
    for(const direction of [-1,1]){
      const dx=direction*(edge+burst*9);
      g.lineStyle(2,this.hue,.75*burst).lineBetween(dx,-13,dx+direction*22,-20);
      g.lineStyle(1.4,0xfff6d9,.7*burst).lineBetween(dx,2,dx+direction*30,0);
      g.lineStyle(1.6,this.hue,.65*burst).lineBetween(dx,16,dx+direction*21,25);
      const sx=direction*(edge-7),sy=-31;
      g.lineStyle(1.6,0xfff6d9,.8*burst).lineBetween(sx-3,sy,sx+3,sy).lineBetween(sx,sy-5,sx,sy+5);
    }
  }
  reset(){this.shownAt=undefined;this.accents.clear();this.card.setVisible(false);}
}
