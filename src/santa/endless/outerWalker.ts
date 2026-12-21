import {HOME_STAR_METERS,ZONE_SPAN_METERS} from './altitude.ts';

export const OUTER_WALKER_METERS=9*ZONE_SPAN_METERS;
export const OUTER_WALKER_END_METERS=HOME_STAR_METERS;
export const OUTER_WALKER_ARRIVAL_FRAMES=27;
export const OUTER_WALKER_COOLDOWN_FRAMES=180;
const MAX_AGE=245;
const OFFSCREEN_MARGIN=42;
const DROP_START_SPEED=235;
const WALK_SPEED=1.28;
const GRAVITY=18.5;
const EDGE=3;
const WALKER_HEIGHT=36;
const SANTA_HEIGHT=43;
const BODY_SUM=34;

type Phase='arrival'|'drop'|'walking'|'falling';
type Side=-1|1;
type Point={x:number;y:number};
export type OuterWalkerState={phase:Phase;x:number;y:number;direction:Side;
  platformId:number;phaseFrame:number;frame:number;};
type Ledge={id:number;x:number;y:number;width:number;kind?:string;travel?:number;breakAt?:number;};
type WalkerInput={frame?:number;highest:number;top:number;bottom:number;ledges:readonly Ledge[];
  unavailableId?:number;path:readonly Point[];};

const available=(p:Ledge,blocked?:number)=>p.id<0&&p.id!==blocked&&p.width>=62&&
  !p.travel&&p.breakAt===undefined&&p.kind!=='spike'&&p.kind!=='blink'&&
  p.kind!=='moving-blink'&&p.kind!=='crumble'&&p.kind!=='crumble-boost';

function bodyOverlap(w:Point,p:Point,pad=0) {
  return Math.abs(w.x-p.x)<BODY_SUM+pad&&p.y<w.y+WALKER_HEIGHT+pad&&p.y+SANTA_HEIGHT+pad>w.y;
}
function startX(p:Ledge,d:Side){return p.x+p.width*(d===1?.27:.73);}
function leaves(p:Ledge,x:number,d:Side){return d===1?x>=p.x+p.width+EDGE:x<=p.x-EDGE;}

function clearTrajectory(p:Ledge,d:Side,top:number,bottom:number,path:readonly Point[]){
  const spawnX=startX(p,d);
  const spawnY=top+OFFSCREEN_MARGIN;
  // The falling entry has a constant x and sweeps the entire vertical span.
  if(path.some(q=>Math.abs(q.x-spawnX)<BODY_SUM+5&&q.y<spawnY+WALKER_HEIGHT+5&&
    q.y+SANTA_HEIGHT+5>p.y))return false;
  // Prove against all required poses in the visible height range, not
  // their arrival times. Replay the same walk and falling equations below.
  let x=startX(p,d),y=p.y,vy=45,falling=false;
  for(let f=0;f<MAX_AGE-OUTER_WALKER_ARRIVAL_FRAMES&&y>=bottom-42&&x>=-30&&x<=430;f++){
    if(path.some(q=>bodyOverlap({x,y},q,5)))return false;
    if(falling){x+=d*WALK_SPEED*.85;vy+=GRAVITY;y-=vy/60;}
    else{x+=d*WALK_SPEED;falling=leaves(p,x,d);}
  }
  return true;
}

/** At most one lethal actor; each complete motion must miss the primary route. */
export class OuterWalker {
  public state:OuterWalkerState|undefined;
  public triggered=false;
  public encounters=0;
  private clock=0;
  private nextSpawnFrame=0;
  private fallSpeed=0;
  private lowestY=0;
  private readonly random:()=>number;
  constructor(random:()=>number){this.random=random;}

  canSearch(highest:number,frame:number){
    return !this.state&&frame>=this.nextSpawnFrame&&highest>=OUTER_WALKER_METERS*10&&highest<OUTER_WALKER_END_METERS*10;
  }

