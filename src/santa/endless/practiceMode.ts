import {saveBest,type Score} from './records.ts';

export const PRACTICE_START_LIVES=99;

/** The private host enables this client feature after authenticating the owner. */
export function isPracticeMode(doc: Pick<Document,'querySelector'>, location: Pick<Location,'search'>) {
  const options=new URLSearchParams(location.search);
  return options.get('mode')==='endless'&&options.get('practice')==='1'&&
    doc.querySelector('meta[name="santajump-private-preview"]')?.getAttribute('content')==='1';
}

export function practiceRunHref(practice:boolean,seed?:number) {
  const query=new URLSearchParams({mode:'endless'});
  if(practice)query.set('practice','1');
  if(seed!==undefined)query.set('seed',String(seed));
  return '?'+query.toString();
}

export function saveScoredBest(practice:boolean,source:Parameters<typeof saveBest>[0],score:Score,previous:Score) {
  // Guard before even asking for access to storage, including on My Star.
  return practice?{best:previous,improved:false,persisted:false}:saveBest(source,score);
}
