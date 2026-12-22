import {tr} from '../endless/i18n.ts';
import {CHALLENGE_PRACTICE_STAGES,PRACTICE_START_LIVES,STANDARD_PRACTICE_STAGES,type PracticeStage} from '../endless/practiceMode';

/** Title-only, unlocked practice. All stage choices come from the same
 *  definitions that the run validates, not from hardcoded release markup. */
export function installPracticeMenu(query:URLSearchParams){
  const button=document.querySelector<HTMLButtonElement>('#practice-open')!;
  const dialog=document.querySelector<HTMLDialogElement>('#practice-dialog')!;
  const form=document.querySelector<HTMLFormElement>('#practice-stage-form')!;
  const select=form.querySelector<HTMLSelectElement>('select')!;
  const option=({id,title,at}:PracticeStage)=>new Option(`${tr(title)} · ${at} m`,id);
  select.append(...STANDARD_PRACTICE_STAGES.map(option));
  const challenge=document.createElement('optgroup');
  challenge.label=tr('Challenge sky');
  challenge.append(...CHALLENGE_PRACTICE_STAGES.map(option));
  select.append(challenge);
  refreshPracticeLanguage();
  const raw=query.get('seed');
  if(raw!==null&&/^\d{1,10}$/.test(raw)&&Number(raw)<=0xffffffff){
    const input=document.createElement('input');
    input.type='hidden';input.name='seed';input.value=String(Number(raw));
    form.append(input);
  }
  button.addEventListener('click',()=>dialog.showModal());
  document.getElementById('practice-cancel')!.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>button.focus({preventScroll:true}));
  button.hidden=false;
}

export function refreshPracticeLanguage(){
  const summary=document.getElementById('practice-summary');
  if(summary)summary.textContent=tr('{lives} lives · All skills · No records',{lives:PRACTICE_START_LIVES});
  const select=document.querySelector<HTMLSelectElement>('#practice-stage-form select');
  if(!select)return;
  const stages=new Map([...STANDARD_PRACTICE_STAGES,...CHALLENGE_PRACTICE_STAGES].map(stage=>[stage.id,stage]));
  for(const option of select.options){
    const stage=stages.get(option.value);
    option.textContent=stage?`${tr(stage.title)} · ${stage.at} m`:`${tr('Nordic Village')} · 0 m`;
  }
  const group=select.querySelector('optgroup');
  if(group)group.label=tr('Challenge sky');
}
