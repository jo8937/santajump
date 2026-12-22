type PauseActions = {
  skills: () => {title:string;help:string}[];
  canPause: () => boolean;
  onPause: () => void;
  onContinue: () => void;
  onRestart: () => void;
  focusGame: () => void;
};

/** A DOM-only controller; the scene owns game time, audio and restart state. */
export class EndlessPauseMenu {
  private readonly opener = document.querySelector<HTMLButtonElement>('#pause-open')!;
  private readonly skillOpener = document.querySelector<HTMLButtonElement>('#skill-pause-open')!;
  private readonly skillSection = document.querySelector<HTMLElement>('#pause-skills')!;
  private readonly skillList = document.querySelector<HTMLElement>('#pause-skill-list')!;
  private spaceButton?:HTMLButtonElement;
  private readonly dialog = document.querySelector<HTMLDialogElement>('#pause-dialog')!;
  private readonly continueButton = document.querySelector<HTMLButtonElement>('#pause-continue')!;
  private readonly restartButton = document.querySelector<HTMLButtonElement>('#pause-restart')!;
  // Move the actual HUD controls into the native modal while it is open.
  // Keeping their DOM identity preserves event handlers and settings; the
  // native dialog still makes the game and other background controls inert.
  private readonly hudControls = ['#endless-audio','#santa-speed'].map(selector=>{
    const button=document.querySelector<HTMLButtonElement>(selector)!;
    return {button,marker:document.createComment('pause HUD position')};
  });

  constructor(private readonly actions: PauseActions) {
    document.getElementById('mode-back')!.hidden = true;
    this.setAvailable(true);
    this.opener.addEventListener('click',this.fromButton);
    this.skillOpener.addEventListener('click',this.fromButton);
    for(const el of [this.skillOpener,this.opener,this.dialog]){
      el.addEventListener('keydown',this.buttonSpace);
      el.addEventListener('keyup',this.buttonSpace);
    }
    this.continueButton.addEventListener('click', this.resume);
    this.restartButton.addEventListener('click', this.restart);
    this.dialog.addEventListener('cancel', this.cancel);
    window.addEventListener('keydown', this.keydown);
  }

  public get opened() { return this.dialog.open; }

  public setAvailable(available: boolean) {
    this.opener.hidden = !available;
    if (!available && this.opened) this.closeDialog();
    // Never expose the ordinary title link underneath the pause or results UI.
    document.getElementById('mode-back')!.hidden = true;
  }

  public destroy() {
    this.setAvailable(false);
    this.opener.removeEventListener('click',this.fromButton);
    this.skillOpener.removeEventListener('click',this.fromButton);
    for(const el of [this.skillOpener,this.opener,this.dialog]){
      el.removeEventListener('keydown',this.buttonSpace);
      el.removeEventListener('keyup',this.buttonSpace);
    }
    this.continueButton.removeEventListener('click', this.resume);
    this.restartButton.removeEventListener('click', this.restart);
    this.dialog.removeEventListener('cancel', this.cancel);
    window.removeEventListener('keydown', this.keydown);
  }

  private fromButton = () => this.show();

  private show = () => {
    if (this.opened || this.opener.hidden || !this.actions.canPause()) return;
    const skills=this.actions.skills();
    this.skillList.replaceChildren(...skills.map(({title,help})=>{
      const row=document.createElement('div');
      const name=document.createElement('dt');
      const description=document.createElement('dd');
      name.textContent=title;description.textContent=help;
      row.append(name,description);
      return row;
    }));
    this.skillSection.hidden=!skills.length;
    for(const {button,marker} of this.hudControls){
      button.before(marker);
      this.dialog.prepend(button);
    }
    // The bottom Pause button may have scrolled the top HUD offscreen.
    // Reveal the complete frozen playfield before placing its real controls.
    window.scrollTo(0,0);
    this.dialog.showModal();
    this.actions.onPause();
    this.continueButton.focus({preventScroll: true});
  };

  private finish(restart: boolean) {
    if (!this.opened) return;
    this.spaceButton=undefined;
    this.closeDialog();
    if (restart) this.actions.onRestart();
    else this.actions.onContinue();
    this.actions.focusGame();
  }

  private closeDialog(){
    this.dialog.close();
    for(const {button,marker} of this.hudControls)marker.replaceWith(button);
  }

  private resume = () => this.finish(false);
  private restart = () => this.finish(true);
  private cancel = (event: Event) => {
    event.preventDefault();
    this.resume();
  };
  private buttonSpace = (event: KeyboardEvent) => {
    if(event.code!=='Space'&&event.key!==' ')return;
    const button=event.target===this.dialog?this.continueButton:event.target;
    if(!(button instanceof HTMLButtonElement))return;
    // Emulate native button keyboard behavior locally, before Phaser captures
    // Space. Firing on release keeps the press that closed Pause out of play.
    event.preventDefault();
    event.stopPropagation();
    if(event.type==='keydown'){
      if(!event.repeat)this.spaceButton=button;
      return;
    }
    const armed=this.spaceButton;
    this.spaceButton=undefined;
    if(armed===button)button.click();
  };
  private keydown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.repeat || event.defaultPrevented || this.opener.hidden) return;
    // Let the dialog's native cancel event handle Escape while open.
    if (!this.opened && this.actions.canPause()) {
      event.preventDefault();
      this.show();
    }
  };
}
