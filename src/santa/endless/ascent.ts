import {PRACTICE_START_LIVES} from './practiceMode.ts';
import {lowestLookbackY,trimLookback,LOOKBACK_REQUIRED_LIMIT,LOOKBACK_OPTIONAL_LIMIT} from './lookback.ts';
import {AIR_JUMP_METERS,AIR_JUMP_SPEED,AirJump} from './airJump.ts';
import {LastKick,LAST_KICK_METERS,LAST_KICK_SPEED} from './lastKick.ts';
import {ReverseDive} from './reverseDive.ts';
import {FallingGift} from './fallingGift.ts';
import {ANDROMEDA_RIFT_METERS, DEEP_SPACE_METERS, FINAL_ASCENT_METERS, HOME_STAR_METERS, LAST_ORBIT_METERS, STELLAR_START_METERS, STELLAR_SUMMIT_METERS, MAGNETAR_METERS, EVENT_HORIZON_METERS, WHITE_HOLE_METERS} from './altitude.ts';
import {WALL_BOOST_METERS, WALL_BOOST_SPEED, WallBoost, wallBoostVelocity, type WallSide} from './wallBoost.ts';
import {LongJump,LONG_JUMP_HOLD_FRAMES,LONG_JUMP_METERS,LONG_JUMP_SPEED} from './longJump.ts';
import {PERCHED_BOX_OFFSET,createPlatformGiftDeck} from './giftBox.ts';
import {GiftFever,MAX_RUN_GIFTS,touchesGift} from './giftFever.ts';
import {OuterWalker,walkerLedgeInView,walkerSearchEvery} from './outerWalker.ts';

export const STEP_MS = 1000 / 60;
export const WIDTH = 400;
export const METEOR_ALTITUDE = DEEP_SPACE_METERS * 10;
export const METEOR_WARNING_FRAMES = 68;

/** World ticks between the end of a warning and eligibility for the next. */
export function meteorCooldownFrames(peak: number, roll: number): number {
  const meters=peak/10;
  const [min,max]=meters>=LAST_ORBIT_METERS?[20,38]:meters>=ANDROMEDA_RIFT_METERS?[26,48]:
    meters>=5900?[38,64]:meters>=5600?[45,76]:
    meters>=5200?[64,104]:meters>=4800?[85,140]:[110,200];
  return min+Math.floor(roll*(max-min+1));
}

export function finalAscentTier(y:number):0|1|2|3 {
  const meters=y/10;
  return meters>=HOME_STAR_METERS||meters<FINAL_ASCENT_METERS?0:
    meters>=LAST_ORBIT_METERS?3:meters>=ANDROMEDA_RIFT_METERS?2:1;
}

export type MeteorNotice = { platformId:number; started:number; impact:number; fromLeft:boolean };
export type MeteorImpact = { frame:number; x:number; y:number };
export const SPIKE_STUN_TICKS=12;
export type SpikeStun={frame:number;platformId:number;x:number;y:number;ticksLeft:number;totalTicks:number;cause?:'walker'};
export type WallEffect = { frame:number; x:number; y:number; side:WallSide; recovery?:true };
export type Rescue = {frame:number; platformId:number; x:number; y:number; remainingLives:number;cause?:'spike'|'walker'};
export type RescueFlight = {phase:'rise'|'descent'; targetId:number; alternateId?:number; progress:number};

const RADIUS = 15;
const LOW_X = 24;
const HIGH_X = WIDTH - LOW_X;
const H_SPEED = 150 / 60;
const MIN_GAP = 76;
const LOOKAHEAD = 7;
export const CAMERA_START = .8;
export const SIDE_BY_SIDE_GAP = 56;
const PREFERRED_STAGGER = 54;
const PLATFORM_HEIGHT=20;
const MELT_LIMIT=3;
export const FRAGILE_FOOTING_FRAMES=20;

export function screenY(height: number, camera: number, view: number): number {
  return view * CAMERA_START + camera - height;
}

type Direction = 1 | -1;
export type Motion = {
  x: number; y: number; direction: Direction; vy: number;
  ticks: number; cut: boolean; landed: boolean;
};
export type Gimmick = 'moving' | 'crumble' | 'ice' | 'boost' | 'spike' | 'blink' |
  'moving-ice' | 'crumble-boost' | 'moving-blink' | 'air-shelf' | 'wall-shelf' | 'long-shelf' | 'walker-ledge' | 'wormhole';
export type StellarSkill='wall'|'air'|'dive';
const SKILL_BIT={wall:1,air:2,dive:4} as const;
export type StellarRecipe={hold:number;tap?:number;release?:number;flightFrames:number};
const WORMHOLE_ARRIVALS=[7450,8430,9280] as const; // launch pads appear ~230m below these rewards
export type Platform = {
  id: number; x: number; y: number; width: number;
  kind?: Gimmick; originX?: number; travel?: number; breakAt?: number;
  launchSpeed?:number;
  gate?:StellarSkill;
  tell?:StellarSkill;
  pulseAt?:number;
  steadyStellar?:true;
  stellarApproachY?:number;
  diveBonus?:true;
  melt?: number; // 0–2 while usable; 3 permanently retired
  meltFragile?: true;
  meltBreakAt?: number;
};
export const HOME_STAR_Y=HOME_STAR_METERS*10;
// The finale has one forgiving runway at the exact target height, rather
// than an optional random pad that could be overshot or destroyed.
const HOME_STAR_PAD:Platform=Object.freeze({id:-900000001,x:14,y:HOME_STAR_Y,width:WIDTH-28});
const STELLAR_SUMMIT_PAD:Platform=Object.freeze({...HOME_STAR_PAD,y:STELLAR_SUMMIT_METERS*10});
const EARLY_OPTIONS: Partial<Record<number,Gimmick>> = {
  2:'moving',4:'crumble',5:'ice',8:'moving',
  10:'blink',11:'blink',12:'blink',13:'blink',
  14:'boost',15:'boost',16:'boost',17:'boost',18:'boost',
};
export function routeMotif(id:number) {
  return id<3?'tutorial':id<6?'short-short-long':id<10?'wall-rebound':
    id<14?'blink-timing':id<19?'boost-bypass':'open';
}
const MIXED_OPTIONS: readonly Gimmick[] = ['moving','blink','crumble','ice','boost','spike',
  'moving-ice','moving-blink','crumble-boost'];
export const BOOST_SPEED = 1620;
export const PLATFORM_WIDTHS = [56,74,94,114] as const;
export const SPIKE_RUNWAY_METERS=1100;
export const REST_PLATFORM_WIDTH=182;
export const moves = (p:Platform) => p.kind==='moving'||p.kind==='moving-ice'||p.kind==='moving-blink';
export const slips = (p:Platform) => p.kind==='ice'||p.kind==='moving-ice';
export const crumbles = (p:Platform) => p.kind==='crumble'||p.kind==='crumble-boost';
export const boosts = (p:Platform) => p.kind==='boost'||p.kind==='crumble-boost'||p.kind==='wormhole';
export const blinks = (p:Platform) => p.kind==='blink'||p.kind==='moving-blink';
const EASE = (t:number) => t*t*(3-2*t);
export function blinkState(p:Platform,frame:number) {
  if(!blinks(p)) return {solid:true,phase:'solid',alpha:1} as const;
  const frameInCycle=(frame+Math.abs(p.id)*37)%246;
  if(frameInCycle<112) return {solid:true,phase:'solid',alpha:1} as const;
  if(frameInCycle<148) return {solid:true,phase:'fading',alpha:1-.40*EASE((frameInCycle-112)/36)} as const;
  if(frameInCycle<207) return {solid:false,phase:'ghost',alpha:.28} as const;
  return {solid:false,phase:'forming',alpha:.28+.29*EASE((frameInCycle-207)/39)} as const;
}
export type Gift = { id:number; x:number; y:number; value?:1|10; perched?:true };
export type GiftPickup = Gift & {credited:number};
export type Hint = { releaseAfter: number; landed: Motion; platform: Platform; flightFrames:number };
type Anchor = {platform:Platform; pose:Motion; flightFrames?:number;releaseAfter?:number; stellarRecipe?:StellarRecipe;diveRecipe?:StellarRecipe};
type Point = Pick<Motion,'x'|'y'>;
type Flight = {
  start:Point; crest:Point; target:Anchor; alternate?:Anchor; tick:number;
  descentFrom:Point; descentAt:number; wasHeld:boolean;
  cameraFrom:number; cameraTo:number;
};
const RESCUE_RISE = 44;
const RESCUE_DESCENT = 40;
const RESCUE_LENGTH = RESCUE_RISE+RESCUE_DESCENT;

const stand = (x: number, y: number, direction: Direction): Motion =>
  ({x, y, direction, vy: 0, ticks: 0, cut: false, landed: true});

function overlaps(x: number, p: Platform): boolean {
  return x + RADIUS > p.x && x - RADIUS < p.x + p.width;
}

function horizontal(s: Motion, speed = H_SPEED): [number, Direction] {
  const x = s.x + s.direction * speed;
  if (x < LOW_X) return [2 * LOW_X - x, 1];
  if (x > HIGH_X) return [2 * HIGH_X - x, -1];
  return [x, s.direction];
}

export function step(s: Motion, held: boolean, platforms: readonly Platform[], xOverride?:number): Motion {
  const support = s.landed && platforms.find(p => p.y === s.y && overlaps(s.x, p));
  const boost = support && boosts(support);
  const [x, direction] = xOverride===undefined
    ? horizontal(s,support&&slips(support)?H_SPEED*1.72:H_SPEED)
    : [Math.max(LOW_X,Math.min(HIGH_X,s.x+s.direction*xOverride)),s.direction];
  if (s.landed && !held && !boost && platforms.some(p => p.y === s.y && overlaps(x, p))) {
    return stand(x, s.y, direction);
  }
  const ticks = s.landed ? 1 : s.ticks + 1;
  const cut = s.landed ? Boolean(boost || !held) : s.cut || !held;
  let vy = s.landed ? (boost ? support.launchSpeed??BOOST_SPEED : held ? 330 : 0) : s.vy;
  if (held && !cut && ticks <= 6) vy = Math.min(890, vy + 100);
  if (cut && !s.cut && !s.landed && vy > 0) vy *= 0.42;
  vy -= 1300 / 60;
  const y = s.y + vy / 60;
  if (vy <= 0) {
    let landing: Platform | undefined;
    for (const p of platforms) {
      if (s.y >= p.y && y <= p.y && overlaps(x, p) && (!landing || p.y > landing.y)) landing = p;
    }
    if (landing) return stand(x, landing.y, direction);
  }
  return {x, y, direction, vy, ticks, cut, landed: false};
}

export function seedRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export const startingPlatform: Platform = {id: 0, x: 88, y: 0, width: 224};
export const startingMotion = (): Motion => stand(200, 0, 1);

function trace(origin: Motion, hold: number): Motion[] {
  const course: Motion[] = [];
  let s = origin;
  for (let i = 0; i < 110 && (i < 2 || s.y > origin.y); i++) {
    s = step(s, i < hold, []);
    course.push(s);
  }
  return course;
}

export function planNext(origin: Motion, id: number, random: () => number, previous: Platform, stellar=false): Hint {
  const difficulty = Math.min(1, origin.y / 14000);
  const baseCenter = previous.x + previous.width / 2;
  const finalTier=stellar?3:finalAscentTier(origin.y);
  // Keep a breather between clusters; the last tier tightens normal pads, not the route's existence.
  const finalWidth=[0,10,14,20][finalTier];
  const finalGap=[0,12,17,23][finalTier];
  const altitudePressure=Math.min(1,Math.max(0,(origin.y-SPIKE_RUNWAY_METERS*10)/34000));
  const wideRest=origin.y>=SPIKE_RUNWAY_METERS*10&&id%23===0;
  let fallback: Hint | undefined;
  let widestStagger = -1;
  const motif=routeMotif(id);
  const short=motif==='short-short-long'&&id!==5;
  const long=motif==='short-short-long'&&id===5;
  const wall=motif==='wall-rebound';
  const blink=motif==='blink-timing';
  const early=motif!=='open'&&motif!=='tutorial';
  for (let tryNo = 0; tryNo < 9; tryNo++) {
    const roll=random();
    const hold=tryNo===8?9:short?7+Math.floor(roll*3):long||wall?13+Math.floor(roll*8):
      blink?8+Math.floor(roll*4):7+Math.floor(roll*(7+difficulty*10));
    const course = trace(origin, hold);
    const apex = Math.max(...course.map(s => s.y));
    const lo = Math.max(origin.y + MIN_GAP, apex - (long?39:wall||short?68:blink?62:67) + difficulty * 10+finalGap);
    const hi = apex - (short?29:wall?43:blink?29:19);
    if (hi < lo) continue;
    const y = Math.floor(lo + (hi - lo) * random());
    const crossing = course.find(s => s.vy < 0 && s.y <= y);
    if (!crossing) continue;
    const sizeRoll=random();
    const sizes=PLATFORM_WIDTHS;
    const normalWidth=id<=2?132:wideRest?REST_PLATFORM_WIDTH:tryNo===8?114:short?sizes[id===3?1:0]:long?sizes[3]:
      wall?sizes[crossing.direction!==origin.direction?3:1+id%2]:
      blink?sizes[[2,1,2,3][id-10]]:
      early?sizes[[2,1,0,3,2][id-14]]:
      sizes[Math.min(3,Math.max(0,Math.floor(sizeRoll*(4-.9*difficulty)-altitudePressure*1.22))+Number(difficulty<.4&&sizeRoll<.15))];
    // The final room is tighter, but every shorter pad still goes through
    // the same collision solver and retains the occasional recovery rest.
    const width=finalTier&&!wideRest?Math.max(44,normalWidth-finalWidth):normalWidth;
    const offset=(random()-.5)*(width-42);
    const x = Math.min(WIDTH - width, Math.max(0, Math.round(crossing.x - width / 2 + offset)));
    const platform = {id, x, y, width};
    let s = origin;
    for (let i = 0; i < course.length; i++) {
      s = step(s, i < hold, [platform]);
      if (!s.landed) continue;
      const hint = {releaseAfter: hold, landed: s, platform, flightFrames:i+1};
      const stagger = Math.abs(x + width / 2 - baseCenter);
      const bounced=s.direction!==origin.direction;
      if (stagger >= PREFERRED_STAGGER && (!wall||bounced)) return hint;
      const score=stagger+(wall&&bounced?400:0);
      if (score > widestStagger) {
        widestStagger = score;
        fallback = hint;
      }
      break;
    }
  }
  if (fallback) return fallback;
  throw new Error('Generator invariant: no reachable platform');
}


