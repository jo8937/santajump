import type {WallSide} from '../endless/wallBoost';

type Hint={side:WallSide;ready:boolean};
const FADE_MS=70;

/** Small peripheral cue. A dim approach cue never claims the window is open. */
export class WallJumpCue {
  readonly label:Phaser.GameObjects.Text;
  private hint?:Hint;
  private enteredAt=0;
  private width:number;
  private height:number;
  private reduced:boolean;

  constructor(scene:Phaser.Scene,width:number,height:number,reduced:boolean){
    this.width=width;this.height=height;this.reduced=reduced;
    this.label=scene.add.text(0,0,'',{
      fontFamily:'system-ui,sans-serif',fontSize:'12px',fontStyle:'bold',
      color:'#bbf1ff',backgroundColor:'#091737d9',padding:{x:7,y:4},
    }).setDepth(4.8).setVisible(false).setName('wall-jump-cue');
  }

  paint(now:number,hint:Hint|undefined,screenY:number){
    if(!hint){this.hide();return;}
    if(hint.side!==this.hint?.side)this.enteredAt=now;
    const left=hint.side==='left';
    if(hint.side!==this.hint?.side||hint.ready!==this.hint?.ready){
      this.label.setText(hint.ready?'Jump now!':'Wall jump')
        .setColor(hint.ready?'#fff5c7':'#bbf1ff').setOrigin(left?0:1,1);
    }
    this.hint=hint;
    const t=this.reduced?1:Math.min(1,Math.max(0,(now-this.enteredAt)/FADE_MS));
    const alpha=hint.ready?1:.23+.53*(1-(1-t)**2);
    this.label.setPosition(left?10:this.width-10,Math.max(140,Math.min(this.height-22,screenY-16)))
      .setVisible(true).setAlpha(alpha);
  }

  hide(){
    if(this.hint)this.label.setVisible(false);
    this.hint=undefined;
  }
}
