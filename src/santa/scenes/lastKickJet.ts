type Burst={at:number;x:number;y:number};
const JET_MS=240;
const CYAN=0x9ef9ee;
const WHITE=0xf6ffff;

/** Two brief downward air jets tied to the launch position, not the camera. */
export class LastKickJet {
  readonly graphics:Phaser.GameObjects.Graphics;
  readonly turnCue:Phaser.GameObjects.Graphics;
  private burst?:Burst;
  private reduced:boolean;

  constructor(scene:Phaser.Scene,reduced:boolean){
    this.graphics=scene.add.graphics().setDepth(2.3).setName('last-kick-jet');
    this.turnCue=scene.add.graphics().setDepth(3.1).setName('last-kick-turn-cue');
    this.reduced=reduced;
  }

  start(at:number,x:number,y:number){this.burst={at,x,y};}

  paint(now:number,screenY:(y:number)=>number){
    const g=this.graphics.clear(),b=this.burst;
    if(!b)return;
    const t=Math.max(0,(now-b.at)/JET_MS);
    if(t>=1){this.burst=undefined;return;}
    const y=screenY(b.y),spread=this.reduced?0:t;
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

  paintTurn(x:number,y:number,direction:1|-1,ready:boolean){
    const g=this.turnCue.clear();
    if(!ready)return;
    // Float at Santa's trailing shoulder. Point backward and slightly up,
    // unlike the separate warm wall-contact arrows at the world edges.
    const tail=-direction,ax=x+tail*32,ay=y-15,tipX=ax+tail*11,tipY=ay-8;
    g.fillStyle(0x08142e,.8).fillCircle(ax+tail*4,ay-3,13);
    g.lineStyle(2,CYAN,.98).lineBetween(ax-tail*4,ay+4,tipX,tipY)
      .lineBetween(tipX,tipY,tipX-tail*9,tipY+1)
      .lineBetween(tipX,tipY,tipX-tail*1,tipY+8);
  }

  reset(){this.burst=undefined;this.graphics.clear();this.turnCue.clear();}
}