// Certify each special edge using the same one-button skills and collision step
// as Run. A three-press-wide recipe is required, not a one-frame solution.
export function planStellarGate(origin:Motion,base:Platform,id:number,skill:StellarSkill,view:number,goalY?:number):(Hint & {recipe:StellarRecipe})|undefined {
  const distance=origin.direction===1?HIGH_X-origin.x:origin.x-LOW_X;
  if(skill==='wall'&&(distance<15||distance>165))return;
  const holdOptions=[15,20,10,24,7,27];
  for(const hold of holdOptions){
    const paths=new Map<number,{course:Motion[];activated:boolean}>();
    const first=hold+2,last=skill==='wall'?100:53;
    for(let tap=first;tap<=last;tap++){
      let body=origin,mask=0,camera=origin.y-view*.36;
      const course:Motion[]=[];
      const wall=new WallBoost(),air=new AirJump(),dive=new ReverseDive();
      for(let i=0;i<170;i++){
        const held=i<hold||(i>=tap&&i<(skill==='dive'?tap+86:tap+1));
        const prev=body,steer=prev.landed?undefined:dive.horizontal(held);
        body=step(steer?{...prev,direction:steer.direction}:prev,held,[],steer?.speed);
        const bounced=!steer&&!prev.landed&&prev.direction!==body.direction;
        const descending=prev.vy<0&&body.vy<0;
        const w=wall.update({frame:i,peak:origin.y,held,airborne:body.y>=camera-view*.83&&
          (!descending||screenY(body.y,camera,view)-RADIUS*2<view),descending,
          contact:bounced?(body.direction===1?'left':'right'):undefined});
        if(w.launch){mask|=1;body={...body,vy:WALL_BOOST_SPEED,cut:true};}
        if(air.update({peak:origin.y,held,airborne:body.y>=camera-view*.83,fromGround:prev.landed,
          wallLaunch:Boolean(w.launch),upwardVelocity:body.vy})){
          mask|=2;body={...body,vy:AIR_JUMP_SPEED,cut:true};dive.arm(origin.y,body.direction);
        }
        const turn=dive.beginDescent(held,screenY(body.y,camera,view)<view,body.vy);
        if(turn){mask|=4;body={...body,direction:turn};}
        course.push(body);
        camera=Math.max(camera,body.y-view*.36);
        if(body.y<origin.y-5||body.y<camera-view*.83)break;
      }
      paths.set(tap,{course,activated:Boolean(mask&SKILL_BIT[skill])&&
        (skill==='wall'||!(mask&1))});
    }
    for(let tap=first+1;tap<last;tap++){
      const batch=[paths.get(tap-1)!,paths.get(tap)!,paths.get(tap+1)!];
      if(batch.some(path=>!path.activated))continue;
      const minPeak=Math.min(...batch.map(p=>Math.max(...p.course.map(m=>m.y))));
      for(const y of goalY===undefined?[63,85,107,126,145,163,181,200].map(margin=>Math.floor(minPeak-margin)):[goalY]){
        if(y>minPeak-19)continue;
        if(y-origin.y<(skill==='wall'?412:328))continue;
        const hits=batch.map(({course})=>{
          const tick=course.findIndex((m,i)=>i>0&&m.vy<0&&m.y<=y&&course[i-1].y>=y);
          return tick<0?undefined:{tick,pose:course[tick]};
        });
        if(hits.some(h=>!h))continue;
        const mid=hits[1]!,width=skill==='dive'?88:76;
        // A touchdown must tolerate adjacent input frames; avoid immediately
        // stranding the player at the edge of the next launch pad.
        const x=Math.max(6,Math.min(WIDTH-width-6,Math.round(mid.pose.x-width/2)));
        if(hits.some(h=>h!.pose.x<x+9||h!.pose.x>x+width-9))continue;
        const platform:Platform={id,x,y,width,gate:skill};
        const pose=stand(mid.pose.x,y,mid.pose.direction);
        return {platform,landed:pose,flightFrames:mid.tick+1,releaseAfter:hold,
          recipe:{hold,tap,release:skill==='dive'?tap+86:tap+1,flightFrames:mid.tick+1}};
      }
    }
  }
  return undefined;
}

/** Non-dive and dive routes must both touch the same solid shelf. The
 *  undecorated flight is canonical, so the boost cannot be a requirement. */
function planDiveBonus(origin:Motion,base:Platform,id:number,view:number) {
  const air=planStellarGate(origin,base,id,'air',view);
  if(!air)return;
  const dive=planStellarGate(origin,base,id,'dive',view,air.platform.y);
  const left=Math.min(air.platform.x,dive?.platform.x??air.platform.x);
  const right=Math.max(air.platform.x+air.platform.width,
    dive?dive.platform.x+dive.platform.width:air.platform.x+air.platform.width);
  const p=air.platform;
  if(dive){
    p.x=Math.max(10,left-9);
    p.width=Math.min(WIDTH-10,right+9)-p.x;
    p.diveBonus=true;
  }
  // Even if this particular row can't offer a certified dive, it never
  // reverts to a dive gate.
  delete p.gate;
  return {...air,diveRecipe:dive?.recipe};
}

function planDiveReturnLedge(origin:Motion,y:number,id:number):Hint {
  // This broad main-route ledge is below the 996px boost crest, but above
  // the culling boundary even on the shortest supported viewport.
  const platform:Platform={id,x:12,y,width:WIDTH-24};
  for(const hold of [8,10,12,14,16,18,20,22,24,26]){
    const course=trace(origin,hold);
    const peak=Math.max(...course.map(m=>m.y));
    if(peak<y+18||peak>y+70)continue;
    const i=course.findIndex((m,i)=>i>0&&m.vy<0&&m.y<=y&&course[i-1].y>=y);
    if(i<0)continue;
    const pose=course[i];
    return {platform,landed:stand(pose.x,y,pose.direction),flightFrames:i+1,releaseAfter:hold};
  }
  throw new Error('Generator invariant: no dive boost return ledge');
}

function planWormholeExit(origin:Motion,base:Platform,id:number):Hint {
  const course:Motion[]=[];
  let body=origin;
  for(let i=0;i<285;i++){
    body=step(body,false,[base]);course.push(body);
    if(body.vy<=0&&body.y<origin.y+1250)break;
  }
  const apex=Math.max(...course.map(m=>m.y));
  const y=Math.floor(apex-64),width=WIDTH-28;
  const index=course.findIndex((m,i)=>i>0&&m.vy<0&&m.y<=y&&course[i-1].y>=y);
  if(index<0)throw new Error('No wormhole exit');
  const pose=course[index],x=Math.max(10,Math.min(WIDTH-width-10,Math.round(pose.x-width/2)));
  return {platform:{id,x,y,width},landed:stand(pose.x,y,pose.direction),flightFrames:index+1,releaseAfter:0};
}

export function spikeBounds(p:Platform) {
  const width=Math.min(24,p.width*.24);
  return {x:p.x+(p.width-width)/2,width};
}

const hitsSpike=(motion:Motion,p:Platform)=>{
  if(!motion.landed||motion.y!==p.y||!overlaps(motion.x,p))return false;
  const {x,width}=spikeBounds(p);
  return motion.x+RADIUS>x&&motion.x-RADIUS<x+width;
};

type RunwayRoute={wait:number;hold:number;approach:number;walk:number;hop:number;cross:number;exitWait:number;exitHold:number;exit:number};

export function verifyRunway(origin:Motion,base:Platform,main:Platform,pad:Platform,wantsExit=true, onlyHold?:number,
    specials:readonly Platform[]=[]):RunwayRoute|undefined{
  const obstacles=specials.filter(p=>p!==pad&&p.y>=base.y&&p.y<main.y+MIN_GAP).map(p=>
    p.travel?{...p,x:(p.originX??p.x)-p.travel,width:p.width+p.travel*2}:p);
  const lane=[base,main,pad,...obstacles];
  const middle=pad.x+pad.width/2;
  const exitCache=new Map<string,ReturnType<typeof findExit>>();
  const radius=spikeBounds(pad).width/2+RADIUS;
  function findExit(pose:Motion){
    if(!wantsExit)return {exitWait:0,exitHold:0,exit:0};
    let stand=pose;
    for(let wait=0;wait<=16&&stand.landed&&!hitsSpike(stand,pad);wait++){
      if(wait%4===0) for(const hold of [5,8,12,17,25,26]){
        let jumping=stand;
        for(let i=0;i<100;i++){
          jumping=step(jumping,i<hold,lane);
          if(jumping.y>=main.y+MIN_GAP-1)break;
          if(jumping.landed){
            if(jumping.y===main.y&&overlaps(jumping.x,main)) return {exitWait:wait,exitHold:hold,exit:i+1};
            break;
          }
          if(jumping.y<stand.y-2)break;
        }
      }
      stand=step(stand,false,lane);
    }
  }
  const exits=(pose:Motion)=>{
    const key=pose.x+':'+pose.direction;
    if(!exitCache.has(key))exitCache.set(key,findExit(pose));
    return exitCache.get(key);
  };
  let starting=origin;
  for(let wait=0;wait<=(onlyHold===undefined?16:0)&&starting.landed;wait++){
    if(wait%4===0)for(const hold of onlyHold===undefined?[5,7,9,13,20,24,26]:[onlyHold]){
      let entering=starting,approach=0;
      for(let i=0;i<96;i++){
        entering=step(entering,i<hold,lane);
        if(entering.y>=main.y+MIN_GAP-1)break;
        if(entering.landed){
          if(entering.y===pad.y&&overlaps(entering.x,pad)&&!hitsSpike(entering,pad))approach=i+1;
          break;
        }
        if(entering.y<origin.y-2)break;
      }
      if(!approach)continue;
      const side=entering.x<middle?-1:1;
      if(side===entering.direction) continue;
      let at=entering;
      for(let walk=0;walk<=23&&at.landed&&!hitsSpike(at,pad);walk++){
        if(Math.abs(at.x-middle)<=radius+14)
        for(const hop of [3,4,5]){
          let jumping=at;
          for(let i=0;i<55;i++){
            jumping=step(jumping,i<hop,lane);
            if(jumping.y>=main.y+MIN_GAP-1)break;
            if(jumping.landed){
              if(jumping.y===pad.y&&overlaps(jumping.x,pad)&&!hitsSpike(jumping,pad)&&Math.sign(jumping.x-middle)===-side){
                // A sustained press from the same takeoff must overshoot this
                // safe wing; otherwise it is not a meaningful short-hop choice.
                let long=at;
                for(let n=0;n<102;n++){
                  long=step(long,n<26,lane);
                  if(long.landed||long.y<pad.y-2)break;
                }
                const alsoLands=long.landed&&long.y===pad.y&&overlaps(long.x,pad)&&
                  !hitsSpike(long,pad)&&Math.sign(long.x-middle)===-side;
                const exit=alsoLands?undefined:exits(jumping);
                if(exit)return {wait,hold,approach,walk,hop,cross:i+1,...exit};
              }
              break;
            }
            if(jumping.y<pad.y-2)break;
          }
        }
        at=step(at,false,lane);
      }
    }
    starting=step(starting,false,[base]);
  }
}

function spikeRunway(origin:Motion,base:Platform,main:Platform,specials:readonly Platform[]=[]) {
  if(base.y<SPIKE_RUNWAY_METERS*10)return;
  const width=126;
  const left=main.x-SIDE_BY_SIDE_GAP,right=WIDTH-(main.x+main.width+SIDE_BY_SIDE_GAP);
  const sides:Platform[]=[];
  if(left>=width)sides.push({id:-main.id,x:(left-width)/2,y:main.y,width,kind:'spike'});
  if(right>=width)sides.push({id:-main.id,x:WIDTH-(right+width)/2,y:main.y,width,kind:'spike'});
  for(const pad of sides) if(verifyRunway(origin,base,main,pad,true,undefined,specials)) return pad;

  // If the side gaps are too narrow, use a clearly lower shelf. The prior
  // canonical jump rises less than 69px beyond its landing, and the current
  // canonical jump lands on main above the runway before it could hit it.
  // It follows that this lowering cannot intercept either canonical jump.
  for(const gap of [74,91]){
    const y=base.y+gap;
    if(main.y-y<24)continue;
    for(const hold of [5,7,9,13]){
      const land=trace(origin,hold).find(s=>s.vy<0&&s.y<=y&&s.y>base.y);
      if(!land)continue;
      for(const shift of [42,50,33]){
        const x=Math.max(0,Math.min(WIDTH-width,land.x+land.direction*shift-width/2));
        const pad:Platform={id:-main.id,x,y,width,kind:'spike'};
        if(verifyRunway(origin,base,main,pad,true,hold,specials))return pad;
      }
    }
  }
}

