type RollKind='air'|'wall'|'recovery';
type Point={x:number;y:number;at:number};

export const SKILL_ROLL_MS=320;
const TAIL_MS=245;
const SAMPLE_MS=17;
const MAX_POINTS=16;
const TINT:Record<RollKind,number>={air:0xd5a7ff,wall:0x80e8ff,recovery:0xffce68};

/** Presentation only: leaves collision, skill charges and the camera untouched. */
export class SkillJumpPresentation {
  private readonly trail?:Phaser.GameObjects.Graphics;
  private spin?:{at:number;direction:1|-1;color:number};
  private points:Point[]=[];
  private divePose?:{at:number;angle:number};

  constructor(scene:Phaser.Scene,reduced:boolean){
    if(!reduced){
      this.trail=scene.add.graphics().setDepth(1.8);
      this.trail.name='skill-roll-tail';
    }
  }

  start(now:number,direction:1|-1,kind:RollKind,x:number,y:number){
    if(!this.trail)return;
    this.divePose=undefined;
    this.spin={at:now,direction,color:TINT[kind]};
    this.points=[{x,y,at:now}];
  }

  dive(now:number,x:number,y:number){
    if(!this.trail)return;
    const spin=this.spin;
    const progress=spin?Math.max(0,Math.min(1,(now-spin.at)/SKILL_ROLL_MS)):1;
    const angle=(spin?.direction??1)*360*progress*progress*(3-2*progress);
    this.divePose={at:now,angle:(angle+540)%360-180};
    this.spin={at:now,direction:1,color:0xffbc73};
    this.points.push({x,y,at:now});
    if(this.points.length>MAX_POINTS)this.points.shift();
  }

  paint(now:number,x:number,y:number,toScreenY:(y:number)=>number){
    const g=this.trail;
    if(!g)return 0;
    g.clear();
    const spin=this.spin;
    if(!spin)return 0;
    const elapsed=Math.max(0,now-spin.at);
    const prev=this.points.at(-1);
    if(elapsed<=SKILL_ROLL_MS&&(!prev||now-prev.at>=SAMPLE_MS)){
      if(!prev||Math.hypot(x-prev.x,y-prev.y)>=2){
        this.points.push({x,y,at:now});
        if(this.points.length>MAX_POINTS)this.points.shift();
      }
    }
    this.points=this.points.filter(p=>now-p.at<TAIL_MS);
    for(let i=1;i<this.points.length;i++){
      const a=this.points[i-1],b=this.points[i],life=Math.max(0,1-(now-a.at)/TAIL_MS);
      const sy=toScreenY(a.y),ey=toScreenY(b.y);
      g.lineStyle(4+life*5,spin.color,life*.32).lineBetween(a.x,sy,b.x,ey);
      g.lineStyle(1+life*2,0xfff6ff,life*.84).lineBetween(a.x,sy,b.x,ey);
      if(i%3===0)g.fillStyle(spin.color,life*.8).fillCircle(b.x,ey,1+life*2);
    }
    if(elapsed>=SKILL_ROLL_MS){
      if(!this.points.length)this.spin=undefined;
      return 0;
    }
    if(this.divePose){
      const settle=Math.min(1,elapsed/145);
      return this.divePose.angle*(1-settle)**2;
    }
    // Slight ease, exactly one revolution, positive screen rotation to the right.
    const p=elapsed/SKILL_ROLL_MS;
    const eased=p*p*(3-2*p);
    return spin.direction*360*eased;
  }

  reset(){
    this.spin=undefined;
    this.divePose=undefined;
    this.points=[];
    this.trail?.clear();
  }
}
