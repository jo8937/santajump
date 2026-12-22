import {applyLanguage,currentLanguage,setLanguage,type Language} from '../endless/i18n.ts';
import {paintLeaderboard} from '../endless/leaderboard';
import {refreshPracticeLanguage} from './practiceMenu';

export function installOptionsMenu(){
  const opener=document.getElementById('options-open') as HTMLButtonElement;
  const dialog=document.getElementById('options-dialog') as HTMLDialogElement;
  const form=document.getElementById('language-form') as HTMLFormElement;
  const select=form.querySelector('select')!;
  opener.addEventListener('click',()=>{
    select.value=currentLanguage();
    dialog.showModal();
  });
  document.getElementById('options-cancel')!.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>opener.focus({preventScroll:true}));
  form.addEventListener('submit',event=>{
    event.preventDefault();
    setLanguage(select.value as Language);
    applyLanguage(document);
    refreshPracticeLanguage();
    paintLeaderboard(document.getElementById('title-ranking')!);
    dialog.close();
  });
}