function optionalPlatform(from: Motion, base: Platform, main: Platform, index: number,
    allowSpike:boolean, specials:readonly Platform[]): Platform | undefined {
  const scripted=EARLY_OPTIONS[main.id];
  const tier=finalAscentTier(main.y);
  // Add side routes on previously empty rows, without changing the
  // tutorial and authored jump motifs. Do not turn every tier into a fork.
  const addedRow=!scripted&&main.id%2!==0&&main.id>=19&&(tier>=2||main.id%6!==1);
  if (!scripted && (main.id<10 || (main.id%2!==0&&!addedRow))) return;
  const zone=main.y>=8000?3:main.y>=5500?2:main.y>=3000?1:0;
  const poolSize=Math.min(6+zone,MIXED_OPTIONS.length);
  // Odd-row additions use their own rotation; the even-row selection
  // and its accounting stay independent of these additional candidates.
  const sidePool=zone===0?[0,1,2,3,4]:zone===1?[0,1,2,3,4,6]:
    zone===2?[0,1,2,3,4,6,7]:[0,1,2,3,4,6,7,8];
  const angle=Math.floor(main.id/2);
  const raw=scripted??MIXED_OPTIONS[addedRow?
    sidePool[(angle+Math.floor(angle/7))%sidePool.length]:(angle+Math.floor(index/7))%poolSize];
  if(raw==='spike'&&allowSpike&&!tier&&main.id%4===0){
    const runway=spikeRunway(from,base,main,specials);
    if(runway)return runway;
  }
  // Alternate easy-to-read pairs rather than rolling a random stack of effects.
  const pair=main.id%6;
  const lateMix: readonly Gimmick[]=['moving-blink','moving-ice','crumble-boost','blink','moving-blink','moving-ice'];
  const useCombo=tier>=3||tier===2&&pair!==3||tier===1&&pair%3!==1;
  const kind=scripted||!useCombo?(raw==='spike'?'crumble':raw):lateMix[pair];
  const sliding=kind==='moving'||kind==='moving-ice'||kind==='moving-blink';
  const width=kind==='blink'?64:sliding?74:80;
  const left=main.x-SIDE_BY_SIDE_GAP;
  const right=WIDTH-(main.x+main.width+SIDE_BY_SIDE_GAP);
  // A full moving envelope or static hazard leaves the same 56px gap.
  const onLeft=left>right;
  const space=Math.max(left,right);
  if(space<width+8) return;
  const travel=sliding?Math.min(25,(space-width)/2):0;
  const x=onLeft?(space-width)/2:WIDTH-space/2-width/2;
  const options:Platform[]=[{id:-main.id,x,y:main.y,width,kind,originX:x,travel}];
  // Offer narrow static alignments near either end of the same safe lane.
  // Every variant retains full side separation from the required landing.
  if(addedRow||tier){
    const min=onLeft?travel:WIDTH-space+travel,max=min+space-width-2*travel;
    for(const align of [min,max])if(Math.abs(x-align)>4)
      options.push({...options[0],x:align,originX:align});
  }
  let ground = from;
  // Sample realistic one-button alternatives while applying the same
  // sustained boost live gameplay applies after the 400m milestone.
  const holds=from.y>=LONG_JUMP_METERS*10-300
    ?[7,10,14,19,25,27,34,48,4,5,6,8,9,11,12,15,17,21,23,24,26]
    :[7,10,14,19,25,34,48];
  for (let wait = 0; wait <= 32 && ground.landed; wait++) {
    if (wait % 4 === 0) for (const hold of holds) {
      let player = ground;
      const charge=new LongJump();
      for (let frame = 0; frame < 80; frame++) {
        const was=player,held=frame<hold;
        player=step(player,held,[base,main]);
        if(charge.update({peak:Math.max(from.y,player.y),held,airborne:!player.landed,
          fromGround:was.landed,ordinary:true,upwardVelocity:player.vy})){
          player={...player,vy:LONG_JUMP_SPEED,cut:true};
        }
        if(!player.landed&&was.y>=main.y&&player.vy<=0&&player.y<=main.y){
          const option=options.find(p=>overlaps(player.x,p));
          if(option)return option;
        }
        if(player.landed)break;
        if (player.y < from.y - 2) break;
      }
    }
    ground = step(ground, false, [base]);
  }
}

function lowerBoost(origin:Motion,main:Platform,offset:number):Platform|undefined {
  // This visible shelf is below the main landing, but higher than the
  // previous canonical jump's apex above its own landing. The mandatory
  // trajectory can neither hit it on the way up nor land on it before main.
  const y=origin.y+72+offset*9;
  if(main.y<y+25) return;
  const cross=trace(origin,5+offset).find(s=>s.vy<0&&s.y<=y);
  if(!cross||cross.y<=origin.y) return;
  const width=60;
  const x=Math.max(0,Math.min(WIDTH-width,cross.x-width/2+(offset-1)*15));
  return {id:-main.id,x,y,width,kind:'boost'};
}

type BoostRecipe={wait:number;hold:number;approach:number;flight:number;targetId:number;exitId?:number;exitWait?:number;exitHold?:number};
export function verifiedBoost(origin:Motion,base:Platform,option:Platform,required:readonly Platform[],
  specials:readonly Platform[]=[],view=600,canonicalCost?:(id:number)=>number|undefined,largeOnly=false,acceptApproach?:(r:BoostRecipe)=>boolean):BoostRecipe|undefined {
  const startId=-option.id;
  const landingRow=required.find(p=>p.id===startId);
  if(!landingRow) return;
  // Cached conservative geometry: expanding moving envelopes can only remove
  // a shortcut. Ghost/full states never create an untested landing.
  const nearby=specials.filter(p=>p!==option&&p.y>=origin.y&&p.y<option.y+1320).map(p=>
    p.travel?{...p,x:(p.originX??p.x)-p.travel,width:p.width+2*p.travel}:p);
  const ahead=required.filter(p=>p.y>=origin.y&&p.y<option.y+1320);
  const world=[...ahead,option,...nearby];
  const initialCamera=Math.max(0,origin.y+69-view*.36);
  const visible=(camera:number)=>world.filter(p=>screenY(p.y,camera,view)<view);
  let start=origin;
  for(let wait=0;wait<=32&&start.landed;wait++){
    if(wait%2===0) for(const hold of largeOnly?[5,7,10,13,16,19,23,25]:[5,7,10,13,16,19,25,34,48]){
      let motion=start,landedAt=0,camera=initialCamera;
      for(let frame=0;frame<105;frame++){
        motion=step(motion,frame<hold,visible(camera));
        camera=Math.max(camera,motion.y-view*.36);
        if(motion.landed){if(motion.y===option.y&&overlaps(motion.x,option))landedAt=frame+1;break;}
        if(motion.y<origin.y-2) break;
      }
      if(!landedAt) continue;
      if(acceptApproach){
        const approach={wait,hold,approach:landedAt,flight:0,targetId:0};
        if(acceptApproach(approach))return approach;
        continue;
      }
      for(let frame=0;frame<164;frame++){
        motion=step(motion,false,visible(camera));
        camera=Math.max(camera,motion.y-view*.36);
        if(motion.landed){
          const target=ahead.find(p=>p.y===motion.y&&overlaps(motion.x,p));
          // Verify the bypass skips a full required platform instead of
          // granting only a bigger-looking jump onto the adjacent row.
          if(target&&target.id>=startId+2&&(!largeOnly||target.y-option.y>475)){
            let baseline=0;
            for(let id=base.id+1;id<=target.id;id++){
              const cost=canonicalCost?.(id);
              if(cost===undefined){baseline=canonicalCost?-1:Infinity;break;}
              baseline+=cost;
            }
            if(wait+landedAt+frame+1<baseline){
              const exit=largeOnly?shelfExit(motion,target,target,ahead,world,camera,view):undefined;
              if(!largeOnly||exit)
                return {wait,hold,approach:landedAt,flight:frame+1,targetId:target.id,...exit};
            }
          }
          break;
        }
        if(motion.y<option.y-2)break;
      }
    }
    start=step(start,false,[base]);
  }
}

export type LongShelfRecipe={platform:Platform;fromId:number;approach:number;exitId:number;exitWait:number;exitHold:number;exitFrames:number};
const LONG_SHELF_MIN_RISE=312; // ordinary full-hold apex is just below 300px
const LONG_SHELF_MAX_RISE=428; // leave 22px beneath the charged apex

/** Validate an optional shelf and its return to real higher primary ground. */
export function verifiedLongShelf(origin:Motion,base:Platform,row:Platform,required:readonly Platform[],
    specials:readonly Platform[],view=600):LongShelfRecipe|undefined{
  const rise=row.y-origin.y;
  if(origin.y<LONG_JUMP_METERS*10||rise<LONG_SHELF_MIN_RISE||rise>LONG_SHELF_MAX_RISE)return;
  const cameraStart=Math.max(0,origin.y+69-view*.36);
  const nearby=specials.filter(p=>p.y>=origin.y&&p.y<=row.y+302).map(p=>
    p.travel?{...p,x:(p.originX??p.x)-p.travel,width:p.width+p.travel*2,kind:undefined}:p);
  const ahead=required.filter(p=>p.y>=origin.y&&p.y<=row.y+302);
  const width=68,id=-3_000_000-row.id;
  for(const edge of [row.x-SIDE_BY_SIDE_GAP-width,row.x+row.width+SIDE_BY_SIDE_GAP,8,WIDTH-width-8]){
    if(edge<0||edge+width>WIDTH||(edge+width+SIDE_BY_SIDE_GAP>row.x&&edge<row.x+row.width+SIDE_BY_SIDE_GAP))continue;
    if(nearby.some(p=>p.y===row.y&&p.x<edge+width+RADIUS&&p.x+p.width>edge-RADIUS))continue;
    const shelf:Platform={id,x:edge,y:row.y,width,kind:'long-shelf'};
    const world=[...ahead,...nearby,shelf];
    let body=origin,camera=cameraStart;
    const charge=new LongJump();
    for(let frame=0;frame<112;frame++){
      const prior=body;
      const held=frame<LONG_JUMP_HOLD_FRAMES;
      body=step(body,held,visibleAt(world,camera,view));
      if(charge.update({peak:Math.max(origin.y,body.y),held,airborne:!body.landed,fromGround:prior.landed,ordinary:true,upwardVelocity:body.vy})){
        body={...body,vy:LONG_JUMP_SPEED,cut:true};
      }
      camera=Math.max(camera,body.y-view*.36);
      if(body.landed){
        if(body.y!==shelf.y||!overlaps(body.x,shelf))break;
        let ready=body;
        for(let wait=0;wait<=20&&ready.landed;wait++){
          if(wait%2===0)for(const hold of [6,8,12,16,22]){
            let next=ready,outCam=camera;
            for(let exit=0;exit<106;exit++){
              next=step(next,exit<hold,visibleAt(world,outCam,view));
              outCam=Math.max(outCam,next.y-view*.36);
              if(next.landed){
                const target=ahead.find(p=>p.id>row.id&&p.y===next.y&&overlaps(next.x,p));
                if(target)return {platform:shelf,fromId:base.id,approach:frame+1,
                  exitId:target.id,exitWait:wait,exitHold:hold,exitFrames:exit+1};
                break;
              }
              if(next.y<shelf.y-3)break;
            }
          }
          ready=step(ready,false,[shelf]);
        }
        break;
      }
      if(body.y<origin.y-3)break;
    }
  }
}

type SkillShelfRecipe = {platform:Platform;fromId:number;hold:number;tap:number;landing:Motion;exitId:number;exitWait:number;exitHold:number};
const AIR_SHELF_MIN_RISE=301;
const AIR_SHELF_MAX_RISE=424;
const WALL_SHELF_MIN_RISE=460;
const WALL_SHELF_MAX_RISE=595;

function shelfExit(landing:Motion,shelf:Platform,row:Platform,ahead:readonly Platform[],
    all:readonly Platform[],camera:number,view:number) {
  let ready=landing;
  for(let wait=0;wait<=16&&ready.landed;wait++){
    if(wait%2===0)for(const exitHold of [7,10,15,21,26]){
      let out=ready,outCam=camera;
      for(let n=0;n<92;n++){
        out=step(out,n<exitHold,visibleAt(all,outCam,view));
        outCam=Math.max(outCam,out.y-view*.36);
        if(out.landed){
          const to=ahead.find(p=>p.id>row.id&&p.y===out.y&&overlaps(out.x,p));
          if(to)return {exitId:to.id,exitWait:wait,exitHold};
          break;
        }
        if(out.y<shelf.y-3)break;
      }
    }
    ready=step(ready,false,[shelf]);
  }
}

function visibleAt(world:readonly Platform[],camera:number,view:number) {
  return world.filter(p=>screenY(p.y,camera,view)<view);
}

