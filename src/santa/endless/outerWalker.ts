import {HOME_STAR_METERS,ZONE_SPAN_METERS} from './altitude.ts';

export const OUTER_WALKER_METERS=9*ZONE_SPAN_METERS;
export const OUTER_WALKER_END_METERS=HOME_STAR_METERS;
export const OUTER_WALKER_ARRIVAL_FRAMES=72;
export const WALKER_MATERIALIZE_FRAMES=24;
const MATERIALIZE_VISIBLE_MARGIN=54; // full original sprite must enter the viewport
export const OUTER_WALKER_COOLDOWN_FRAMES=180;
export const CORE_WALKER_COOLDOWN_FRAMES=78;
export const WALKER_CORE_METERS=14*ZONE_SPAN_METERS;
const CORE_PASSED_COOLDOWN_FRAMES=42;
const FALLBACK_PROOF_INTERVAL=5;
const FREE_DROP_ID=-4_099_999;
export const OUTER_WALKER_MAX_AGE=660; // bounded even when a stationary camera watches a full slow fall
const OFFSCREEN_MARGIN=42;
const DROP_START_SPEED=100;
const EDGE_DROP_START_SPEED=60;
export const OUTER_WALKER_MAX_FALL_SPEED=120;
const WALK_SPEED=1.28;
// Keep most of the 54px sprite inside the viewport at either wall. The
// walking ledge edge can reach x=19 or x=381 before the falling phase.
export const WALKER_FALL_LEFT=18;
export const WALKER_FALL_RIGHT=382;
const FALL_DRIFT=WALK_SPEED*.85;
const FALL_ACCELERATION=.75; // per world tick; independent of Santa’s speed
const fallSpeedNext=(speed:number)=>Math.min(OUTER_WALKER_MAX_FALL_SPEED,speed+FALL_ACCELERATION);
const EDGE=3;
const WALKER_HEIGHT=36;
const SANTA_HEIGHT=43;
const BODY_SUM=34;

type Phase='arrival'|'drop'|'walking'|'falling';
type Side=-1|1;
type Point={x:number;y:number};
export type OuterWalkerState={phase:Phase;x:number;y:number;direction:Side;
  platformId:number;phaseFrame:number;frame:number;materializing?:number;
  pendingClearance?:true;};
// A single state predicate drives both rendering and damage. A fully
// materialized sprite is never used to represent an intangible encounter.
type SolidWalker=OuterWalkerState&{phase:Exclude<Phase,'arrival'>;materializing?:undefined;pendingClearance?:undefined};
export function walkerHasSolidBody(s:OuterWalkerState|undefined):s is SolidWalker{
  return !!s&&s.phase!=='arrival'&&!s.pendingClearance&&s.materializing===undefined;
}

export function walkerBodyInView(s:OuterWalkerState,top:number,bottom:number){
  return s.y<top&&s.y+WALKER_HEIGHT>=bottom;
}

type Ledge={id:number;x:number;y:number;width:number;kind?:string;travel?:number;breakAt?:number;};
type WalkerInput={frame?:number;highest:number;top:number;bottom:number;ledges:readonly Ledge[];
  unavailableId?:number;path:readonly Point[];player?:Point;};

const available=(p:Ledge,blocked?:number)=>p.id<0&&p.id!==blocked&&p.width>=62&&
  !p.travel&&p.breakAt===undefined&&p.kind!=='spike'&&p.kind!=='blink'&&
  p.kind!=='moving-blink'&&p.kind!=='crumble'&&p.kind!=='crumble-boost';

function bodyOverlap(w:Point,p:Point,pad=0) {
  return Math.abs(w.x-p.x)<BODY_SUM+pad&&p.y<w.y+WALKER_HEIGHT+pad&&p.y+SANTA_HEIGHT+pad>w.y;
}
function startX(p:Ledge,d:Side){return p.x+p.width*(d===1?.27:.73);}
function leaves(p:Ledge,x:number,d:Side){return d===1?x>=p.x+p.width+EDGE:x<=p.x-EDGE;}

