type Burst={at:number;x:number;y:number;heading?:1|-1};
const JET_MS=240;
const CYAN=0x9ef9ee;
const WHITE=0xf6ffff;

/** Two brief downward air jets tied to the launch position, not the camera. */
export class LastKickJet {
  readonly graphics:Phaser.GameObjects.Graphics;
  readonly turnCue:Phaser.GameObjects.Graphics;
  readonly riseCue:Phaser.GameObjects.Graphics;
  private width:number;
  private burst?:Burst;
  private reduced:boolean;

  constructor(scene:Phaser.Scene,reduced:boolean){
    this.width=scene.sys.canvas.width;
    this.riseCue=scene.add.graphics().setDepth(2.2).setName('sky-step-vertical-exhaust');
    this.graphics=scene.add.graphics().setDepth(2.3).setName('last-kick-jet');
    this.turnCue=scene.add.graphics().setDepth(3.1).setName('last-kick-turn-cue');
    this.reduced=reduced;
  }

  start(at:number,x:number,y:number,heading?:1|-1){this.burst={at,x,y,heading};}

  paint(now:number,screenY:(y:number)=>number){
    const g=this.graphics.clear(),b=this.burst;
    if(!b)return;
    const t=Math.max(0,(now-b.at)/JET_MS);
    if(t>=1){this.burst=undefined;return;}
    const y=screenY(b.y),spread=this.reduced?0:t;
    if(b.heading){
      const tail=-b.heading,opacity=(1-t)**1.3;
      // Lateral gust, not another upward rocket pulse.
      for(let i=0;i<3;i++){
        const length=(14+i*8+spread*24)*tail,dy=(i-1)*5;
        g.lineStyle(3-i*.6,i===1?WHITE:CYAN,opacity*(.8-i*.14))
          .lineBetween(b.x+tail*7,y-20+dy,b.x+length,y-20+dy);
      }
      return;
    }
    for(const dir of [-1,1]){
      const x=b.x+5*dir,dx=(19+30*spread)*dir,down=11+17*spread,opacity=(1-t)**1.3;
      g.fillStyle(CYAN,opacity*.36).fillTriangle(x,y,x+dx,y+down-4,x+dx*.66,y+down+7);
      g.lineStyle(3,CYAN,opacity*.7).lineBetween(x,y+1,x+dx*.85,y+down);
      g.lineStyle(1.5,WHITE,opacity*.87).lineBetween(x,y,x+dx*.67,y+down*.77);
      if(!this.reduced)for(let i=0;i<3;i++){
        g.fillStyle(WHITE,opacity*(.51-i*.1)).fillCircle(
          x+dx*(.33+i*.3),y+down*(.4+i*.24)+((i%2)*4),1.5-i*.29);
      }
    }
  }

  paintRise(now:number,x:number,feet:number,active:boolean){
    const g=this.riseCue.clear();
    if(!active)return;
    const beat=this.reduced?.5:(Math.sin(now*.026)+1)/2;
    // Narrow twin exhausts anchored to the actual feet, with a bright core
    // and falling motes. The jet stays visible for the entire vertical rise.
    for(const side of [-1,1]){
      const bx=x+side*6,len=30+beat*13,tailX=bx+side*8;
      g.fillStyle(CYAN,.18).fillTriangle(bx-6,feet,bx+6,feet,tailX,feet+len+13);
      g.fillStyle(CYAN,.62).fillTriangle(bx-3,feet,bx+3,feet,tailX,feet+len);
      g.fillStyle(WHITE,.92).fillTriangle(bx-1.5,feet,bx+1.5,feet,bx+side*4,feet+len*.55);
      if(!this.reduced)for(let i=0;i<4;i++){
        const t=(now*.0025+i*.25)%1;
        g.fillStyle(i%2?CYAN:WHITE,.75*(1-t)).fillCircle(
          bx+side*(4+t*11),feet+9+t*52,Math.max(.6,1.8-t));
      }
    }
  }

  paintTurn(x:number,y:number,direction:1|-1,ready:boolean,selecting=false){
    const g=this.turnCue.clear();
    if(!ready)return;
    // Horizontal cue means a direction choice, never extra lift.
    const tail=selecting?direction:-direction,ax=Math.max(15,Math.min(this.width-15,x+tail*33)),ay=y-12,tipX=ax+tail*10;
    g.fillStyle(0x08142e,.8).fillCircle(ax,ay,13);
    g.lineStyle(2,CYAN,.98).lineBetween(ax-tail*8,ay,tipX,ay)
      .lineBetween(tipX,ay,tipX-tail*7,ay-6)
      .lineBetween(tipX,ay,tipX-tail*7,ay+6);
  }

  reset(){this.burst=undefined;this.graphics.clear();this.turnCue.clear();this.riseCue.clear();}
}