/** A conservative two-leg proof with the real fixed-step motion and fresh-press priority. */
export function verifiedAirShelf(origin:Motion,base:Platform,row:Platform,required:readonly Platform[],
    specials:readonly Platform[],view=600):SkillShelfRecipe|undefined {
  const rise=row.y-origin.y;
  if(origin.y<AIR_JUMP_METERS*10||rise<AIR_SHELF_MIN_RISE||rise>AIR_SHELF_MAX_RISE)return;
  const ahead=required.filter(p=>p.y>=origin.y&&p.y<=row.y+310);
  const near=specials.filter(p=>p.y>=origin.y&&p.y<=row.y+310).map(p=>
    p.travel?{...p,x:(p.originX??p.x)-p.travel,width:p.width+p.travel*2}:p);
  const world=[...ahead,...near];
  const cameraStart=Math.max(0,origin.y+69-view*.36);
  const width=69;
  const id=-1_000_000-row.id;
  for(const x of [row.x-SIDE_BY_SIDE_GAP-width,row.x+row.width+SIDE_BY_SIDE_GAP,12,WIDTH-width-12]){
    if(x<0||x+width>WIDTH||!(x+width+SIDE_BY_SIDE_GAP<=row.x||x>=row.x+row.width+SIDE_BY_SIDE_GAP))continue;
    if(near.some(p=>p.y===row.y&&p.x<x+width+RADIUS&&p.x+p.width>x-RADIUS))continue;
    const shelf:Platform={id,x,y:row.y,width,kind:'air-shelf'};
    const all=[...world,shelf];
    for(const hold of [8,13,19,23])for(const tap of [20,25,30,36,42]){
      if(tap<=hold)continue;
      let motion=origin,camera=cameraStart,usedAir=false;
      const wall=new WallBoost(),air=new AirJump();
      for(let frame=0;frame<112;frame++){
        const held=frame<hold||frame===tap;
        const prior=motion;
        motion=step(motion,held,visibleAt(all,camera,view));
        const bounced=!prior.landed&&!motion.landed&&prior.direction!==motion.direction;
        const kick=wall.update({frame,peak:motion.y,held,airborne:!motion.landed,
      contact:bounced?(motion.direction===1?'left':'right'):undefined});
        if(kick.launch)break;
        if(air.update({peak:motion.y,held,airborne:!motion.landed,fromGround:prior.landed,wallLaunch:false,upwardVelocity:motion.vy})){
          if(frame!==tap)break;
          usedAir=true;
          wall.spend();
          motion={...motion,vy:AIR_JUMP_SPEED,cut:true};
        }
        camera=Math.max(camera,motion.y-view*.36);
        if(motion.landed){
          if(usedAir&&motion.y===shelf.y&&overlaps(motion.x,shelf)){
            const exit=shelfExit(motion,shelf,row,ahead,all,camera,view);
            if(exit)return {platform:shelf,fromId:base.id,hold,tap,landing:motion,...exit};
          }
          break;
        }
        if(motion.y<origin.y-3)break;
      }
    }
  }
}

/** A same-height optional shelf which only certifies after a real wall tap. */
export function verifiedWallShelf(origin:Motion,base:Platform,row:Platform,required:readonly Platform[],
    specials:readonly Platform[],view=600):SkillShelfRecipe|undefined {
  const rise=row.y-origin.y;
  if(origin.y<WALL_BOOST_METERS*10||rise<WALL_SHELF_MIN_RISE||rise>WALL_SHELF_MAX_RISE)return;
  const predictedContact=Math.floor((origin.direction===1?HIGH_X-origin.x:origin.x-LOW_X)/H_SPEED);
  if(predictedContact<7||predictedContact>55)return;
  const ahead=required.filter(p=>p.y>=origin.y&&p.y<=row.y+310);
  // Assume every moving/blinking obstacle occupies its entire range, so a
  // candidate does not rely on any lucky phase of a changing obstacle.
  const near=specials.filter(p=>p.y>=origin.y&&p.y<=row.y+310).map(p=>
    p.travel?{...p,x:(p.originX??p.x)-p.travel,width:p.width+p.travel*2}:p);
  const world=[...ahead,...near];
  const cameraStart=Math.max(0,origin.y+69-view*.36);
  const width=70;
  for(const x of [row.x-SIDE_BY_SIDE_GAP-width,row.x+row.width+SIDE_BY_SIDE_GAP,5,WIDTH-width-5]){
    if(x<0||x+width>WIDTH||!(x+width+SIDE_BY_SIDE_GAP<=row.x||x>=row.x+row.width+SIDE_BY_SIDE_GAP))continue;
    if(near.some(p=>p.y===row.y&&p.x<x+width+RADIUS&&p.x+p.width>x-RADIUS))continue;
    const shelf:Platform={id:-2_000_000-row.id,x,y:row.y,width,kind:'wall-shelf'};
    const all=[...world,shelf];
    for(const hold of [6,10,15,19])for(const tap of [predictedContact,predictedContact+3,predictedContact+6]){
      if(tap<=hold)continue;
      let motion=origin,camera=cameraStart,usedWall=false;
      const wall=new WallBoost;
      for(let frame=0;frame<152;frame++){
        const held=frame<hold||frame===tap;
        const prior=motion;
        motion=step(motion,held,visibleAt(all,camera,view));
        const bounced=!prior.landed&&!motion.landed&&prior.direction!==motion.direction;
        const kick=wall.update({frame,peak:Math.max(origin.y,motion.y),held,airborne:!motion.landed,
      contact:bounced?(motion.direction===1?'left':'right'):undefined});
        if(kick.launch){
          usedWall=true;
          motion={...motion,vy:wallBoostVelocity(motion.vy),cut:true};
        }
        camera=Math.max(camera,motion.y-view*.36);
        if(motion.landed){
          if(usedWall&&motion.y===shelf.y&&overlaps(motion.x,shelf)){
            const exit=shelfExit(motion,shelf,row,ahead,all,camera,view);
            if(exit)return {platform:shelf,fromId:base.id,hold,tap,landing:motion,...exit};
          }
          break;
        }
        if(motion.y<origin.y-3)break;
      }
    }
  }
}

export function moveX(platform: Platform, tick: number): number {
  return (platform.originX ?? platform.x) + (platform.travel ?? 0) * Math.sin(tick / 48);
}

export class Run {
  public player = startingMotion();
  private readonly firstPlatform:Platform={...startingPlatform};
  public platforms: Platform[] = [this.firstPlatform];
  public specials: Platform[] = [];
  public frames = 0;
  public santaSpeed:1|2=1;
  public highest = 0;
  private carriedHeight=0;
  private readonly finaleEnabled:boolean;
  private readonly extended:boolean;
  public homeStarLanded=false;
  public get summitHeight(){return this.extended?STELLAR_SUMMIT_PAD.y:HOME_STAR_Y;}
  public get stellarActive(){return this.extended&&this.highest>=STELLAR_START_METERS*10;}
  public get blackHole(){return this.extended&&this.highest>=EVENT_HORIZON_METERS*10&&this.highest<WHITE_HOLE_METERS*10;}
  public get stellarSkill(){
    let next=this.platforms.find(p=>p.gate&&p.y>this.lastStellarLanding);
    // A strong chained jump can carry a required shelf below the camera.
    // It remains the current challenge while it is parked, not a bypass.
    for(const a of this.parkedAnchors){
      const p=a.platform;
      if(p.steadyStellar&&p.gate&&p.y>this.lastStellarLanding&&(!next||p.y<next.y))next=p;
    }
    return next;
  }
  public get stellarGateReady(){const p=this.stellarSkill;return !!p&&(p.steadyStellar||Boolean(this.stellarMask&SKILL_BIT[p.gate!]));}
  private get chasingPulsarGate(){
    const gate=this.stellarSkill;
    return this.skyLap===1&&gate?.steadyStellar?gate:undefined;
  }
  private pulseAttempt?:number;
  public get stellarPulse(){
    const gate=this.stellarSkill;
    if(!gate||gate.pulseAt===undefined||this.pulseAttempt!==gate.id||this.player.landed||
      this.flight||this.spikeStun)return;
    const remaining=gate.pulseAt-this.player.ticks;
    if(remaining>32||remaining< -13)return;
    return {y:gate.y+(gate.gate==='dive'?55:-142),remaining,live:remaining<=0,
      attuned:Boolean(this.stellarMask&SKILL_BIT[gate.gate!]),skill:gate.gate!};
  }
  private stellarMask=0;
  private lastGateY=STELLAR_START_METERS*10-650;
  private nextWormhole=0;
  private diveReturnY:number|undefined;
  private steadyAfterFirstWormhole=false;
  private stellarCatchupSpeed:number|undefined;
  private lastStellarLanding=0;
  public wormholeLaunch:{frame:number;x:number;y:number;speed:number}|undefined;
  public get summitPlatform():Platform|undefined {
    return this.finaleEnabled&&Math.max(this.highest,this.player.y)>=this.summitHeight-this.view*1.25 ? (this.extended?STELLAR_SUMMIT_PAD:HOME_STAR_PAD) : undefined;
  }
  private scoredHeight(y:number){return this.finaleEnabled?Math.min(this.summitHeight,y):y;}

  public get skyLap(){return this.carriedHeight>0?Math.floor(this.carriedHeight/this.summitHeight)+1:1;}
  public get mapSeed(){return this.seed;}
  public get scoreHeight(){return this.carriedHeight+this.highest;}
  public get skillPeak(){return Math.max(this.highest,this.practice||this.carriedHeight>0?HOME_STAR_METERS*10:0);}
  public gifts = 0;
  public giftItems: Gift[] = [];
  public giftPickups: GiftPickup[] = [];
  public heightCamera = 0;
  public over = false;
  public floor = 0;
  public meteor: MeteorNotice | undefined;
  public meteorImpact: MeteorImpact | undefined;
  public longJump: {frame:number;x:number;y:number}|undefined;
  private sustainedJump=new LongJump();
  public wallContact: WallEffect|undefined;
  public wallJump: WallEffect|undefined;
  public reverseDive: {frame:number;x:number;y:number}|undefined;
  public lastKick: {frame:number;x:number;y:number}|undefined;
  private recoveryKick=new LastKick();
  private diveCharge=new ReverseDive();
  public airJump: {frame:number;x:number;y:number}|undefined;
  private deepSpaceJump=new AirJump();
  public get wallHint():{side:WallSide;ready:boolean}|undefined {
    const p=this.player;
    const screen=screenY(p.y,this.heightCamera,this.view);
    if(this.over||this.flight||this.spikeStun||p.landed||screen<0||
      screen-RADIUS*2>=this.view||!this.wallBoost.available(Math.max(this.skillPeak,p.y)))return;
    const ready=this.wallBoost.inputWindow(this.frames+1);
    if(ready)return {side:ready,ready:true};
    const distance=p.direction===1?HIGH_X-p.x:p.x-LOW_X;
    if(distance>58)return;
    return {side:p.direction===1?'right':'left',ready:false};
  }
  public get airJumpReady(){return !this.flight&&this.deepSpaceJump.available(this.skillPeak);}
  private wallBoost=new WallBoost();
  public boostLaunch: {frame:number;platformId:number;x:number;y:number;dive?:true}|undefined;
  private pendingDiveBoost:{platform:Platform;landedFrame:number}|undefined;
  public get chargedDivePad(){return this.pendingDiveBoost?.platform.id;}
  private lookbackPeak=0;
  private lookbackWide=false;
  private springOrigin:number|undefined;
  private parkedAnchors:Anchor[]=[];
  private parkedSpecials:Platform[]=[];
  private previouslyVisible=new Set<Platform>();
  private visibleCamera=0;
  private meltVisits=new Map<Platform,boolean>(); // current offscreen visit and its deep charge only
  private boostCameraLead=false;
  public spikeStun: SpikeStun|undefined;
  public walkerHit: {frame:number;platformId:number;x:number;y:number}|undefined;
  public spikeHit: {frame:number;platformId:number;x:number;y:number}|undefined;
  public rescue: Rescue | undefined;
  private stock = 3;
  private lifeThreshold = 10;
  public rescueLanding: {frame:number;platformId:number} | undefined;
  private flight: Flight | undefined;
  private settleRescueCamera=false;
  public get extraLives() {return this.stock;}
  public get isPractice() {return this.practice;}
  private readonly practice:boolean;
  public get nextLifeAt() {return this.lifeThreshold<=MAX_RUN_GIFTS?this.lifeThreshold:undefined;}
  public get giftCapReached(){return this.gifts>=MAX_RUN_GIFTS;}
  public get rescueFlight():RescueFlight|undefined {
    const f=this.flight;
    if(f) return {phase:f.tick<RESCUE_RISE?'rise':'descent',targetId:f.target.platform.id,
      alternateId:f.tick<RESCUE_LENGTH-10?f.alternate?.platform.id:undefined,progress:f.tick/RESCUE_LENGTH};
  }

  private anchors = new Map<number,Anchor>([[0,{platform:this.firstPlatform,pose:startingMotion()}]]);
  private lastRetiredAnchor: Anchor | undefined;
  private meteorRecovery: {after:number;roll:number}|undefined;
  private meteorRandom: () => number;

  private tail = startingMotion();
  private previous = this.firstPlatform;
  private optionCount = 0;
  private lastRunwayRow=-Infinity;
  public recentLongShortcut:LongShelfRecipe|undefined;
  private consideredLongRow=0;
  private pendingBoosts:{option:Platform;from:Motion;base:Platform}[]=[];
  public earlyShortcut: (NonNullable<ReturnType<typeof verifiedBoost>> & {platformId:number;fromId:number})|undefined;
  private pendingLateBoosts:{option:Platform;from:Motion;base:Platform;placed:boolean}[]=[];
  private lastLargeBoostRow=-Infinity;
  private boostShelvesAbove=0;
  private boostShelvesBelow=0;
  public recentBoostChain: NonNullable<ReturnType<Run['planBoostChain']>>|undefined;
  public recentLargeBoost: Run['earlyShortcut'];
  private pendingWallRows:Platform[]=[];
  public recentWallShortcut:SkillShelfRecipe|undefined;
  private pendingAirRows:Platform[]=[];
  public recentAirShortcut:SkillShelfRecipe|undefined;
  private nextId = 1;
  private random: () => number;
  private giftRandom: () => number;
  public readonly fallingGift: FallingGift;
  public readonly giftFever:GiftFever;
  public readonly outerWalker:OuterWalker;
  private view: number;

  private readonly seed:number;

  constructor(seed:number, viewport = 600, practice=false, finaleEnabled=false, extended=false) {
    this.seed=seed;
    this.practice=practice;
    this.finaleEnabled=finaleEnabled;
    this.extended=extended;
    if(practice)this.stock=PRACTICE_START_LIVES;
    this.random = seedRandom(seed);
    this.giftRandom = seedRandom(seed ^ 0x2c9277b5);
    this.fallingGift = new FallingGift(seedRandom(seed ^ 0x8cc72949));
    this.giftFever=new GiftFever(seedRandom(seed ^ 0x3b85f1ca));
    this.outerWalker=new OuterWalker(seedRandom(seed ^ 0x5225c17b));
    this.meteorRandom = seedRandom(seed ^ 0xa96f4261);
    this.view = viewport;
    this.extend();
    this.rememberVisiblePlatforms();
  }