// Exactly the same reflected motion is used by the proof and the actor.
function fallHorizontal(x:number,direction:Side):{x:number;direction:Side}{
  const next=x+direction*FALL_DRIFT;
  if(next<=WALKER_FALL_LEFT)return {x:Math.min(WALKER_FALL_RIGHT,2*WALKER_FALL_LEFT-next),direction:1};
  if(next>=WALKER_FALL_RIGHT)return {x:Math.max(WALKER_FALL_LEFT,2*WALKER_FALL_RIGHT-next),direction:-1};
  return {x:next,direction};
}

function clearTrajectory(p:Ledge,d:Side,top:number,bottom:number,path:readonly Point[]){
  const spawnX=startX(p,d);
  const spawnY=top+OFFSCREEN_MARGIN;
  // The falling entry has a constant x and sweeps the entire vertical span.
  if(path.some(q=>Math.abs(q.x-spawnX)<BODY_SUM+5&&q.y<spawnY+WALKER_HEIGHT+5&&
    q.y+SANTA_HEIGHT+5>p.y))return false;
  // Prove the entry, walk and outward fall against every required pose.
  // The first reflection is a second decision point: it may turn into a
  // route that was outside this viewport. Re-prove the complete reflected
  // remainder at that actual wall contact, not by forbidding the spawn.
  let x=startX(p,d),y=p.y,vy=EDGE_DROP_START_SPEED,falling=false,side=d;
  for(let f=0;f<OUTER_WALKER_MAX_AGE-OUTER_WALKER_ARRIVAL_FRAMES&&y>=bottom-42&&x>=-30&&x<=430;f++){
    if(path.some(q=>bodyOverlap({x,y},q,5)))return false;
    if(falling){
      const next=fallHorizontal(x,side);
      if(next.direction!==side)return true; // reflection has its own proof
      x=next.x;side=next.direction;vy=fallSpeedNext(vy);y-=vy/60;
    }
    else{x+=d*WALK_SPEED;falling=leaves(p,x,d);}
  }
  return true;
}

/** Prove every remaining reflected fall step, using the exact runtime motion. */
function clearReflectedFall(s:OuterWalkerState,vy:number,bottom:number,path:readonly Point[]){
  if(!path.length)return false;
  const relevant=path.filter(q=>q.y<s.y+WALKER_HEIGHT+5&&q.y+SANTA_HEIGHT+5>bottom-42);
  let {x,y,direction}=s;
  for(let f=s.frame;f<OUTER_WALKER_MAX_AGE&&y>=bottom-42;f++){
    if(relevant.some(q=>bodyOverlap({x,y},q,5)))return false;
    const next=fallHorizontal(x,direction);x=next.x;direction=next.direction;
    vy=fallSpeedNext(vy);y-=vy/60;
  }
  return true;
}

const finalCore=(height:number)=>height>=WALKER_CORE_METERS*10;

export function walkerSearchEvery(highest:number){
  return finalCore(highest)?3:5;
}

export function walkerLedgeInView(screenY:number,view:number,highest:number){
  const bottom=finalCore(highest)?(view<=520?.49:.56):(view<=520?.37:.49);
  // Reserve a shelf slightly above the viewport as well: it scrolls in
  // during the longer warning, so a slow drop can reach it before it exits.
  return screenY>=-view*.45&&screenY<=view*bottom;
}

function clearDropFrom(x:number,start:number,bottom:number,path:readonly Point[]){
  // Protect the home-star landing itself: even a successfully certified
  // fall must originate below the summit approach.
  return start<OUTER_WALKER_END_METERS*10-64&&!path.some(q=>
    Math.abs(q.x-x)<BODY_SUM+5&&q.y<start+WALKER_HEIGHT+5&&q.y+SANTA_HEIGHT+5>bottom-42);
}

