const DURATION=510;
export class SkillUnlockPresentation {
  private readonly gfx:Phaser.GameObjects.Graphics;
  private at=-Infinity;
  private hue=0xffffff;
  constructor(scene:Phaser.Scene,private readonly still:boolean){
    this.gfx=scene.add.graphics().setDepth(3.3);
    this.gfx.name='skill-unlock-focus';
  }
  start(now:number,hue:number){
    this.at=now;
    this.hue=hue;
  }
  paint(now:number,x:number,y:number){
    if(this.at===-Infinity)return;
    const g=this.gfx;
    g.clear();
    const elapsed=Math.max(0,now-this.at),t=Math.min(1,elapsed/DURATION);
    if(t===1){this.at=-Infinity;return;}
    const alpha=1-t;
    if(this.still){
      g.lineStyle(2,this.hue,.55*alpha).strokeCircle(x,y,21);
      return;
    }
    const gather=Math.min(1,elapsed/240),focus=(1-gather)**2;
    const outer=12+36*focus;
    for(let n=0;n<8;n++){
      const angle=Math.PI*2*n/8+.27+.32*gather;
      const dx=Math.cos(angle),dy=Math.sin(angle);
      const inner=outer-(7+5*focus);
      g.lineStyle(1.4,this.hue,.67*alpha)
        .lineBetween(x+dx*inner,y+dy*inner,x+dx*outer,y+dy*outer);
      g.fillStyle(0xfffcf0,.9*alpha).fillCircle(x+dx*outer,y+dy*outer,1.65);
    }
    const pulse=Math.max(0,1-Math.abs(elapsed-260)/190);
    g.lineStyle(2,this.hue,.65*pulse).strokeCircle(x,y,16+13*gather);
    g.fillStyle(this.hue,.12*pulse).fillCircle(x,y,23);
  }
  reset(){
    this.at=-Infinity;
    this.gfx.clear();
  }
}