  /** Fresh practice checkpoints use the same seeded main route as a normal climb. */
  startPracticeAt(meters:number):boolean {
    if(!this.practice||this.frames!==0||this.highest!==0||!Number.isFinite(meters)||meters<=0)return false;
    const target=Math.min(this.summitHeight-160,Math.floor(meters*10));
    const pace=Math.max(160,this.view*.54);
    // Visit the generator's windows without stepping Santa, earning gifts,
    // advancing hazards, or charging the descent melt rules.
    for(let passes=0;this.tail.y<target+this.view*.52&&passes<1100;passes++){
      this.heightCamera+=pace;
      this.highest=this.heightCamera;
      this.visibleCamera=this.heightCamera;
      this.previouslyVisible.clear();
      this.meltVisits.clear();
      this.pruneBelowView();
      this.extend();
    }
    const eligible=this.platforms.flatMap(p=>{
      const a=this.anchors.get(p.id);
      return a?.platform===p&&p.y>=target&&p.y<this.summitHeight&&p.melt===undefined&&!p.launchSpeed?[a]:[];
    });
    const anchor=eligible.sort((a,b)=>a.platform.y-b.platform.y)[0];
    if(!anchor)return false;
    this.player={...anchor.pose};
    this.highest=anchor.platform.y;
    this.floor=anchor.platform.id;
    this.lastStellarLanding=anchor.platform.y;
    this.heightCamera=Math.max(0,this.player.y-this.view*.32);
    this.resetLookback();
    this.visibleCamera=this.heightCamera;
    this.previouslyVisible.clear();
    this.pruneBelowView();
    if(this.stellarActive)this.extend();
    return true;
  }

  nextSky():Run{
    if(this.highest<this.summitHeight||(this.finaleEnabled&&!this.homeStarLanded))throw new Error('Cannot continue before landing at My Star');
    const next=new Run((this.seed+0x9e3779b9)>>>0,this.view,this.practice,this.finaleEnabled,this.extended);
    next.carriedHeight=Math.floor(this.scoreHeight);
    next.gifts=this.gifts;
    next.stock=this.stock;
    next.lifeThreshold=this.lifeThreshold;
    next.santaSpeed=this.santaSpeed;
    if(next.giftCapReached){next.giftItems.length=0;next.giftFever.finish();}
    return next;
  }

  private keepsBoostCorridor(y:number) {
    return y>=this.boostShelvesBelow&&y<=this.boostShelvesAbove;
  }

  private planLongShelf(){
    if(this.highest<LONG_JUMP_METERS*10-850||this.highest>=AIR_JUMP_METERS*10)return;
    if(this.recentLongShortcut&&this.specials.includes(this.recentLongShortcut.platform))return;
    // Evaluate rows only once, with real forward geometry still in the buffer.
    for(const row of this.platforms){
      if(row.id<=this.consideredLongRow||row.y<LONG_JUMP_METERS*10+LONG_SHELF_MIN_RISE)continue;
      if(this.tail.y<row.y+302)break;
      this.consideredLongRow=row.id;
      if(this.keepsBoostCorridor(row.y))continue;
      const starts=this.platforms.filter(p=>p.id>=this.floor&&row.y-p.y>=LONG_SHELF_MIN_RISE&&row.y-p.y<=LONG_SHELF_MAX_RISE);
      for(const base of starts){
        const anchor=this.anchors.get(base.id);
        if(!anchor)continue;
        const recipe=verifiedLongShelf(anchor.pose,base,row,this.platforms,this.specials,this.view);
        if(!recipe)continue;
        this.specials.push(recipe.platform);
        this.recentLongShortcut=recipe;
        const {id,x,y,width}=recipe.platform;
        this.addGift({id,x:x+width/2,y});
        return;
      }
    }
  }

  private planBoostChain(origin:Motion,first:Platform,base:Platform,
      recipe:NonNullable<ReturnType<typeof verifiedBoost>>,maxPads:number) {
    const ahead=this.platforms.filter(p=>p.y>=origin.y);
    const world=[...ahead,...this.specials.filter(p=>p!==first).map(p=>p.travel?
      {...p,x:(p.originX??p.x)-p.travel,width:p.width+2*p.travel}:p),first];
    let motion=origin,camera=Math.max(0,origin.y+69-this.view*.36);
    const advance=(held:boolean,boost=false)=>{
      motion=step(motion,held,visibleAt(world,camera,this.view));
      const follow=.36+(boost?.18*Math.max(0,Math.min(1,motion.vy/850)):0);
      camera=Math.max(camera,motion.y-this.view*follow);
    };
    for(let i=0;i<recipe.wait;i++)advance(false);
    for(let i=0;i<recipe.approach;i++)advance(i<recipe.hold);
    if(!motion.landed||motion.y!==first.y||!overlaps(motion.x,first))return;
    const pads=[first],flights:number[]=[];
    let branches=0;
    const search=(leg:number): (typeof recipe&{fromId:number;padIds:number[];pads:Platform[];flights:number[]})|undefined=>{
      if(++branches>18)return;
      const startY=motion.y;
      for(let frames=1;frames<=150;frames++){
        const prior=motion;
        advance(false,true);
        if(motion.landed){
          const target=ahead.find(p=>p.y===motion.y&&overlaps(motion.x,p));
          if(!target||pads.length!==maxPads||target.y<startY+260)return;
          const exit=shelfExit(motion,target,target,ahead,world,camera,this.view);
          if(!exit)return;
          return {...recipe,...exit,targetId:target.id,fromId:base.id,padIds:pads.map(p=>p.id),
            pads:pads.slice(1),flights:[...flights,frames]};
        }
        if(motion.y<startY)return;
        if(motion.vy>0||leg===maxPads||motion.y-startY<480||motion.y-startY>990)continue;
        if(frames%3!==0)continue;
        const y=Math.ceil(motion.y);
        if(y>prior.y||!ahead.some(p=>p.y>y+1100))continue;
        const width=68,x=Math.max(8,Math.min(WIDTH-width-8,motion.x-width/2));
        const pad:Platform={id:-5_000_000-(-first.id)*3-leg,x,y,width,kind:'boost'};
        if(!overlaps(motion.x,pad)||world.some(p=>Math.abs(p.y-y)<40&&p.x<x+width+SIDE_BY_SIDE_GAP&&p.x+p.width>x-SIDE_BY_SIDE_GAP))continue;
        // Require every overlapping canonical jump to reach its exact original landing, never the pad.
        const intercept=ahead.some(p=>{
          if(p.y>y||y-p.y>310)return false;
          const anchor=this.anchors.get(p.id),next=this.anchors.get(p.id+1);
          if(!anchor||!next)return true;
          let sample=anchor.pose;
          for(let i=0;i<(next.flightFrames??0);i++){
            const previous=sample;
            sample=step(sample,i<(next.releaseAfter??0),[next.platform]);
            if(sample.vy<=0&&previous.y>=pad.y&&sample.y<=pad.y&&overlaps(sample.x,pad))return true;
          }
          return false;
        });
        if(intercept)continue;
        const saved=motion,savedCamera=camera;
        motion=stand(motion.x,pad.y,motion.direction);
        world.push(pad);pads.push(pad);flights.push(frames);
        const result=search(leg+1);
        if(result)return result;
        world.pop();pads.pop();flights.pop();
        motion=saved;camera=savedCamera;
      }
    };
    return search(1);
  }

  private extend() {
    this.planLongShelf();
    const longLookAhead=this.highest>=LONG_JUMP_METERS*10-850?940:0;
    const needsBoostLookahead=()=>!this.earlyShortcut&&
      this.pendingBoosts.some(pending=>this.tail.y<pending.option.y+1320);
    const skillLookAhead=this.highest>=AIR_JUMP_METERS*10-850?850:
      this.highest>=WALL_BOOST_METERS*10-1090?1090:0;
    const lateBoostLookAhead=this.highest>=5750&&this.highest<METEOR_ALTITUDE-500?3780:0;
    const lookAhead=Math.max(this.view*1.25,skillLookAhead,longLookAhead,lateBoostLookAhead);
    while (this.tail.y < this.heightCamera + lookAhead || this.nextId <= LOOKAHEAD || needsBoostLookahead() ||
      (this.extended&&this.highest>=STELLAR_START_METERS*10&&this.nextId<=this.floor+1)) {
      if(this.extended&&this.tail.y>=STELLAR_START_METERS*10){
        if(this.tail.y>=this.summitHeight)break;
        this.extendStellar();
        continue;
      }
      const next = planNext(this.tail, this.nextId++, this.random, this.previous);
      const allowSpike=this.previous.y>=SPIKE_RUNWAY_METERS*10&&this.previous.y<HOME_STAR_METERS*10&&
        next.platform.id-this.lastRunwayRow>=5;
      const tier=finalAscentTier(next.platform.y);
      const runwayTurn=allowSpike&&(tier?next.platform.id%3===1||tier>=2&&next.platform.id%5===3:(
        Number.isFinite(this.lastRunwayRow)?next.platform.id%3!==0:next.platform.id%3===1));
      const runway=runwayTurn?spikeRunway(this.tail,this.previous,next.platform,this.specials):undefined;
      const alternative=runway??optionalPlatform(this.tail,this.previous,next.platform,this.optionCount,
        allowSpike&&!runwayTurn,this.specials);
      if(alternative?.kind==='spike')this.lastRunwayRow=next.platform.id;
      if(routeMotif(next.platform.id)==='boost-bypass'){
        if(!this.earlyShortcut){
          for(const option of [alternative,lowerBoost(this.tail,next.platform,0),lowerBoost(this.tail,next.platform,1),lowerBoost(this.tail,next.platform,2)]){
            if(option?.kind==='boost')this.pendingBoosts.push({option,from:this.tail,base:this.previous});
          }
        }
      }else if (alternative) {
        this.specials.push(alternative);
        const fromOriginalSchedule=next.platform.id<19||next.platform.id%2===0||alternative.kind==='spike';
        if(fromOriginalSchedule)this.optionCount++;
        if ((fromOriginalSchedule && alternative.y >= METEOR_ALTITUDE && alternative.kind!=='spike') ||
            (routeMotif(next.platform.id)==='blink-timing'&&alternative.kind==='blink')) {
          const {id,x,y,width} = alternative;
          // Separate bonus collectible; original gifts and route RNG are unchanged.
          this.addGift({id,x:x+width/2,y});
        }
      }
      const row=next.platform.id;
      // A small, periodic search keeps extra shortcuts occasional. Existing
      // optional pads are reused when possible; otherwise only empty rows qualify.
      if(next.platform.y>=6500&&next.platform.y<METEOR_ALTITUDE-1000&&
          row%35>=20&&row%35<=30&&row-this.lastLargeBoostRow>=30){
        const candidate=alternative?.kind==='boost'?alternative:
          !alternative?lowerBoost(this.tail,next.platform,row%3):undefined;
        if(candidate)this.pendingLateBoosts.push({option:candidate,from:this.tail,base:this.previous,placed:candidate===alternative});
      }
      this.previous = next.platform;
      this.tail = next.landed;
      this.platforms.push(next.platform);
      if(next.platform.y>=WALL_BOOST_METERS*10+WALL_SHELF_MIN_RISE&&
          next.platform.y<AIR_JUMP_METERS*10&&(!this.recentWallShortcut||next.platform.id%4===1||next.platform.id%6===3))
        this.pendingWallRows.push(next.platform);
      if(next.platform.y>=AIR_JUMP_METERS*10+AIR_SHELF_MIN_RISE&&next.platform.id%8===5)
        this.pendingAirRows.push(next.platform);
      this.anchors.set(next.platform.id,{platform:next.platform,pose:next.landed,flightFrames:next.flightFrames,releaseAfter:next.releaseAfter});
      if (next.platform.id > 1 && this.giftRandom() < .50) {
        const {id, x, y, width} = next.platform;
        const margin=Math.min(width/2,PERCHED_BOX_OFFSET);
        const slot=x+width*(.2+this.giftRandom()*.6);
        this.addGift({id,x:Math.max(x+margin,Math.min(x+width-margin,slot)),y});
      }
    }
    // Wait for enough real forward geometry to verify the advertised skip.
    this.pendingBoosts=this.pendingBoosts.filter(pending=>{
      const id=-pending.option.id;
      if(this.earlyShortcut) return false;
      if(this.tail.y<pending.option.y+1320) return true;
      if(!this.platforms.some(p=>p.id===id)) return false;
      const recipe=verifiedBoost(pending.from,pending.base,pending.option,this.platforms,this.specials,this.view,
        id=>this.anchors.get(id)?.flightFrames);
      if(recipe){
        this.specials.push(pending.option);
        this.earlyShortcut={...recipe,platformId:pending.option.id,fromId:pending.base.id};
      }
      return false;
    });
    this.pendingLateBoosts=this.pendingLateBoosts.filter(pending=>{
      const id=-pending.option.id;
      if(id-this.lastLargeBoostRow<30||this.floor>pending.base.id||
          !this.platforms.some(p=>p.id===id))return false;
      if(this.tail.y<pending.option.y+(pending.option.y+3650<METEOR_ALTITUDE?3400:1320))return true;
      const recipe=verifiedBoost(pending.from,pending.base,pending.option,this.platforms,this.specials,this.view,
        aid=>this.anchors.get(aid)?.flightFrames,true);
      let chain:Run['recentBoostChain'];
      if((id%105<20||id%105>30)&&pending.option.y+3650<METEOR_ALTITUDE){
        verifiedBoost(pending.from,pending.base,pending.option,this.platforms,this.specials,this.view,
          undefined,true,approach=>{
            chain=this.planBoostChain(pending.from,pending.option,pending.base,approach,3)??
              this.planBoostChain(pending.from,pending.option,pending.base,approach,2);
            return Boolean(chain);
          });
      }
      if(recipe||chain){
        if(!pending.placed)this.specials.push(pending.option);
        this.lastLargeBoostRow=id;
        this.boostShelvesBelow=pending.option.y;
        this.boostShelvesAbove=(chain?.pads.at(-1)?.y??pending.option.y)+1320;
        if(chain){
          this.specials.push(...chain.pads);
          this.recentBoostChain=chain;
        }else if(recipe)this.recentLargeBoost={...recipe,platformId:pending.option.id,fromId:pending.base.id};
      }
      return false;
    });
    this.pendingWallRows=this.pendingWallRows.filter(row=>{
      if(this.tail.y<row.y+295)return true;
      if(!this.platforms.includes(row)||this.keepsBoostCorridor(row.y))return false;
      const starts=this.platforms.filter(p=>row.y-p.y>=WALL_SHELF_MIN_RISE&&row.y-p.y<=WALL_SHELF_MAX_RISE);
      for(const base of starts.slice(-4)){
        const anchor=this.anchors.get(base.id);
        if(!anchor)continue;
        const recipe=verifiedWallShelf(anchor.pose,base,row,this.platforms,this.specials,this.view);
        if(!recipe)continue;
        this.specials.push(recipe.platform);
        this.recentWallShortcut=recipe;
        const {id,x,y,width}=recipe.platform;
        this.addGift({id,x:x+width/2,y});
        break;
      }
      return false;
    });
    this.pendingAirRows=this.pendingAirRows.filter(row=>{
      if(this.tail.y<row.y+295)return true;
      if(!this.platforms.includes(row)||this.keepsBoostCorridor(row.y))return false;
      const starts=this.platforms.filter(p=>row.y-p.y>=AIR_SHELF_MIN_RISE&&row.y-p.y<=AIR_SHELF_MAX_RISE);
      for(const base of starts.slice(-3)){
        const anchor=this.anchors.get(base.id);
        if(!anchor)continue;
        const recipe=verifiedAirShelf(anchor.pose,base,row,this.platforms,this.specials,this.view);
        if(!recipe)continue;
        this.specials.push(recipe.platform);
        this.recentAirShortcut=recipe;
        const {id,x,y,width}=recipe.platform;
        this.addGift({id,x:x+width/2,y});
        break;
      }
      return false;
    });
  }

