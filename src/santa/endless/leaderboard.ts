import {tr} from './i18n.ts';
import {readSoloBest,type Score,type RunRecordKind} from './records.ts';

export type RankedPlayer = { name: string; meters: number };
export type LeaderboardSnapshot = { top: readonly RankedPlayer[]; ownRank: number | null };
/** Display-only snapshot provider. The shipped game deliberately has no network client. */
export type LeaderboardSource = () => LeaderboardSnapshot | null;
export const disconnectedLeaderboard: LeaderboardSource = () => null;

export function paintLeaderboard(panel: HTMLElement, kind:RunRecordKind='standard', read: LeaderboardSource=disconnectedLeaderboard,
  localBest:()=>Score=()=>readSoloBest(()=>window.localStorage)) {
  let board: LeaderboardSnapshot | null = null;
  try { board=read(); } catch { /* A ranking service error must not break retry. */ }
  const top=board?.top.slice(0,3)??[];
  const format=(n:number)=>n.toLocaleString('en-US');
  const saved=board?undefined:localBest();
  const localLeader=saved&&saved.height>0?{name:tr('You'),meters:Math.floor(saved.height/10)}:undefined;
  const leader=board?top[0]:localLeader;
  panel.querySelector('.rank-title')!.textContent=tr(board?'World ranking':'Solo ranking');
  panel.querySelector('.rank-leader')!.textContent=leader?'#1 '+leader.name+' · '+format(leader.meters)+' m':'#1 —';
  const rankable=kind==='standard';
  const rank=board?(rankable&&board.ownRank):localLeader?1:null;
  panel.querySelector('.rank-own')!.textContent=tr('You: {rank}',{rank:rank?'#'+format(rank):'—'});
  panel.querySelector('.rank-status')!.textContent=tr(board
    ?(!rankable?'Unranked run. This score is not submitted.':'Online standings')
    :kind==='checkpoint'?'Stage retry · Personal record only':kind==='practice'?'Practice · Saved best only.':'On this device only.');
  const list=panel.querySelector('ol');
  if (!list) return;
  list.replaceChildren(...top.map(player=>{
    const row=panel.ownerDocument.createElement('li');
    row.textContent=player.name+' · '+format(player.meters)+' m';
    return row;
  }));
  list.hidden=!top.length;
  panel.removeAttribute('open');
}
