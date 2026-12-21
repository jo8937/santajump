export const SKY_BANDS = [
  {id:'snowfield', title:'Nordic Village', at:0, blend:0, colors:['#253b67','#759bab','#d5dada']},
  {id:'mountains', title:'Snowcap Ridge', at:40, blend:32, colors:['#233353','#5a7f99','#a7c1cb']},
  {id:'glacier', title:'Glacier Valley', at:100, blend:50, colors:['#243657','#49718a','#8daebd']},
  {id:'clouds', title:'Snowcloud Belt', at:175, blend:64, colors:['#212e53','#506784','#a2b6cb']},
  {id:'stars', title:'Starline', at:270, blend:82, colors:['#080e29','#151c44','#405984']},
  {id:'aurora', title:'Aurora Arc', at:410, blend:113, colors:['#060d23','#102b45','#31556a']},
  {id:'moon', title:'Lunar Reach', at:560, blend:120, colors:['#04091c','#0d1733','#202e51']},
  {id:'mars', title:'Red Dust', at:780, blend:177, colors:['#170f23','#3a1e35','#773c48']},
  {id:'jupiter', title:'Jupiter Storm', at:1080, blend:238, colors:['#100c1c','#2c2439','#514357']},
  {id:'saturn', title:'Saturn Rings', at:1450, blend:289, colors:['#070b22','#211b3a','#554665']},
  {id:'uranus', title:'Tilted Uranus', at:1900, blend:365, colors:['#061723','#153541','#345663']},
  {id:'neptune', title:'Neptune Winds', at:2450, blend:444, colors:['#090e2f','#11296a','#2c4b91']},
  {id:'deep', title:'Deep Space', at:3100, blend:530, colors:['#050719','#0b1026','#16223d']},
  {id:'galaxies', title:'Distant Galaxies', at:3850, blend:600, colors:['#09091c','#17112e','#30284a']},
  {id:'andromeda', title:'Andromeda', at:4700, blend:680, colors:['#07091f','#141633','#252947']},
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

export const HOME_STAR_METERS = 5500;
export const reachedHomeStar = (height: number) => height >= HOME_STAR_METERS * 10;
export const clamp01 = (x: number) => Math.max(0,Math.min(1,x));

export function weatherAt(meters: number) {
  const snow = clamp01((meters-17)/26)*clamp01((263-meters)/7);
  const clouds = clamp01((meters-99)/58)*clamp01((263-meters)/22);
  return {snow,clouds};
}

export function descentHeight(progress: number) {
  return HOME_STAR_METERS * 10 * Math.pow(1-clamp01(progress),1.25);
}

// The scroll follows a continuous presentation camera rather than quantized
// physics steps. Distance factors deliberately stay independent of gameplay.
export function easeScenery(current: number, target: number, delta: number) {
  return target + (current-target)*Math.exp(-Math.max(0,Math.min(100,delta))/145);
}

export function scenicOffsets(height: number, camera: number, stageMeters: number, viewport: number) {
  const displayMeters=height/10;
  const rate=stageMeters<560?50:stageMeters<1460?115:210;
  const depth=Math.tanh((displayMeters-stageMeters)/rate);
  const drift=Math.tanh(camera/(10*(stageMeters+200)));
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
export function nordicTravel(meters: number) {
  const marks=[[0,0],[40,.20],[100,.51],[175,.82],[235,1]];
  const m=Math.max(0,meters);
  for(let i=1;i<marks.length;i++){
    if(m<=marks[i][0]){
      const [a,x]=marks[i-1];
      const [b,y]=marks[i];
      return x+(y-x)*(m-a)/(b-a);
    }
  }
  return 1;
}
