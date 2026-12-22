import {ANDROMEDA_RIFT_METERS,LAST_ORBIT_METERS,DEEP_SPACE_METERS,FINAL_ASCENT_METERS,HOME_STAR_METERS,ZONE_SPAN_METERS} from './altitude.ts';
export {HOME_STAR_METERS};

export const SKY_BANDS = [
  {id:'snowfield', title:'Nordic Village', at:0, blend:0, colors:['#253b67','#759bab','#d5dada']},
  {id:'mountains', title:'Snowcap Ridge', at:1*ZONE_SPAN_METERS, blend:235, colors:['#233353','#5a7f99','#a7c1cb']},
  {id:'glacier', title:'Glacier Valley', at:2*ZONE_SPAN_METERS, blend:235, colors:['#243657','#49718a','#8daebd']},
  {id:'clouds', title:'Snowcloud Belt', at:3*ZONE_SPAN_METERS, blend:245, colors:['#212e53','#506784','#a2b6cb']},
  {id:'aurora', title:'Aurora Arc', at:4*ZONE_SPAN_METERS, blend:255, colors:['#060d23','#101b36','#253452']},
  {id:'moon', title:'Lunar Reach', at:5*ZONE_SPAN_METERS, blend:250, colors:['#04091c','#0d1733','#202e51']},
  {id:'mars', title:'Red Dust', at:6*ZONE_SPAN_METERS, blend:255, colors:['#170f23','#3a1e35','#773c48']},
  {id:'jupiter', title:'Jupiter Storm', at:7*ZONE_SPAN_METERS, blend:255, colors:['#100c1c','#2c2439','#514357']},
  {id:'saturn', title:'Saturn Rings', at:8*ZONE_SPAN_METERS, blend:250, colors:['#070b22','#211b3a','#554665']},
  {id:'uranus', title:'Tilted Uranus', at:9*ZONE_SPAN_METERS, blend:250, colors:['#061723','#153541','#345663']},
  {id:'neptune', title:'Neptune Winds', at:10*ZONE_SPAN_METERS, blend:250, colors:['#090e2f','#11296a','#2c4b91']},
  {id:'deep', title:'Deep Space', at:DEEP_SPACE_METERS, blend:255, colors:['#050719','#0b1026','#16223d']},
  {id:'galaxies', title:'Distant Galaxies', at:12*ZONE_SPAN_METERS, blend:255, colors:['#09091c','#17112e','#30284a']},
  {id:'andromeda', title:'Andromeda', at:13*ZONE_SPAN_METERS, blend:255, colors:['#07091f','#141633','#252947']},
  {id:'andromeda-core',title:'Andromeda Core',at:FINAL_ASCENT_METERS,blend:235,colors:['#09081d','#1c153f','#392854']},
  {id:'andromeda-rift',title:'Andromeda Rift',at:ANDROMEDA_RIFT_METERS,blend:240,colors:['#0c0b24','#20143f','#523266']},
  {id:'last-orbit',title:'Last Orbit',at:LAST_ORBIT_METERS,blend:245,colors:['#100c23','#32203e','#694431']},
] as const;

export function skyAt(meters: number) {
  const m = Math.max(0, Number.isFinite(meters) ? meters : 0);
  for (let hi = 1; hi < SKY_BANDS.length; hi++) {
    const {at, blend} = SKY_BANDS[hi];
    const from = at - blend;
    if (m < from) return {low: hi - 1, high: hi - 1, mix: 0};
    if (m < at) {
      const t = (m - from) / blend;
      return {low: hi - 1, high: hi, mix: t * t * (3 - 2 * t)};
    }
  }
  return {low: SKY_BANDS.length - 1, high: SKY_BANDS.length - 1, mix: 0};
}

export function stageAt(meters: number) {
  const m = Math.max(0, Number.isFinite(meters) ? meters : 0);
  return [...SKY_BANDS].reverse().find(band => m >= band.at) ?? SKY_BANDS[0];
}

