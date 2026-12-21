type Burst={at:number;x:number;y:number};
const JET_MS=240;
const CYAN=0x9ef9ee;
const WHITE=0xf6ffff;

/** Two brief downward air jets tied to the launch position, not the camera. */
export class LastKickJet {
  readonly graphics:Phaser.GameObjects.Graphics;
  private burst?:Burst;
  private reduced:boolean;

  constructor(scene:Phaser.Scene,reduced:boolean){
    this.graphics=scene.add.graphics().setDepth(2.3).setName('last-kick-jet');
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

  reset(){this.burst=undefined;this.graphics.clear();}
}