  private extendStellar(){
    const base=this.previous,origin=this.tail,id=this.nextId++;
    const meters=base.y/10;
    let next:Hint & {recipe?:StellarRecipe;diveRecipe?:StellarRecipe};
    if(base.launchSpeed){
      next=planWormholeExit(origin,base,id);
      if(this.nextWormhole===1)this.steadyAfterFirstWormhole=true;
    }else if(this.diveReturnY!==undefined){
      // Reserve the safe reunion with the ordinary route; don't splice a
      // long wormhole gap or mandatory gate into the boost's landing band.
      if(base.y>=this.diveReturnY-220){
        next=planDiveReturnLedge(origin,Math.max(base.y+82,this.diveReturnY),id);
        this.diveReturnY=undefined;
      }else next=planNext(origin,id,this.random,base,true);
    }else{
      const target=WORMHOLE_ARRIVALS[this.nextWormhole];
      const launch=target!==undefined&&meters>=target-247;
      const gate=base.y-this.lastGateY>=(meters>=9400?770:1080)&&meters<9920;
      if(gate&&!launch){
        const index=Math.floor((meters-STELLAR_START_METERS)/108);
        const skill:StellarSkill=meters<MAGNETAR_METERS?(index%3===2?'air':'wall'):
          meters<EVENT_HORIZON_METERS?(index%3===2?'air':'dive'):
          (['wall','air','dive'] as const)[index%3];
        // The introductory gate is deliberately set to a verified double-jump
        // height where possible, so each available tall launch can work.
        const intro=this.steadyAfterFirstWormhole;
        const recipe=(intro?planStellarGate(origin,base,id,'air',this.view):undefined)??
          (skill==='dive'?planDiveBonus(origin,base,id,this.view):planStellarGate(origin,base,id,skill,this.view));
        if(recipe&&recipe.platform.y<this.summitHeight-85){
          next=recipe;
          if(next.platform.diveBonus){
            if(next.platform.y+935<this.summitHeight)this.diveReturnY=next.platform.y+847;
            else {delete next.platform.diveBonus;delete next.diveRecipe;}
          }
          base.tell=next.platform.gate;
          this.lastGateY=next.platform.y;
          // The first gate *after* the Pulsar wormhole introduces the
          // pattern without a blinking platform or a damage wave.
          if(this.steadyAfterFirstWormhole){
            this.steadyAfterFirstWormhole=false;
            base.steadyStellar=next.platform.steadyStellar=true;
            next.platform.stellarApproachY=base.y;
            base.x=12;base.width=WIDTH-24;
            // A wide approach lets the player run toward either wall before
            // launch; a wide arrival pad accepts a higher wall/air combination from
            // either direction. There is still no basic-jump height route.
            next.platform.x=12;
            next.platform.width=WIDTH-24;
          }else if(next.platform.gate&&meters<EVENT_HORIZON_METERS)next.platform.pulseAt=Math.max(
            (recipe.recipe.tap??0)+12,recipe.flightFrames-(skill==='dive'?13:23));
        }else next=planNext(origin,id,this.random,base,true);
      }else{
        next=planNext(origin,id,this.random,base,true);
        if(launch){
          next.platform.kind='wormhole';
          next.platform.launchSpeed=2415+this.nextWormhole*120; // ~2.2 / 2.4 / 2.7x regular apex
          this.nextWormhole++;
        }
      }
    }
    this.previous=next.platform;
    this.tail=next.landed;
    this.platforms.push(next.platform);
    this.anchors.set(id,{platform:next.platform,pose:next.landed,flightFrames:next.flightFrames,
      releaseAfter:next.releaseAfter,stellarRecipe:next.recipe,diveRecipe:next.diveRecipe});
    // Perched gifts stop filling the path with distractions during each skill check.
    if(!next.platform.gate&&!next.platform.diveBonus&&!next.platform.launchSpeed&&this.giftRandom()<.32){
      this.addGift({id,x:next.platform.x+next.platform.width/2,y:next.platform.y});
    }
  }

  private parkFloor(){
    this.lookbackPeak=Math.max(this.lookbackPeak,this.heightCamera);
    const normal=this.blackHole?this.lookbackPeak+(CAMERA_START-1.2)*this.view:
      lowestLookbackY(this.lookbackPeak,this.view,1-CAMERA_START,this.lookbackWide,this.springOrigin);
    const approach=this.chasingPulsarGate?.stellarApproachY;
    return approach===undefined?normal:Math.min(normal,approach);
  }

  private rememberVisiblePlatforms(){
    this.previouslyVisible.clear();
    const mark=(p:Platform)=>{
      const y=screenY(p.y,this.heightCamera,this.view);
      // Same rectangle as the foreground renderer, not its lookahead.
      if(y>-PLATFORM_HEIGHT&&y<this.view){
        this.previouslyVisible.add(p);
        this.meltVisits.delete(p);
      }
    };
    this.platforms.forEach(mark);
    this.specials.forEach(mark);
    this.visibleCamera=this.heightCamera;
    for(const p of this.meltVisits.keys()){
      if(p!==this.lastRetiredAnchor?.platform&&!this.platforms.includes(p)&&!this.specials.includes(p)&&
        !this.parkedAnchors.some(a=>a.platform===p)&&!this.parkedSpecials.includes(p))this.meltVisits.delete(p);
    }
  }

  private markMelted(p:Platform){
    p.melt=MELT_LIMIT;
    this.meltVisits.delete(p);
    if(this.lastRetiredAnchor?.platform===p)this.lastRetiredAnchor=undefined;
    if(this.meteor?.platformId===p.id)this.meteor=undefined;
    this.giftItems=this.giftItems.filter(g=>g.id!==p.id);
  }

  private removeFragileFooting(p:Platform){
    this.markMelted(p);
    if(this.anchors.get(p.id)?.platform===p)this.anchors.delete(p.id);
    this.platforms=this.platforms.filter(other=>other!==p);
    this.specials=this.specials.filter(other=>other!==p);
    this.parkedAnchors=this.parkedAnchors.filter(a=>a.platform!==p);
    this.parkedSpecials=this.parkedSpecials.filter(other=>other!==p);
  }

  private meltStage(p:Platform){
    if((p.melt??0)+1<MELT_LIMIT){
      p.melt=(p.melt??0)+1;
      return false;
    }
    this.markMelted(p);
    return true;
  }

  private meltInDeepBand(p:Platform){
    if(this.meltVisits.get(p)!==false||screenY(p.y,this.heightCamera,this.view)<this.view*1.5)return false;
    this.meltVisits.set(p,true);
    p.meltFragile=true;
    return this.meltStage(p);
  }

  private armFragileFooting(p:Platform|undefined){
    if(p?.meltFragile&&p.meltBreakAt===undefined)p.meltBreakAt=this.frames+FRAGILE_FOOTING_FRAMES;
  }

  private expireFragileFooting(){
    for(const p of this.platforms.concat(this.specials)){
      if(p.meltBreakAt===undefined||p.meltBreakAt>this.frames)continue;
      if(this.player.landed&&this.player.y===p.y&&overlaps(this.player.x,p))
        this.player={...this.player,landed:false,vy:0,ticks:0,cut:true};
      this.removeFragileFooting(p);
    }
  }

  private meltOnExit(p:Platform,advanced:boolean){
    if((p.melt??0)>=MELT_LIMIT)return true;
    const gate=this.chasingPulsarGate;
    if(gate&&(p===gate||p.id===gate.id-1&&p.y===gate.stellarApproachY))return false;
    if(this.extended&&this.skyLap>1){this.markMelted(p);return true;}
    if(p.meltBreakAt!==undefined){this.markMelted(p);return true;}
    if(!advanced||!this.previouslyVisible.has(p))return false;
    this.meltVisits.set(p,false);
    if(this.blackHole){p.melt=2;p.meltFragile=true;return false;}
    return this.meltStage(p)||this.meltInDeepBand(p);
  }

  private refreshLookback(){
    const floor=this.parkFloor();
    const visible=(p:Platform)=>screenY(p.y,this.heightCamera,this.view)<this.view;
    const count=this.platforms.length;
    if(this.parkedAnchors.length)this.parkedAnchors=trimLookback(this.parkedAnchors,a=>a.platform.y,floor,LOOKBACK_REQUIRED_LIMIT).filter(a=>{
      if((a.platform.melt??0)>=MELT_LIMIT)return false;
      if(!visible(a.platform))return true;
      if(!this.anchors.has(a.platform.id)){
        this.platforms.push(a.platform);
        this.anchors.set(a.platform.id,a);
      }
      return false;
    });
    if(this.platforms.length!==count)this.platforms.sort((a,b)=>a.id-b.id);
    if(this.parkedSpecials.length)this.parkedSpecials=trimLookback(this.parkedSpecials.filter(p=>p.breakAt===undefined||p.breakAt>this.frames),
      p=>p.y,floor,LOOKBACK_OPTIONAL_LIMIT).filter(p=>{
      if((p.melt??0)>=MELT_LIMIT)return false;
      if(!visible(p))return true;
      if(moves(p))p.x=moveX(p,this.frames);
      this.specials.push(p);
      return false;
    });
    this.rememberVisiblePlatforms();
  }

  private pruneBelowView() {
    const floor=this.parkFloor();
    const advanced=this.heightCamera>this.visibleCamera;
    // Charge before depth trimming: a shallow visit can cross the deep
    // boundary in one substep even if the board won't fit the new cache.
    if(advanced){
      for(const a of this.parkedAnchors)this.meltInDeepBand(a.platform);
      for(const p of this.parkedSpecials)this.meltInDeepBand(p);
      if(this.lastRetiredAnchor)this.meltInDeepBand(this.lastRetiredAnchor.platform);
    }
    const visible=(p:Platform)=>screenY(p.y,this.heightCamera,this.view)<this.view;
    this.platforms=this.platforms.filter(p=>{
      if(visible(p)&&(p.melt??0)<MELT_LIMIT)return true;
      const destroyed=this.meltOnExit(p,advanced);
      const anchor=this.anchors.get(p.id);
      if(!destroyed&&anchor?.platform===p){
        if(p.y<=this.highest&&(!this.lastRetiredAnchor||p.y>this.lastRetiredAnchor.platform.y))this.lastRetiredAnchor=anchor;
        if(p.y>=floor)this.parkedAnchors.push(anchor);
      }
      this.anchors.delete(p.id);
      return false;
    });
    this.specials=this.specials.filter(p=>{
      if(visible(p)&&(p.melt??0)<MELT_LIMIT)return true;
      if(!this.meltOnExit(p,advanced)&&p.y>=floor&&(p.breakAt===undefined||p.breakAt>this.frames))this.parkedSpecials.push(p);
      return false;
    });
    // The lookback never retains consumed, missed, or destroyed gifts.
    this.giftItems=this.giftItems.filter(g=>screenY(g.y,this.heightCamera,this.view)-12.5<this.view);
    this.refreshLookback();
  }

