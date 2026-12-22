// Decorative world-space milestone. Never inserted into Run.platforms.
type Milestone={altitude:number;hue:number};
export class SkillHurdle {
  readonly gfx:Phaser.GameObjects.Graphics;
  readonly label:Phaser.GameObjects.Text;
  private flash?:Milestone&{at:number};
  constructor(scene:Phaser.Scene,private width:number,private height:number,private still:boolean){
    this.gfx=scene.add.graphics().setDepth(-.35).setName('skill-hurdle');
    this.label=scene.add.text(0,0,'',{fontFamily:'Arial, sans-serif',fontSize:'11px',fontStyle:'bold',
      stroke:'#172a42',strokeThickness:3}).setDepth(-.34).setOrigin(1,1).setVisible(false);
  }
  cross(milestone:Milestone,now:number){this.flash={...milestone,at:now};}
  paint(next:Milestone|undefined,now:number,toScreen:(y:number)=>number){
    const g=this.gfx;g.clear();this.label.setVisible(false);
    const elapsed=this.flash?now-this.flash.at:Infinity;
    if(elapsed>=500)this.flash=undefined;
    const m=this.flash??next;if(!m)return;
    const y=toScreen(m.altitude);
    if(y<-12||y>this.height+12)return;
    const burst=this.flash?Math.max(0,1-elapsed/500):0;
    const alpha=this.flash?burst:1;
    const left=10,right=this.width-10,band=this.still?8:8+burst*16;
    g.fillStyle(m.hue,(.10+.18*burst)*alpha).fillRect(left,y-band/2,right-left,band);
    // Segmented light, not a solid snowy or collidable platform.
    g.lineStyle(this.flash?2:1.5,m.hue,(.62+.35*burst)*alpha);
    for(let x=left;x<right;x+=20)g.lineBetween(x,y,Math.min(x+13,right),y);
    g.lineStyle(2,m.hue,(.68+.3*burst)*alpha)
      .lineBetween(left,y-7,left,y+7).lineBetween(right,y-7,right,y+7);
    if(this.flash){
      g.lineStyle(1,0xffffff,.7*burst).lineBetween(left,y,right,y);
    }else{
      this.label.setText((m.altitude/10)+' m').setColor('#'+m.hue.toString(16).padStart(6,'0'))
        .setPosition(right-3,y-8).setAlpha(.82).setVisible(y>=22&&y<this.height);
    }
  }
  reset(){this.flash=undefined;this.gfx.clear();this.label.setVisible(false);}
}
