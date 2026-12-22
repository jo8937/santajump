import type {WallSide} from '../endless/wallBoost';

type Hint={side:WallSide;ready:boolean};
const FADE_MS=70;

/** Small peripheral cue. A dim approach cue never claims the window is open. */
export class WallJumpCue {
  readonly icon:Phaser.GameObjects.Graphics;
  private hint?:Hint;
  private enteredAt=0;
  private width:number;
  private height:number;
  private reduced:boolean;

  constructor(scene:Phaser.Scene,width:number,height:number,reduced:boolean){
    this.width=width;this.height=height;this.reduced=reduced;
    this.icon=scene.add.graphics().setDepth(4.8).setVisible(false).setName('wall-jump-cue');
  }

  paint(now:number,hint:Hint|undefined,screenY:number){
    if(!hint){this.hide();return;}
    if(hint.side!==this.hint?.side)this.enteredAt=now;
    const left=hint.side==='left';
    if(hint.side!==this.hint?.side||hint.ready!==this.hint?.ready)this.draw(left,hint.ready);
    this.hint=hint;
    const t=this.reduced?1:Math.min(1,Math.max(0,(now-this.enteredAt)/FADE_MS));
    const alpha=hint.ready?1:.045+.225*(1-(1-t)**2);
    this.icon.setPosition(left?23:this.width-23,Math.max(140,Math.min(this.height-22,screenY-22)))
      .setVisible(true).setAlpha(alpha);
  }

  private draw(left:boolean,ready:boolean){
    const g=this.icon.clear(),d=left?1:-1,color=ready?0xffe7a0:0x9cdef5;
    if(!ready){
      // Open chevron means a wall is approaching, not "press now".
      g.lineStyle(2,color,1).beginPath().moveTo(-4*d,-6).lineTo(4*d,0).lineTo(-4*d,6).strokePath();
      return;
    }
    g.fillStyle(0x091737,.87).fillRoundedRect(-13,-12,26,24,7);
    g.lineStyle(1,color,.65).strokeRoundedRect(-13,-12,26,24,7);
    g.lineStyle(3,color,1);
    g.beginPath().moveTo(-8*d,6).lineTo(-3*d,6).lineTo(5*d,-2).strokePath();
    g.fillStyle(color,1).fillTriangle(9*d,-6,1*d,-4,7*d,2);
  }

  hide(){
    if(this.hint)this.icon.setVisible(false);
    this.hint=undefined;
  }
}
