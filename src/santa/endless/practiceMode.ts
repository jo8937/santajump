import {saveBest,type Score} from './records.ts';
import {STELLAR_START_METERS,MAGNETAR_METERS,EVENT_HORIZON_METERS,WHITE_HOLE_METERS} from './altitude.ts';
import {HOME_STAR_METERS,SKY_BANDS} from './skyBands.ts';

export const PRACTICE_START_LIVES=99;
export type PracticeStage = {id:string;title:string;at:number;challenge?:true};
export const STANDARD_PRACTICE_STAGES: readonly PracticeStage[]=SKY_BANDS.filter(({at})=>at>0&&at<HOME_STAR_METERS);
export const CHALLENGE_PRACTICE_STAGES: readonly PracticeStage[]=[
  {id:'pulsar',title:'Pulsar',at:STELLAR_START_METERS,challenge:true},
  {id:'magnetar',title:'Magnetar',at:MAGNETAR_METERS,challenge:true},
  {id:'black-hole',title:'Black Hole',at:EVENT_HORIZON_METERS,challenge:true},
  {id:'white-hole',title:'White Hole',at:WHITE_HOLE_METERS,challenge:true},
];
const RETRY_STAGES=[...STANDARD_PRACTICE_STAGES,...CHALLENGE_PRACTICE_STAGES].filter(stage=>stage.at>=5000);

export function reachedRetryStage(localPeak:number):PracticeStage|undefined {
  if(!Number.isFinite(localPeak))return undefined;
  for(let i=RETRY_STAGES.length-1;i>=0;i--)if(RETRY_STAGES[i].at*10<=localPeak)return RETRY_STAGES[i];
  return undefined;
}

const knownPracticeStage=(id:string|null)=>[...STANDARD_PRACTICE_STAGES,...CHALLENGE_PRACTICE_STAGES].find(stage=>stage.id===id);

/** The private host enables this client feature after authenticating the owner. */
export function isPracticeMode(doc: Pick<Document,'querySelector'>, location: Pick<Location,'search'>) {
  const options=new URLSearchParams(location.search);
  return options.get('mode')==='endless'&&options.get('practice')==='1'&&
    doc.querySelector('meta[name="santajump-private-preview"]')?.getAttribute('content')==='1';
}

export function practiceStage(doc: Pick<Document,'querySelector'>,location: Pick<Location,'search'>) {
  if(!isPracticeMode(doc,location))return undefined;
  const id=new URLSearchParams(location.search).get('stage');
  return knownPracticeStage(id);
}

export function practiceRunHref(practice:boolean,seed?:number,stage?:string) {
  const query=new URLSearchParams({mode:'endless'});
  if(practice){
    query.set('practice','1');
    if(stage&&knownPracticeStage(stage))query.set('stage',stage);
  }
  if(seed!==undefined)query.set('seed',String(seed));
  return '?'+query.toString();
}

export function saveScoredBest(practice:boolean,source:Parameters<typeof saveBest>[0],score:Score,previous:Score) {
  // Guard before even asking for access to storage, including on My Star.
  return practice?{best:previous,improved:false,persisted:false}:saveBest(source,score);
}