  private updateMeteor() {
    if (this.meteorImpact && this.frames - this.meteorImpact.frame > 29) this.meteorImpact=undefined;
    if (this.meteor) {
      // Look only in the option list and never treat an ID in the primary list as a target.
      const index=this.specials.findIndex(p=>p.id<0 && p.id===this.meteor!.platformId);
      if(index<0) {this.meteor=undefined; return;}
      if(this.frames<this.meteor.impact) return;
      const hit=this.specials[index];
      this.specials.splice(index,1);
      this.giftItems=this.giftItems.filter(g=>g.id!==hit.id);
      if(this.player.landed&&this.player.y===hit.y&&overlaps(this.player.x,hit)) {
        this.player={...this.player,landed:false,vy:0,ticks:0,cut:true};
      }
      this.meteorImpact={frame:this.frames,x:hit.x+hit.width/2,y:hit.y};
      this.meteor=undefined;
      return;
    }
    if(this.highest<METEOR_ALTITUDE) return;
    // Keep the seeded roll but resolve it against the current band, so
    // crossing a new threshold doesn't leave an older, slower pause queued.
    const recovery=this.meteorRecovery;
    if(recovery&&this.frames<recovery.after+meteorCooldownFrames(this.highest,recovery.roll))return;
    const eligible=this.specials.filter(p=>{
      const y=screenY(p.y,this.heightCamera,this.view);
      return p.id<0&&p.kind!=='air-shelf'&&p.kind!=='spike'&&p.y>=METEOR_ALTITUDE&&(!this.finaleEnabled||p.y<HOME_STAR_Y)&&p.breakAt===undefined&&y>this.view*.13&&y<this.view*.74;
    });
    if(!eligible.length) return;
    const hit=eligible[Math.floor(this.meteorRandom()*eligible.length)];
    this.meteor={platformId:hit.id,started:this.frames,impact:this.frames+METEOR_WARNING_FRAMES,
      fromLeft:hit.x+hit.width/2>WIDTH/2};
    this.meteorRecovery={after:this.meteor.impact,roll:this.meteorRandom()};
  }

  private recover(held:boolean,impact?:Point,cause:'spike'|'walker'='spike'):boolean {
    this.boostCameraLead=false;
    this.pendingDiveBoost=undefined;
    this.stellarCatchupSpeed=undefined;
    // Hats include the current life. The final hat is consumed by the
    // fatal hit or fall, without scheduling a star flight.
    if(this.stock<=1){
      this.stock=0;
      return false;
    }
    const unspent=(p:Platform)=>(p.melt??0)<MELT_LIMIT&&p.meltBreakAt===undefined;
    const activeGate=this.stellarSkill;
    const hasNext=(p:Platform)=>(p.melt??0)===0&&unspent(p)&&!p.meltFragile&&this.platforms.some(next=>
      next.id===p.id+1&&unspent(next)&&this.anchors.get(next.id)?.platform===next);
    const safe=this.platforms.flatMap(p=>{
      const a=this.anchors.get(p.id);
      return a?.platform===p&&hasNext(p)&&(!activeGate||p.y<activeGate.y)?[a]:[];
    });
    const viewY=(a:Anchor)=>screenY(a.platform.y,this.heightCamera,this.view);
    const notYetReached=(a:Anchor)=>Number(a.platform.y>this.highest);
    const fitness=(a:Anchor)=>Math.abs(viewY(a)-this.view*.56)+Math.abs(a.pose.x-this.player.x)*.24;
    const local=safe.filter(a=>viewY(a)>=0&&viewY(a)<this.view).sort((a,b)=>
      notYetReached(a)-notYetReached(b)||(impact?b.platform.y-a.platform.y:fitness(a)-fitness(b))
      ||b.platform.y-a.platform.y);
    let landingBase=this.heightCamera;
    let [anchor]=local;
    let alternate:Anchor|undefined;
    if(anchor){
      alternate=local.find(a=>a!==anchor&&viewY(a)>=this.view*.12&&viewY(a)<this.view*.93);
    }else{
      // All visible pads are melting or otherwise unstable. Chase the nearest
      // sound main-route landing above the screen, including after a hit.
      const above=safe.filter(a=>viewY(a)<0).sort((a,b)=>a.platform.y-b.platform.y)[0];
      if(!above)return false;
      anchor=above;
      landingBase=anchor.platform.y-this.view*(CAMERA_START-.28);
      const canLand=(a:Anchor)=>screenY(a.platform.y,landingBase,this.view);
      alternate=safe.filter(a=>a!==anchor&&canLand(a)>=this.view*.12&&canLand(a)<this.view*.93)
        .sort((a,b)=>Math.abs(canLand(a)-this.view*.54)-Math.abs(canLand(b)-this.view*.54))[0];
    }
    // Decide the permanent viewport before the flight. Neither a landing
    // switch nor touchdown may reverse it; reserve room for both targets.
    const cameraFrom=this.heightCamera;
    const lastTargetY=Math.max(screenY(anchor.pose.y,landingBase,this.view),
      alternate?screenY(alternate.pose.y,landingBase,this.view):0);
    const cameraTo=landingBase+Math.max(0,Math.min(this.view*.16,this.view*.95-lastTargetY));
    const start=impact??{x:this.player.x,y:cameraFrom+this.view*(CAMERA_START-.97)};
    const ordinaryCrest=cameraTo+this.view*(CAMERA_START-.09);
    const safeCrest=cameraTo+this.view*(CAMERA_START-.04);
    const crestY=Math.max(Math.min(safeCrest,Math.max(ordinaryCrest,
      impact?start.y+this.view*.18:-Infinity)),start.y+5,anchor.pose.y+5,(alternate?.pose.y??-Infinity)+5);
    const crest={x:(start.x+anchor.pose.x)/2,y:crestY};
    this.player={...this.player,...start,vy:0,ticks:0,cut:true,landed:false};
    this.flight={start,crest,target:anchor,alternate,tick:0,
      descentFrom:crest,descentAt:RESCUE_RISE,wasHeld:held,cameraFrom,cameraTo};
    this.stock--;
    this.rescue={frame:this.frames,platformId:anchor.platform.id,x:this.player.x,y:this.player.y,remainingLives:this.extraLives};
    if(impact)this.rescue.cause=cause;
    this.sustainedJump.reset();
    this.wallBoost.reset(held);
    this.deepSpaceJump.reset(held);
    this.recoveryKick.reset(held);
    this.diveCharge.reset();
    this.stellarMask=0;
    this.pulseAttempt=undefined;
    this.resetLookback();
    this.pruneBelowView();
    if(this.flight.alternate&&(this.flight.alternate.platform.melt??0)>=MELT_LIMIT)this.flight.alternate=undefined;
    return true;
  }

  private flyRescue(held:boolean) {
    const f=this.flight!;
    f.tick++;
    const prior=this.player;
    let x:number,y:number;
    if(f.tick<=RESCUE_RISE){
      const t=f.tick/RESCUE_RISE;
      const rise=1-(1-t)*(1-t);
      const smooth=.55*rise+.45*t*t*(3-2*t); // visible chase early, then ease to rest
      const travel=f.cameraTo-f.cameraFrom;
      x=f.start.x+(f.crest.x-f.start.x)*rise;
      this.heightCamera=f.cameraFrom+travel*smooth;
      // Draw the arc inside the moving viewport rather than letting Santa
      // outrun the background during a recovery to an offscreen anchor.
      const climb=f.crest.y-f.start.y;
      const carried=Math.min(travel,climb);
      // A strike near the top still rises immediately even if camera travel
      // exceeds the few safe pixels remaining above the impact position.
      y=f.start.y+(climb-carried)*rise+carried*smooth;
    }else{
      if(held&&!f.wasHeld&&f.alternate&&f.tick<RESCUE_LENGTH-10){
        // One fresh tap on descent lifts/brakes the drop and retargets
        // the landing. No arbitrary lateral control or extra stock.
        f.target=f.alternate;
        f.alternate=undefined;
        f.descentFrom={x:prior.x,y:prior.y};
        f.descentAt=f.tick-1;
      }
      const t=(f.tick-f.descentAt)/(RESCUE_LENGTH-f.descentAt);
      const ease=t*t*(3-2*t);
      x=f.descentFrom.x+(f.target.pose.x-f.descentFrom.x)*ease;
      y=f.descentFrom.y+(f.target.pose.y-f.descentFrom.y)*t*t;
    }
    f.wasHeld=held;
    this.player={...prior,x,y,direction:x===prior.x?prior.direction:x>prior.x?1:-1,vy:(y-prior.y)*60};
    if(f.tick>=RESCUE_LENGTH){
      // Commit one real visibility transition, rather than treating the
      // scripted flight like repeated world steps or resurrecting footing.
      this.pruneBelowView();
      this.resetLookback();
      this.player={...f.target.pose};
      this.armFragileFooting(f.target.platform);
      this.settleRescueCamera=true;
      this.floor=Math.max(this.floor,f.target.platform.id);
      this.flight=undefined;
      this.rescueLanding={frame:this.frames,platformId:f.target.platform.id};
    }
  }

  private nextPlatformGift?:()=>1|10;

  private addGift(g:Gift) {
    if(this.giftCapReached)return;
    // The rarity deck cannot change the seed streams for geometry or gift placement.
    this.nextPlatformGift??=createPlatformGiftDeck(seedRandom(this.seed^0x8ddb1bf3));
    const value=this.nextPlatformGift();
    this.giftItems.push({...g,perched:true,y:g.y+PERCHED_BOX_OFFSET,...(value===10?{value}:{})});
  }

  private pickUpGift(g:Gift) {
    if(this.giftCapReached||this.giftPickups.some(p=>p.id===g.id))return;
    const credited=Math.min(g.value??1,MAX_RUN_GIFTS-this.gifts);
    this.gifts+=credited;
    // A ten-box can skip past a milestone rather than hitting it exactly.
    while(this.lifeThreshold<=MAX_RUN_GIFTS&&this.gifts>=this.lifeThreshold){
      this.stock++;
      this.lifeThreshold=this.lifeThreshold===MAX_RUN_GIFTS?MAX_RUN_GIFTS+1:
        Math.min(this.lifeThreshold*2,MAX_RUN_GIFTS);
    }
    this.giftPickups.push({...g,credited});
  }

  private walkerPath(top:number,bottom:number){
    const active=[...this.parkedAnchors,...this.platforms.map(p=>this.anchors.get(p.id)).filter((p):p is Anchor=>Boolean(p))];
    if(this.lastRetiredAnchor&&!active.includes(this.lastRetiredAnchor))active.push(this.lastRetiredAnchor);
    active.sort((a,b)=>a.platform.id-b.platform.id);
    const shadowPlatforms=active.map(a=>a.platform);
    const path:Point[]=[];
    for(let i=1;i<active.length;i++){
      const from=active[i-1],to=active[i];
      if(to.platform.id!==from.platform.id+1||from.pose.y>top+55||to.pose.y<bottom-115||to.releaseAfter===undefined)continue;
      let pose=from.pose;
      path.push(pose);
      for(let f=0;f<(to.flightFrames??100);f++){
        pose=step(pose,f<to.releaseAfter,shadowPlatforms);
        path.push(pose);
      }
    }
    return path;
  }

  private walkerLedges(top:number,bottom:number,highest:number) {
    const w=68,proposals:Platform[]=[];
    for(const row of this.platforms){
      const y=top-row.y;
      if(!walkerLedgeInView(y,top-bottom,highest))continue;
      for(const x of [23,WIDTH-23-w]){
        if(x+w+SIDE_BY_SIDE_GAP>row.x&&row.x+row.width+SIDE_BY_SIDE_GAP>x)continue;
        if(this.specials.some(p=>p.y===row.y&&x<p.x+p.width+(p.travel??0)+8&&x+w>p.x-(p.travel??0)-8))continue;
        proposals.push({id:-4_000_000-row.id*2-Number(x>200),x,y:row.y,width:w,kind:'walker-ledge'});
      }
    }
    return proposals;
  }

  private hitWalker(top:number,bottom:number,advanceWorld:boolean){
    const highest=Math.max(this.highest,this.player.y);
    const looking=advanceWorld&&this.outerWalker.canSearch(highest,this.frames);
    if(!this.outerWalker.state&&(!looking||this.frames%walkerSearchEvery(highest)!==0))return false;
    const proposals=looking?this.walkerLedges(top,bottom,highest):[];
    const path=advanceWorld&&(looking||this.outerWalker.needsEntryProof())?this.walkerPath(top+85,bottom):[];
    if(advanceWorld)this.outerWalker.tick({frame:this.frames,highest,top,bottom,ledges:proposals.length?[...this.specials,...proposals]:this.specials,
      path,unavailableId:this.meteor?.platformId});
    const encounter=this.outerWalker.state;
    if(!encounter)return false;
    if(looking){
      const ledge=proposals.find(p=>p.id===encounter.platformId);
      if(ledge)this.specials.push(ledge);
    }
    if(!this.outerWalker.contacts(this.player,top,bottom))return false;
    this.highest=highest;
    this.walkerHit={frame:this.frames,platformId:encounter.platformId,x:this.player.x,y:this.player.y};
    this.spikeStun={...this.walkerHit,totalTicks:SPIKE_STUN_TICKS,ticksLeft:SPIKE_STUN_TICKS,cause:'walker'};
    return true;
  }

  private resetLookback(){
    this.lookbackPeak=this.heightCamera;
    this.lookbackWide=false;
    this.springOrigin=undefined;
  }

  private followDescent(){
    const p=this.player;
    if(p.landed||p.vy>=0||p.y<this.heightCamera-this.view*.83||(this.extended&&this.skyLap>1))return;
    const floor=this.parkFloor();
    const goal=Math.max(0,floor+this.view*(1-CAMERA_START)-2,p.y-this.view*.02);
    if(goal>=this.heightCamera)return;
    // Preserve the previous shared maximum pan speed. Geometry gets its
    // collision back only when this same camera puts its top on screen.
    const gap=this.heightCamera-goal;
    const descentCap=this.chasingPulsarGate
      ?Math.max(24,this.view*.045,Math.min(43,-p.vy/60+3))
      :Math.max(24,this.view*.045);
    const pan=gap<=.25?gap:Math.min(descentCap,gap*.5);
    this.heightCamera-=pan;
    this.refreshLookback();
  }