  needsEntryProof(){
    return this.state?.phase==='arrival'&&this.state.phaseFrame+1>=OUTER_WALKER_ARRIVAL_FRAMES;
  }

  private clear(){
    this.state=undefined;
    this.nextSpawnFrame=this.clock+OUTER_WALKER_COOLDOWN_FRAMES;
  }

  contacts(player:Point,top:number,bottom:number){
    const s=this.state;
    return !!s&&s.phase!=='arrival'&&s.y<top&&s.y+WALKER_HEIGHT>=bottom&&bodyOverlap(s,player);
  }

  tick(i:WalkerInput){
    this.clock=i.frame??this.clock+1;
    const s=this.state;
    if(!s){
      if(!this.canSearch(i.highest,this.clock)||!i.path.length)return;
      const view=i.top-i.bottom;
      const candidates=i.ledges.filter(p=>{
        const screenY=i.top-p.y;
        return available(p,i.unavailableId)&&screenY>=view*.10&&screenY<=view*(view<=520?.37:.49);
      }).sort((a,b)=>Number(a.kind==='walker-ledge')-Number(b.kind==='walker-ledge')||b.y-a.y||b.id-a.id);
      if(!candidates.length)return;
      const salt=this.random()<.5?-1:1;
      for(const p of candidates){
        const preferred=p.x<28?1:p.x+p.width>372?-1:p.x+p.width/2<198?-1:p.x+p.width/2>202?1:salt;
        for(const direction of [preferred,-preferred] as Side[]){
          if(direction===1&&p.x+p.width>377||direction===-1&&p.x<23)continue;
          if(!clearTrajectory(p,direction,i.top,i.bottom,i.path))continue;
          this.triggered=true;
          this.encounters++;
          this.fallSpeed=DROP_START_SPEED;
          this.lowestY=i.bottom-42;
          this.state={phase:'arrival',x:startX(p,direction),y:i.top+OFFSCREEN_MARGIN,direction,
            platformId:p.id,phaseFrame:0,frame:0};
          return;
        }
      }
      return;
    }

    const age=s.frame+1;
    if(age>=MAX_AGE||s.y<Math.max(i.bottom-42,this.lowestY)||s.x<-30||s.x>430){
      this.clear();
      return;
    }
    if(s.phase==='falling'){
      this.fallSpeed+=GRAVITY;
      this.state={...s,x:s.x+s.direction*WALK_SPEED*.85,y:s.y-this.fallSpeed/60,frame:age,phaseFrame:s.phaseFrame+1};
      return;
    }

    // The certified walk is bound to a static ledge. If that ledge has
    // already scrolled out, do not keep an invisible collider alive.
    const p=i.ledges.find(p=>p.id===s.platformId);
    if(!p){
      this.clear();
      return;
    }
    if(s.phase==='arrival'){
      const arrives=this.needsEntryProof();
      // The camera may rise during the warning. Re-certify at the actual
      // release position, and withdraw if that updated drop is unsafe.
      if(arrives&&(!i.path.length||!available(p,i.unavailableId)||!clearTrajectory(p,s.direction,i.top,i.bottom,i.path))){
        this.clear();
        return;
      }
      this.state={...s,y:i.top+OFFSCREEN_MARGIN,phase:arrives?'drop':'arrival',frame:age,
        phaseFrame:arrives?0:s.phaseFrame+1};
      return;
    }

    if(s.phase==='drop'){
      this.fallSpeed+=GRAVITY;
      const y=Math.max(p.y,s.y-this.fallSpeed/60);
      this.state={...s,y,phase:y===p.y?'walking':'drop',frame:age,
        phaseFrame:y===p.y?0:s.phaseFrame+1};
      return;
    }

    const x=s.x+s.direction*WALK_SPEED;
    const stepsOff=leaves(p,x,s.direction);
    if(stepsOff)this.fallSpeed=45;
    this.state={...s,x,y:p.y,phase:stepsOff?'falling':'walking',frame:age,
      phaseFrame:stepsOff?0:s.phaseFrame+1};
  }
}
