export const CHALLENGE_SCENERY = [
  {at:7000,id:'pulsar',name:'Pulsar',color:0x77d6ff},
  {at:8000,id:'magnetar',name:'Magnetar',color:0xe192f4},
  {at:8800,id:'black-hole',name:'Black Hole',color:0xffae75},
  {at:9800,id:'white-hole',name:'White Hole',color:0xb8eaff},
] as const;
export function challengeSceneryAt(meters:number) {
  return CHALLENGE_SCENERY.findLast(stage=>meters>=stage.at);
}

export function challengeSceneryBlend(meters:number,practiceAt?:number) {
  const stage=challengeSceneryAt(meters);
  if(!stage) return undefined;
  const previous=CHALLENGE_SCENERY[CHALLENGE_SCENERY.indexOf(stage)-1];
  const t=stage.at===practiceAt?1:Math.min(1,(meters-stage.at)/140);
  return {stage,previous,mix:t*t*(3-2*t)};
}
