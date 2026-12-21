import {saveBest,type Score} from './records.ts';
import {SKY_BANDS} from './skyBands.ts';

export const PRACTICE_START_LIVES=99;

/** The private host enables this client feature after authenticating the owner. */
export function isPracticeMode(doc: Pick<Document,'querySelector'>, location: Pick<Location,'search'>) {
  const options=new URLSearchParams(location.search);
  return options.get('mode')==='endless'&&options.get('practice')==='1'&&
    doc.querySelector('meta[name="santajump-private-preview"]')?.getAttribute('content')==='1';
}

export function practiceStage(doc: Pick<Document,'querySelector'>,location: Pick<Location,'search'>) {
  if(!isPracticeMode(doc,location))return undefined;
  const id=new URLSearchParams(location.search).get('stage');
  return SKY_BANDS.find(band=>band.id===id&&band.at>0);
}

export function practiceRunHref(practice:boolean,seed?:number,stage?:string) {
  const query=new URLSearchParams({mode:'endless'});
  if(practice){
    query.set('practice','1');
    if(stage&&SKY_BANDS.some(b=>b.id===stage&&b.at>0))query.set('stage',stage);
  }
  if(seed!==undefined)query.set('seed',String(seed));
  return '?'+query.toString();
}

export function saveScoredBest(practice:boolean,source:Parameters<typeof saveBest>[0],score:Score,previous:Score) {
  // Guard before even asking for access to storage, including on My Star.
  return practice?{best:previous,improved:false,persisted:false}:saveBest(source,score);
}