  // Keep scenery/hazards at 60 Hz; only repeat the player's collision-sized step.
  private moveSanta(held:boolean,wasOnGround:boolean,advanceWorld:boolean){
    const active=this.specials.filter(p=>!blinks(p)||blinkState(p,this.frames).solid);
    const lift=this.player;
    const summit=this.summitPlatform;
    const gate=this.stellarSkill;
    const available=this.platforms.concat(active).filter(p=>!gate||p.y<gate.y||
      p===gate&&(gate.steadyStellar||Boolean(this.stellarMask&SKILL_BIT[gate.gate!])));
    let world=summit&&!gate?available.filter(p=>p.y<this.summitHeight).concat(summit):available;
    const charge=this.pendingDiveBoost;
    const divingLaunch=!!charge&&lift.landed&&world.includes(charge.platform)&&
      charge.platform.y===lift.y&&overlaps(lift.x,charge.platform);
    // At 2×, preserve the charged landing until the next world tick, so the
    // gold pad is visible and the same touchdown cannot launch twice.
    if(divingLaunch&&charge!.landedFrame===this.frames)return true;
    if(charge)this.pendingDiveBoost=undefined;
    const used=lift.landed&&world.find(p=>p.meltBreakAt!==undefined&&p.y===lift.y&&overlaps(lift.x,p));
    if(divingLaunch)world=world.map(p=>p===charge!.platform?{...p,kind:'boost'}:p);
    const launching=lift.landed&&world.find(p=>boosts(p)&&p.y===lift.y&&overlaps(lift.x,p));
    const steer=lift.landed?undefined:this.diveCharge.horizontal(held);
    this.player=step(steer?{...lift,direction:steer.direction}:lift,held,world,steer?.speed);
    if(lift.landed&&!this.player.landed)this.pulseAttempt=gate&&
      this.platforms.some(p=>p.id===gate.id-1&&p.y===lift.y)?gate.id:undefined;
    if(this.player.landed){this.diveCharge.reset();this.pulseAttempt=undefined;}
    if(summit&&!gate&&!lift.landed&&this.player.landed&&this.player.y===summit.y){
      this.homeStarLanded=true;
      this.highest=this.summitHeight;
      return false;
    }
    if(used&&(!this.player.landed||this.player.y!==used.y||!overlaps(this.player.x,used)))
      this.removeFragileFooting(used);
    if(this.player.landed&&(!lift.landed||this.player.y!==lift.y)){
      const landing=world.find(p=>p.y===this.player.y&&overlaps(this.player.x,p));
      this.armFragileFooting(landing);
      if(landing?.diveBonus&&(this.stellarMask&SKILL_BIT.dive)){
        this.pendingDiveBoost={platform:landing,landedFrame:this.frames};
      }
      if(this.extended&&landing){
        if(landing===gate)this.stellarCatchupSpeed=0;
        this.lastStellarLanding=Math.max(this.lastStellarLanding,landing.y);
      }
    }
    if(launching&&this.player.vy>0&&!this.player.landed){
      this.boostLaunch={frame:this.frames,platformId:launching.id,x:lift.x,y:lift.y,...(divingLaunch?{dive:true}:{})};
      this.boostCameraLead=launching.kind==='boost'||launching.kind==='wormhole';
      if(launching.launchSpeed)this.wormholeLaunch={frame:this.frames,x:lift.x,y:lift.y,speed:launching.launchSpeed};
      this.lookbackWide=true;
      this.springOrigin=lift.y;
    }
    if(this.sustainedJump.update({
      peak:Math.max(this.skillPeak,this.player.y),held,airborne:!this.player.landed,
      fromGround:lift.landed,ordinary:!launching,upwardVelocity:this.player.vy,
    })){
      this.player={...this.player,vy:Math.max(this.player.vy,LONG_JUMP_SPEED),cut:true};
      this.longJump={frame:this.frames,x:this.player.x,y:this.player.y};
      this.lookbackWide=true;
    }
    const bounced=!steer&&!lift.landed&&!this.player.landed&&lift.direction!==this.player.direction;
    const descending=lift.vy<0&&this.player.vy<0;
    const wall=this.wallBoost.update({
      frame:this.frames,peak:Math.max(this.skillPeak,this.player.y),held,
      airborne:!this.player.landed&&this.player.y>=this.heightCamera-this.view*.83&&
        (!descending||screenY(this.player.y,this.heightCamera,this.view)-RADIUS*2<this.view),
      descending,
      contact:bounced?(this.player.direction===1?'left':'right'):undefined,
    });
    if(wall.armed){
      this.wallContact={frame:this.frames,x:wall.armed==='left'?LOW_X:HIGH_X,y:this.player.y,side:wall.armed,recovery:wall.recovery};
    }
    if(wall.launch){
      this.stellarMask|=SKILL_BIT.wall;
      this.player={...this.player,vy:wallBoostVelocity(this.player.vy),cut:true};
      this.wallJump={frame:this.frames,x:this.player.x,y:this.player.y,side:wall.launch,recovery:wall.recovery};
      this.lookbackWide=true;
    }
    const airLaunch=this.deepSpaceJump.update({
      peak:Math.max(this.skillPeak,this.player.y),held,wallLaunch:Boolean(wall.launch),
      airborne:!this.player.landed&&this.player.y>=this.heightCamera-this.view*.83,
      fromGround:lift.landed||wasOnGround,upwardVelocity:this.player.vy,
    });
    if(airLaunch){
      this.stellarMask|=SKILL_BIT.air;
      this.player={...this.player,vy:AIR_JUMP_SPEED,cut:true};
      this.airJump={frame:this.frames,x:this.player.x,y:this.player.y};
      this.diveCharge.arm(Math.max(this.skillPeak,this.player.y),this.player.direction);
      this.lookbackWide=true;
    }
    const diveDirection=this.diveCharge.beginDescent(held,!this.player.landed&&
      screenY(this.player.y,this.heightCamera,this.view)<this.view,this.player.vy);
    if(diveDirection){
      this.stellarMask|=SKILL_BIT.dive;
      this.player={...this.player,direction:diveDirection};
      this.reverseDive={frame:this.frames,x:this.player.x,y:this.player.y};
    }
    const canKick=Math.max(this.skillPeak,this.player.y)>=LAST_KICK_METERS*10&&
      this.deepSpaceJump.chargeSpent&&!steer&&!diveDirection&&
      this.player.vy<0&&screenY(this.player.y,this.heightCamera,this.view)-RADIUS*2<this.view;
    if(this.recoveryKick.update(this.frames,held,this.player.landed||wasOnGround,canKick)){
      this.player={...this.player,vy:LAST_KICK_SPEED,cut:true};
      this.lastKick={frame:this.frames,x:this.player.x,y:this.player.y};
    }
    const pulse=this.stellarPulse;
    if(pulse?.live&&!pulse.attuned&&Math.min(lift.y,this.player.y)<=pulse.y+17&&
      Math.max(lift.y,this.player.y)>=pulse.y-17){
      this.spikeHit={frame:this.frames,platformId:gate!.id,x:this.player.x,y:this.player.y};
      this.spikeStun={...this.spikeHit,ticksLeft:SPIKE_STUN_TICKS,totalTicks:SPIKE_STUN_TICKS};
      this.pulseAttempt=undefined;
      return false;
    }
    if(this.player.landed){
      this.stellarMask=0;
      const landing=active.find(p=>p.y===this.player.y&&overlaps(this.player.x,p));
      if(landing?.kind==='spike'&&hitsSpike(this.player,landing)){
        this.highest=Math.max(this.highest,this.scoredHeight(this.player.y));
        this.spikeHit={frame:this.frames,platformId:landing.id,x:this.player.x,y:this.player.y};
        this.spikeStun={...this.spikeHit,ticksLeft:SPIKE_STUN_TICKS,totalTicks:SPIKE_STUN_TICKS};
        return false;
      }
      if(landing&&crumbles(landing)&&landing.breakAt===undefined) landing.breakAt=this.frames+45;
    }
    // Blend the wider launch framing out as upward speed is lost. Swapping
    // the offsets at the crest would move the whole canvas by 18% of its height.
    if(this.player.vy<=0||this.player.landed)this.boostCameraLead=false;
    const boostLead=this.boostCameraLead?Math.min(1,this.player.vy/850):0;
    const follow=.36+.18*boostLead;
    const gateBase=this.stellarSkill&&this.platforms.find(p=>p.id===this.stellarSkill!.id-1);
    // Keep the last launch ledge barely on screen until its airborne test is
    // passed. A missed wall/dive cannot scroll the *only* approach out of reach.
    const ceiling=gateBase&&!this.chasingPulsarGate?gateBase.y+this.view*.175:Infinity;
    const goalCamera=Math.max(this.heightCamera,Math.min(ceiling,this.player.y-this.view*follow));
    let nextCamera=this.settleRescueCamera?Math.min(goalCamera,this.heightCamera+this.view*.022):goalCamera;
    // The locked camera must keep the original launch board retryable.
    // Removing that cap on touchdown cannot teleport the foreground by the
    // whole accumulated gap. Accelerate, then ease out toward the new framing.
    if(this.stellarCatchupSpeed!==undefined){
      const gap=goalCamera-this.heightCamera;
      const limit=Math.max(17,Math.min(24,this.view*.038));
      this.stellarCatchupSpeed=Math.min(limit,this.stellarCatchupSpeed+5.5);
      const lift=gap<=1?gap:Math.min(this.stellarCatchupSpeed,Math.max(1,gap*.27));
      nextCamera=Math.min(nextCamera,this.heightCamera+lift);
      if(gap<=1)this.stellarCatchupSpeed=undefined;
    }
    if(nextCamera>=goalCamera)this.settleRescueCamera=false;
    const walkerTop=screenY(0,nextCamera,this.view);
    if(!this.stellarActive&&this.hitWalker(walkerTop,walkerTop-this.view,advanceWorld))return false;
    this.giftItems = this.giftItems.filter(g => {
      if (screenY(g.y, this.heightCamera, this.view) - 12.5 >= this.view) return false;
      if (touchesGift(g,this.player)&&(!g.perched||world.some(p=>p.id===g.id))) {
        this.pickUpGift(g);
        return false;
      }
      return true;
    });
    this.highest = Math.max(this.highest, this.scoredHeight(Math.min(this.player.y,this.stellarSkill?.y??Infinity)));
    this.heightCamera = nextCamera;
    if(this.player.landed)this.resetLookback();
    else this.followDescent();
    return true;
  }

  tick(held: boolean) {
    this.giftPickups.length = 0;
    this.rescue=undefined;
    this.spikeHit=undefined;
    this.walkerHit=undefined;
    this.wallContact=undefined;
    this.wallJump=undefined;
    this.airJump=undefined;
    this.reverseDive=undefined;
    this.lastKick=undefined;
    this.longJump=undefined;
    this.boostLaunch=undefined;
    this.wormholeLaunch=undefined;
    this.rescueLanding=undefined;
    if (this.over||this.homeStarLanded) return;
    if(this.spikeStun){
      const stun=this.spikeStun;
      if(--stun.ticksLeft>0)return;
      this.spikeStun=undefined;
      if(!this.recover(held,{x:stun.x,y:stun.y},stun.cause))this.over=true;
      return;
    }
    if(this.flight){this.flyRescue(held);return;}
    this.frames++;
    this.expireFragileFooting();
    // Cull before collision as well as after the camera rises. The renderer
    // shares this boundary, so no invisible platform can support Santa.
    this.pruneBelowView();
    const prior = this.player;
    const standing = prior.landed && this.specials.find(p => p.y === prior.y && overlaps(prior.x, p));
    this.specials = this.specials.filter(p => p.breakAt === undefined || p.breakAt > this.frames);
    for (const p of this.specials) {
      if (!moves(p)) continue;
      const next = moveX(p, this.frames);
      if (p === standing) this.player = {...this.player, x: this.player.x + next - p.x};
      p.x = next;
    }
    this.giftItems=this.giftItems.filter(g=>g.id>=0||this.specials.some(p=>p.id===g.id));
    for(const g of this.giftItems) {
      if(g.id>=0)continue;
      const p=this.specials.find(p=>p.id===g.id);
      if(p) g.x=p.x+p.width/2;
    }
    this.updateMeteor();
    if(standing&&(!this.specials.includes(standing)||(blinks(standing)&&!blinkState(standing,this.frames).solid))){
      this.player={...this.player,landed:false,vy:0,ticks:0,cut:true};
    }
    let midpoint:Motion|undefined;
    for(let i=0;i<this.santaSpeed;i++){
      if(!this.moveSanta(held,i===0?prior.landed:this.player.landed,i===0))return;
      if(this.player.y<this.heightCamera-this.view*.83)break;
      if(i===0&&this.santaSpeed===2){
        midpoint=this.player;
        if(midpoint.landed){
          const p=this.platforms.find(p=>p.y===midpoint!.y&&overlaps(midpoint!.x,p));
          if(p)this.floor=Math.max(p.id,this.floor);
        }
        this.pruneBelowView();
      }
    }
    const top=screenY(0,this.heightCamera,this.view);
    if(!this.giftCapReached){
      const giftFrame={frame:this.frames,highest:this.highest,top,bottom:top-this.view,player:this.player,midpoint};
      const falling=this.fallingGift.tick(giftFrame);
      if(falling)this.pickUpGift(falling);
      if(!this.giftCapReached)for(const gift of this.giftFever.tick(giftFrame))this.pickUpGift(gift);
    }
    if(this.giftCapReached){
      this.giftItems.length=0;
      this.fallingGift.clear();
      this.giftFever.finish();
    }
    this.pruneBelowView();
    if (this.player.landed) {
      const p = this.platforms.find(p => p.y === this.player.y && overlaps(this.player.x, p));
      if (p) this.floor = Math.max(p.id, this.floor);
    }
    if (this.player.y < this.heightCamera - this.view * .83) {
      if(!this.recover(held)) this.over=true;
      return;
    }
    this.extend();
    this.rememberVisiblePlatforms();
  }
}
