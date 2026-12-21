type PauseActions = {
  skills: () => {title:string;help:string}[];
  canPause: () => boolean;
  onPause: () => void;
  onContinue: () => void;
  onRestart: () => void;
  onSound: () => void;
};

/** A DOM-only controller; the scene owns game time, audio and restart state. */
export class EndlessPauseMenu {
  private readonly opener = document.querySelector<HTMLButtonElement>('#pause-open')!;
  private readonly skillOpener = document.querySelector<HTMLButtonElement>('#skill-pause-open')!;
  private readonly skillSection = document.querySelector<HTMLElement>('#pause-skills')!;
  private readonly skillList = document.querySelector<HTMLElement>('#pause-skill-list')!;
  private invoker:HTMLButtonElement;
  private readonly dialog = document.querySelector<HTMLDialogElement>('#pause-dialog')!;
  private readonly continueButton = document.querySelector<HTMLButtonElement>('#pause-continue')!;
  private readonly restartButton = document.querySelector<HTMLButtonElement>('#pause-restart')!;
  private readonly soundButton = document.querySelector<HTMLButtonElement>('#pause-sound')!;
  private readonly soundLabel = this.soundButton.querySelector('span')!;

  constructor(private readonly actions: PauseActions) {
    document.getElementById('mode-back')!.hidden = true;
    this.setAvailable(true);
    this.invoker=this.opener;
    this.opener.addEventListener('click',this.fromButton);
    this.skillOpener.addEventListener('click',this.fromButton);
    this.skillOpener.addEventListener('keydown',this.buttonSpace);
    this.opener.addEventListener('keydown', this.buttonSpace);
    this.dialog.addEventListener('keydown', this.buttonSpace);
    this.continueButton.addEventListener('click', this.resume);
    this.restartButton.addEventListener('click', this.restart);
    this.soundButton.addEventListener('click',this.actions.onSound);
    this.dialog.addEventListener('cancel', this.cancel);
    window.addEventListener('keydown', this.keydown);
  }

  public get opened() { return this.dialog.open; }

  public setAudioLabel(label: string) { this.soundLabel.textContent=label; }

  public setAvailable(available: boolean) {
    this.opener.hidden = !available;
    if (!available && this.opened) this.dialog.close();
    // Never expose the ordinary title link underneath the pause or results UI.
    document.getElementById('mode-back')!.hidden = true;
  }

  public destroy() {
    this.setAvailable(false);
    this.opener.removeEventListener('click',this.fromButton);
    this.skillOpener.removeEventListener('click',this.fromButton);
    this.skillOpener.removeEventListener('keydown',this.buttonSpace);
    this.opener.removeEventListener('keydown', this.buttonSpace);
    this.dialog.removeEventListener('keydown', this.buttonSpace);
    this.continueButton.removeEventListener('click', this.resume);
    this.restartButton.removeEventListener('click', this.restart);
    this.soundButton.removeEventListener('click',this.actions.onSound);
    this.dialog.removeEventListener('cancel', this.cancel);
    window.removeEventListener('keydown', this.keydown);
  }

  private fromButton = (event: MouseEvent) =>
    this.show(event.currentTarget===this.skillOpener?this.skillOpener:this.opener);

  private show = (invoker=this.opener) => {
    if (this.opened || this.opener.hidden || !this.actions.canPause()) return;
    this.invoker=invoker;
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
    this.dialog.showModal();
    this.actions.onPause();
    this.continueButton.focus({preventScroll: true});
  };

  private finish(restart: boolean) {
    if (!this.opened) return;
    this.dialog.close();
    if (restart) this.actions.onRestart();
    else this.actions.onContinue();
    const target=!restart&&this.invoker===this.skillOpener?this.skillOpener:this.opener;
    target.focus({preventScroll:true});
  }

  private resume = () => this.finish(false);
  private restart = () => this.finish(true);
  private cancel = (event: Event) => {
    event.preventDefault();
    this.resume();
  };
  private buttonSpace = (event: KeyboardEvent) => {
    const button = event.target;
    if (event.code !== 'Space' || !(button instanceof HTMLButtonElement)) return;
    // Phaser captures Space globally for jumping. Activate focused menu buttons
    // here before that capture can swallow the usual native click.
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) button.click();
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
