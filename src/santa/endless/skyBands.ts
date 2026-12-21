export const SKY_BANDS = [
  {id:'snowfield', title:'Snowfields', at:0, blend:0, colors:['#253b67','#759bab','#d5dada']},
  {id:'mountains', title:'Snowcap Ridge', at:40, blend:21, colors:['#233353','#5a7f99','#a7c1cb']},
  {id:'glacier', title:'Glacier Valley', at:100, blend:29, colors:['#243657','#49718a','#8daebd']},
  {id:'clouds', title:'Snowcloud Belt', at:175, blend:34, colors:['#212e53','#506784','#a2b6cb']},
  {id:'stars', title:'Starline', at:270, blend:40, colors:['#080e29','#151c44','#405984']},
  {id:'aurora', title:'Aurora Arc', at:410, blend:51, colors:['#060d23','#102b45','#31556a']},
  {id:'moon', title:'Lunar Reach', at:560, blend:59, colors:['#04091c','#0d1733','#202e51']},
  {id:'andromeda', title:'Andromeda', at:740, blend:67, colors:['#07091f','#141633','#252947']},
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
