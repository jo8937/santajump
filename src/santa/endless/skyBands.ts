export const SKY_BANDS = [
  {id:'snowfield', title:'Snowfields', at:0, blend:0, colors:['#253b67','#759bab','#d5dada']},
  {id:'mountains', title:'Snowcap Ridge', at:40, blend:21, colors:['#233353','#5a7f99','#a7c1cb']},
  {id:'glacier', title:'Glacier Valley', at:100, blend:29, colors:['#243657','#49718a','#8daebd']},
  {id:'clouds', title:'Snowcloud Belt', at:175, blend:34, colors:['#212e53','#506784','#a2b6cb']},
  {id:'stars', title:'Starline', at:270, blend:40, colors:['#080e29','#151c44','#405984']},
  {id:'aurora', title:'Aurora Arc', at:410, blend:51, colors:['#060d23','#102b45','#31556a']},
  {id:'moon', title:'Lunar Reach', at:560, blend:59, colors:['#04091c','#0d1733','#202e51']},
  {id:'mars', title:'Red Dust', at:780, blend:73, colors:['#170f23','#3a1e35','#773c48']},
  {id:'jupiter', title:'Jupiter Storm', at:1080, blend:94, colors:['#100c1c','#2c2439','#514357']},
  {id:'saturn', title:'Saturn Rings', at:1450, blend:120, colors:['#070b22','#211b3a','#554665']},
  {id:'uranus', title:'Tilted Uranus', at:1900, blend:148, colors:['#061723','#153541','#345663']},
  {id:'neptune', title:'Neptune Winds', at:2450, blend:176, colors:['#090e2f','#11296a','#2c4b91']},
  {id:'deep', title:'Deep Space', at:3100, blend:225, colors:['#050719','#0b1026','#16223d']},
  {id:'galaxies', title:'Distant Galaxies', at:3850, blend:265, colors:['#09091c','#17112e','#30284a']},
  {id:'andromeda', title:'Andromeda', at:4700, blend:310, colors:['#07091f','#141633','#252947']},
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
