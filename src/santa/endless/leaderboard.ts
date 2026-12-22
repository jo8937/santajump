export type RankedPlayer = { name: string; meters: number };
export type LeaderboardSnapshot = { top: readonly RankedPlayer[]; ownRank: number | null };
/** Display-only snapshot provider. The shipped game deliberately has no network client. */
export type LeaderboardSource = () => LeaderboardSnapshot | null;
export const disconnectedLeaderboard: LeaderboardSource = () => null;

export function paintLeaderboard(panel: HTMLElement, rankable=true, read: LeaderboardSource=disconnectedLeaderboard) {
  let board: LeaderboardSnapshot | null = null;
  try { board=read(); } catch { /* A ranking service error must not break retry. */ }
  const top=board?.top.slice(0,3)??[];
  const format=(n:number)=>n.toLocaleString('en-US');
  const leader=top[0];
  panel.querySelector('.rank-leader')!.textContent=leader?'#1 '+leader.name+' · '+format(leader.meters)+' m':'#1 —';
  const rank=rankable&&board?.ownRank;
  panel.querySelector('.rank-own')!.textContent='You: '+(rank?'#'+format(rank):'—');
  panel.querySelector('.rank-status')!.textContent=!rankable?'Unranked run. This score is not submitted.':board?'Online standings':'Online rankings not connected yet.';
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