export function giftTrailCount(gifts: number) {
  return gifts >= 25 ? 3 : gifts >= 12 ? 2 : gifts >= 5 ? 1 : 0;
}

export const reachedHomeStar = (height: number) => height >= HOME_STAR_METERS * 10;
export const clamp01 = (x: number) => Math.max(0,Math.min(1,x));

export function weatherAt(meters: number) {
  const wind = clamp01(meters / 1290);
  const snow = (.13 + .87 * Math.pow(wind,.88)) * clamp01((1574-meters)/88);
  const clouds = clamp01((meters-918)/314)*clamp01((1599-meters)/130);
  return {snow,clouds,wind};
}

export function descentHeight(progress: number, summit=HOME_STAR_METERS*10) {
  return summit * Math.pow(1-clamp01(progress),2);
}

// The scroll follows a continuous presentation camera rather than quantized
// physics steps. Distance factors deliberately stay independent of gameplay.
export function easeScenery(current: number, target: number, delta: number) {
  return target + (current-target)*Math.exp(-Math.max(0,Math.min(100,delta))/145);
}

export function scenicOffsets(height: number, camera: number, stageMeters: number, viewport: number) {
  const displayMeters=height/10;
  const lowAltitude = stageMeters < 1600;
  const rate=lowAltitude?315:stageMeters<3200?282:330;
  const depth=Math.tanh((displayMeters-stageMeters)/rate);
  const drift=Math.tanh(camera/(10*(stageMeters+(lowAltitude?590:320))));
  return {far: viewport*(depth*.11+drift*.025), near: viewport*(depth*.25+drift*.055)};
}

// A spatial handoff: old artwork travels down while new enters above.
// The layers cross the middle at different times, and all settle in
// their exact neutral positions before the next band begins.
export function travelOffsets(progress: number, viewport: number) {
  const p=clamp01(progress);
  const arc=Math.sin(Math.PI*p);
  return {sky:p*viewport,far:(p+.09*arc)*viewport,near:(p+.19*arc)*viewport};
}

// The shared Nordic panorama moves from its village at the bottom to
// the cloud opening at the top. Titles do not swap the underlying terrain.
const NORDIC_TRAVEL = [[0,0,.00016],[20,.005,.0007],[40,.015,.00051],[400,.20,.00073],[800,.61,.00115],[1110,1,0]] as const;

export function nordicTravel(meters: number) {
  const m=Math.max(0,meters);
  for(let i=1;i<NORDIC_TRAVEL.length;i++){
    if(m<=NORDIC_TRAVEL[i][0]){
      const [a,x,dx]=NORDIC_TRAVEL[i-1];
      const [b,y,dy]=NORDIC_TRAVEL[i];
      const span=b-a,t=(m-a)/span;
      // Hermite spline with matched tangents at the labels and a soft stop
      // before the panorama exits. One jump cannot abruptly advance a crop.
      const t2=t*t,t3=t2*t;
      return (2*t3-3*t2+1)*x + (t3-2*t2+t)*span*dx
        + (-2*t3+3*t2)*y + (t3-t2)*span*dy;
    }
  }
  return 1;
}

export function auroraMotion(milliseconds: number, still: boolean) {
  const phase = still ? 0 : Math.max(0,milliseconds)*2*Math.PI/24_000;
  return {
    x:.065*Math.sin(phase), y:.028*Math.sin(phase),
    spread:1.17+.045*Math.sin(phase),
    glow:.91+.06*Math.sin(phase),
    depth:1.14+.07*Math.sin(phase), tilt:.031*Math.sin(phase),
    echoX:-.055*Math.sin(.68*phase), echoY:.038+.018*Math.sin(.68*phase),
    echoGlow:still?0:.35+.046*Math.sin(.68*phase),
    echoTilt:-.026*Math.sin(.68*phase),
  };
}
