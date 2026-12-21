// Keep the geometry from an extra half-screen (ordinary) or one screen
// (strong launch) under the viewport that existed at the flight's peak.
const ABSOLUTE_LIMIT=1100;
export const LOOKBACK_REQUIRED_LIMIT=24;
export const LOOKBACK_OPTIONAL_LIMIT=36;

export function lowestLookbackY(peakCamera:number,view:number,bottomFraction:number,wide=false,fromBoost?:number) {
  const peakBottom=peakCamera-view*bottomFraction;
  const ordinary=peakBottom-view*(wide?1:.5);
  // A big spring can travel more than two short mobile viewports. On
  // those screens keep its original elevation if it fits a fixed world bound.
  const lower=fromBoost!==undefined&&view<600?Math.min(ordinary,fromBoost-view*.08):ordinary;
  return Math.max(0,peakBottom-ABSOLUTE_LIMIT,lower);
}

export function trimLookback<T>(items:T[],height:(item:T)=>number,lowest:number,limit:number) {
  return items.filter(item=>height(item)>=lowest).sort((a,b)=>height(b)-height(a)).slice(0,limit);
}