const clearFreeDrop=(x:number,top:number,bottom:number,path:readonly Point[])=>
  clearDropFrom(x,top+OFFSCREEN_MARGIN,bottom,path);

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

  needsBounceProof(){
    const s=this.state;
    return !!s&&s.phase==='falling'&&fallHorizontal(s.x,s.direction).direction!==s.direction;
  }

  needsFallbackProof(frame:number){
    const s=this.state;
    return !!s?.pendingClearance&&(s.phase==='drop'||s.phase==='falling')&&
      (s.materializing??0)>=WALKER_MATERIALIZE_FRAMES-1&&frame%FALLBACK_PROOF_INTERVAL===0;
  }

  private clear(highest:number,beforeVisible=false){
    this.state=undefined;
    this.nextSpawnFrame=this.clock+(finalCore(highest)
      ?beforeVisible?CORE_PASSED_COOLDOWN_FRAMES:CORE_WALKER_COOLDOWN_FRAMES
      :OUTER_WALKER_COOLDOWN_FRAMES);
  }

  private launch(i:WalkerInput,platformId:number,x:number,direction:Side){
    this.triggered=true;
    this.encounters++;
    this.fallSpeed=DROP_START_SPEED;
    this.lowestY=i.bottom-42;
    this.state={phase:'arrival',x,y:i.top+OFFSCREEN_MARGIN,direction,platformId,phaseFrame:0,frame:0,materializing:0};
  }

  contacts(player:Point,top:number,bottom:number){
    const s=this.state;
    return walkerHasSolidBody(s)&&walkerBodyInView(s,top,bottom)&&bodyOverlap(s,player);
  }

  private advanceAppearance(s:OuterWalkerState,i:WalkerInput){
    // Only world ticks with a visible body count; rapid camera motion or 2×
    // Santa physics cannot consume the protection outside the viewport.
    if(s.materializing!==undefined&&s.y<=i.top-MATERIALIZE_VISIBLE_MARGIN&&s.y+WALKER_HEIGHT>=i.bottom){
      s.materializing=Math.min(WALKER_MATERIALIZE_FRAMES,s.materializing+1);
      // A promised encounter whose shelf/entry proof failed continues in
      // the same vertical lane, but cannot arm until the remaining fall
      // misses the current required route. Empty path means no proof.
      if(s.materializing===WALKER_MATERIALIZE_FRAMES&&(!i.player||!bodyOverlap(s,i.player,6))){
        const certified=()=>s.phase==='falling'
          ?clearReflectedFall(s,this.fallSpeed,i.bottom,i.path)
          :clearDropFrom(s.x,s.y,i.bottom,i.path);
        if(s.pendingClearance&&i.path.length&&certified())delete s.pendingClearance;
        if(!s.pendingClearance)delete s.materializing;
      }
    }
    this.state=s;
  }

  tick(i:WalkerInput){
    this.clock=i.frame??this.clock+1;
    let s=this.state;
    if(!s){
      if(!this.canSearch(i.highest,this.clock)||!i.path.length)return;
      const view=i.top-i.bottom;
      const candidates=i.ledges.filter(p=>{
        const screenY=i.top-p.y;
        return available(p,i.unavailableId)&&walkerLedgeInView(screenY,view,i.highest);
      }).sort((a,b)=>Number(a.kind==='walker-ledge')-Number(b.kind==='walker-ledge')||b.y-a.y||b.id-a.id);
      if(!candidates.length&&!finalCore(i.highest))return;
      const salt=this.random()<.5?-1:1;
      for(const p of candidates){
        const preferred=p.x<28?1:p.x+p.width>372?-1:p.x+p.width/2<198?-1:p.x+p.width/2>202?1:salt;
        for(const direction of [preferred,-preferred] as Side[]){
          if(direction===1&&p.x+p.width>377||direction===-1&&p.x<23)continue;
          if(!clearTrajectory(p,direction,i.top,i.bottom,i.path))continue;
          this.launch(i,p.id,startX(p,direction),direction);
          return;
        }
      }
      if(finalCore(i.highest)){
        // If the short final room has no side shelf, a straight fall through
        // either fully clear flank is still a valid certified encounter.
        for(const x of (salt===1?[378,22,312,88]:[22,378,88,312])){
          if(!clearFreeDrop(x,i.top,i.bottom,i.path))continue;
          this.launch(i,FREE_DROP_ID,x,x<200?1:-1);
          return;
        }
      }
      return;
    }

    const age=s.frame+1;
    if(age>=OUTER_WALKER_MAX_AGE||(s.phase!=='arrival'&&s.y<Math.max(i.bottom-42,this.lowestY))||s.x<-30||s.x>430){
      this.clear(i.highest,s.phase==='arrival'||(s.phase==='drop'&&s.y>=i.top));
      return;
    }
    if(s.phase==='falling'){
      this.fallSpeed=fallSpeedNext(this.fallSpeed);
      const next=fallHorizontal(s.x,s.direction);
      const reflected=next.direction!==s.direction;
      const fallen:OuterWalkerState={...s,...next,y:s.y-this.fallSpeed/60,frame:age,phaseFrame:s.phaseFrame+1};
      // A newly exposed return arc must be proven before it can kill. The
      // actor reflects visibly even when the proof fails; the same ghost
      // grace from entry lasts until the remainder is clear and separated.
      if(reflected&&!clearReflectedFall(fallen,this.fallSpeed,i.bottom,i.path)){
        fallen.pendingClearance=true;
        fallen.materializing=s.materializing??WALKER_MATERIALIZE_FRAMES;
      }
      this.advanceAppearance(fallen,i);
      return;
    }

    // A warning is a promise: even if the shelf vanishes or the actual
    // release cannot be certified, do not retract the announced actor.
    // Fall in the same lane with collision deferred until a new proof.
    const free=s.platformId===FREE_DROP_ID;
    let p=free?undefined:i.ledges.find(p=>p.id===s.platformId);
    if(s.phase==='arrival'){
      const arrives=this.needsEntryProof();
      const certified=()=>free?clearFreeDrop(s.x,i.top,i.bottom,i.path):
        !!p&&p.y<=i.top+OFFSCREEN_MARGIN&&available(p,i.unavailableId)&&clearTrajectory(p,s.direction,i.top,i.bottom,i.path);
      const fallback=arrives&&(!i.path.length||!certified());
      this.state={...s,y:i.top+OFFSCREEN_MARGIN,phase:arrives?'drop':'arrival',frame:age,
        phaseFrame:arrives?0:s.phaseFrame+1,
        ...(fallback?{platformId:FREE_DROP_ID,pendingClearance:true as const}:{})};
      return;
    }

    if(!free&&(!p||!available(p,i.unavailableId))){
      // An existing body keeps its position and speed. If its support is
      // gone, the old walk proof no longer covers the new descent.
      if(s.phase==='walking')this.fallSpeed=EDGE_DROP_START_SPEED;
      s={...s,phase:'drop',platformId:FREE_DROP_ID,phaseFrame:0,
        materializing:s.materializing??WALKER_MATERIALIZE_FRAMES,pendingClearance:true};
      p=undefined;
    }

    if(s.phase==='drop'){
      this.fallSpeed=fallSpeedNext(this.fallSpeed);
      const goal=p?.y??-Infinity;
      const y=Math.max(goal,s.y-this.fallSpeed/60);
      this.advanceAppearance({...s,y,phase:y===goal?'walking':'drop',frame:age,
        phaseFrame:y===goal?0:s.phaseFrame+1},i);
      return;
    }

    if(!p)return;
    const x=s.x+s.direction*WALK_SPEED;
    const stepsOff=leaves(p,x,s.direction);
    if(stepsOff)this.fallSpeed=EDGE_DROP_START_SPEED;
    this.advanceAppearance({...s,x,y:p.y,phase:stepsOff?'falling':'walking',frame:age,
      phaseFrame:stepsOff?0:s.phaseFrame+1},i);
  }
}
