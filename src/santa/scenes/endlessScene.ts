import {paintLeaderboard} from '../endless/leaderboard';
import {challengeSceneryAt} from '../endless/challengeSky';
import {descentHeight, giftTrailCount, stageAt} from '../endless/skyBands';
import {EndlessScenery} from './endlessScenery';
import {StageStamp} from './stageStamp';
import {EndlessPauseMenu} from './endlessPauseMenu';
import {blinkState, spikeBounds, Gift, GiftPickup, Run, screenY, STEP_MS} from '../endless/ascent';
import {AndromedaLaunch,ANDROMEDA_LAUNCH_MS} from './andromedaLaunch';
import {BoostPresentation} from './boostPresentation';
import {SkillJumpPresentation} from './skillJumpPresentation';
import {WallJumpCue} from './wallJumpCue';
import {SkillUnlockPresentation} from './skillUnlockPresentation';
import {AIR_JUMP_METERS} from '../endless/airJump';
import {WALL_BOOST_METERS} from '../endless/wallBoost';
import {LAST_KICK_METERS} from '../endless/lastKick';
import {LastKickJet} from './lastKickJet';
import {AirInputCue} from './airInputCue';
import {REVERSE_DIVE_METERS} from '../endless/reverseDive';
import {FEVER_BOX_SIZE,GIFT_BOX_SIZE} from '../endless/giftBox';
import {GIFT_FEVER_FRAMES,GIFT_FEVER_ID_BASE,MAX_RUN_GIFTS} from '../endless/giftFever';
import {LifeAwardPresentation} from './lifeAwardPresentation';
import {AudioMode, nextAudioMode, readAudioMode, saveAudioMode, VOLUME} from '../endless/audio';
import {readBest, Score} from '../endless/records';
import {isPracticeMode, practiceStage, practiceRunHref, reachedRetryStage, saveScoredBest} from '../endless/practiceMode';

export class EndlessScene extends Phaser.Scene {
  public run: Run;
  private santa: Phaser.GameObjects.Sprite;
  private portrait: Phaser.GameObjects.Image;
  private lifeHats: Phaser.GameObjects.Image[];
  private progressGift: Phaser.GameObjects.Image;
  private lifeCount: Phaser.GameObjects.Text;
  private rescueNoticeUntil = 0;
  private nextLifeText: Phaser.GameObjects.Text;
  private nextLifeBar: Phaser.GameObjects.Graphics;
  private rescueTarget: Phaser.GameObjects.Graphics;
  private rescueHint: Phaser.GameObjects.Text;
  private stats: Phaser.GameObjects.Text;
  private resultSanta: Phaser.GameObjects.Image;
  private resultAt: number | undefined;
  private retryAt: number | undefined;
  private retrySeed: number | undefined;
  private retryStageAt: number | undefined;
  private waitForRelease = false;
  private space: Phaser.Input.Keyboard.Key;
  private platforms: Phaser.GameObjects.Image[] = [];
  private giftPool: Phaser.GameObjects.Image[] = [];
  private marks: Phaser.GameObjects.Text[] = [];
  private best: Score;
  private label: Phaser.GameObjects.Text;
  private soundJump: Phaser.Sound.BaseSound;
  private soundBgm: Phaser.Sound.BaseSound;
  private soundGift: Phaser.Sound.BaseSound;
  private soundRescue: Phaser.Sound.BaseSound;
  private soundUnlock: Phaser.Sound.BaseSound;
  private audioMode: AudioMode;
  private audioButton: HTMLButtonElement;
  private speedButton: HTMLButtonElement;
  private skillHud: HTMLElement;
  private skills: {icon:HTMLElement;altitude:number;hue:number;help:string}[];
  private skillUnlock:SkillUnlockPresentation;
  private pauseMenu: EndlessPauseMenu;
  private audioUnlocked = false;
  private reduceMotion = false;
  private scenery: EndlessScenery;
  private sceneryHeight=0;
  private sceneryCamera=0;
  private stageStamp: StageStamp;
  private stageBanner: Phaser.GameObjects.Text;
  private meteorGraphic: Phaser.GameObjects.Graphics;
  private gimmickGraphic: Phaser.GameObjects.Graphics;
  private priorMelting=new Map<number,{x:number;y:number;width:number}>();
  private spikeTiles: Phaser.GameObjects.Image[] = [];
  private outerWalkerBody: Phaser.GameObjects.Sprite;
  private outerWalkerGlow: Phaser.GameObjects.Graphics;
  private parcelMarker: Phaser.GameObjects.Graphics;
  private feverGlow: Phaser.GameObjects.Graphics;
  private feverBanner: Phaser.GameObjects.Text;
  private wasSpikeStunned=false;
  private boostPresentation: BoostPresentation;
  private skillJumpPresentation: SkillJumpPresentation;
  private wallJumpCue: WallJumpCue;
  private lastKickJet: LastKickJet;
  private airInputCue: AirInputCue;
  private lifeAward: LifeAwardPresentation;
  private stageId = '';
  private giftTrail: Phaser.GameObjects.Image[] = [];
  private endingAt: number | undefined;
  private followingSky:Run|undefined;
  private followingSeed:number|undefined;
  private endingDone = false;
  private endingRevealed=false;
  private andromedaLaunch:AndromedaLaunch;
  private summitGlow:Phaser.GameObjects.Graphics;
  private summitMark:Phaser.GameObjects.Text;
  private endingSkip: HTMLButtonElement;
  private accumulator = 0;
  private started = false;
  private pendingJump = false;
  private seed: number;
  private practiceStart:ReturnType<typeof practiceStage>;
  private widthPx: number;
  private heightPx: number;

  constructor() { super({key: 'EndlessScene'}); }

  create() {
    this.widthPx = this.sys.canvas.width;
    this.heightPx = this.sys.canvas.height;
    this.sys.canvas.tabIndex=-1;
    this.sys.canvas.setAttribute('aria-label','SantaJump play area');
    const query = new URLSearchParams(location.search);
    const raw = query.get('seed');
    this.seed = raw !== null && /^\d{1,10}$/.test(raw) && Number(raw) <= 0xffffffff
      ? Number(raw) : (Math.random() * 0x100000000) >>> 0;
    this.practiceStart=practiceStage(document,location);
    this.run=this.makeRun(this.seed,isPracticeMode(document,location));
    this.best = readBest(() => window.localStorage);
    this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.scenery = new EndlessScenery(this, this.widthPx, this.heightPx, this.reduceMotion);
    this.meteorGraphic=this.add.graphics().setDepth(1.7);
    this.gimmickGraphic=this.add.graphics().setDepth(.6);
    this.outerWalkerGlow=this.add.graphics().setDepth(1.1);
    this.outerWalkerBody=this.add.sprite(0,0,'outer-walker',0)
      .setOrigin(.5,91/96).setDisplaySize(54,54).setDepth(1.55).setVisible(false);
    this.outerWalkerBody.name='outer-walker-body';
    this.parcelMarker=this.add.graphics().setDepth(1.4);
    this.feverGlow=this.add.graphics().setDepth(1.1);
    this.feverBanner=this.add.text(this.widthPx/2,145,'',{
      fontFamily:'system-ui, sans-serif',fontSize:'14px',fontStyle:'bold',color:'#24183e',
      backgroundColor:'#ffe2a2',padding:{x:11,y:5}
    }).setOrigin(.5,0).setDepth(6).setVisible(false);
    this.boostPresentation=new BoostPresentation(this,this.widthPx,this.heightPx,this.reduceMotion);
    this.skillJumpPresentation=new SkillJumpPresentation(this,this.reduceMotion);
    this.andromedaLaunch=new AndromedaLaunch(this,this.widthPx,this.heightPx);
    this.summitGlow=this.add.graphics().setDepth(1.3).setName('my-star-platform');
    this.summitMark=this.add.text(this.widthPx/2,0,'★  MY STAR',{
      fontFamily:'system-ui,sans-serif',fontSize:'14px',fontStyle:'bold',color:'#fff2b8',
      stroke:'#301441',strokeThickness:4,
    }).setOrigin(.5,1).setDepth(1.6).setVisible(false).setName('my-star-platform-label');
    this.lastKickJet=new LastKickJet(this,this.reduceMotion);
    this.airInputCue=new AirInputCue(this,this.widthPx,this.heightPx);
    this.wallJumpCue=new WallJumpCue(this,this.widthPx,this.heightPx,this.reduceMotion);
    this.skillUnlock=new SkillUnlockPresentation(this,this.reduceMotion);
    this.santa = this.add.sprite(200, 0, 'santa', 5).setScale(.6).setOrigin(.5, .92).setDepth(2);

    for (const [key, start, end] of [['endless-left', 0, 3], ['endless-right', 5, 8]] as const) {
      if (!this.anims.get(key)) {
        this.anims.create({key, frames: this.anims.generateFrameNumbers('santa', {start, end}), frameRate: 10, repeat: -1});
      }
    }
    this.space = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.soundJump = this.sound.add('jump');
    this.soundGift = this.sound.add('gift-chime');
    this.soundRescue = this.sound.add('star-rescue');
    this.soundUnlock = this.sound.add('skill-unlock');
    this.soundBgm = this.sound.add('bgm', {loop: true, volume: .35});
    this.lifeAward=new LifeAwardPresentation(this,this.reduceMotion);
    const portraitX = this.widthPx - 43;
    this.portrait = this.add.image(portraitX, 40, 'icon', 0).setDisplaySize(72, 72).setDepth(9);
    this.addLifeGauge(portraitX);
    this.rescueTarget = this.add.graphics().setDepth(1.8);
    this.rescueHint = this.add.text(this.widthPx/2, 147, '', {
      fontFamily:'system-ui, sans-serif', fontSize:'14px', fontStyle:'bold',
      color:'#fff1bc', backgroundColor:'#171b3d', padding:{x:10,y:5},
    }).setOrigin(.5,0).setDepth(6).setVisible(false);
    this.resultSanta = this.add.image(this.widthPx / 2, 0, 'scg', 2).setDepth(7).setVisible(false);
    this.audioButton = document.getElementById('endless-audio') as HTMLButtonElement;
    this.audioButton.hidden = false;
    this.speedButton=document.getElementById('santa-speed') as HTMLButtonElement;
    this.speedButton.hidden=false;
    this.skillHud=document.getElementById('unlocked-skills')!;
    this.skills=([['wall',WALL_BOOST_METERS,0x8ee8ff,'Tap when the solid gold arrow appears at the wall. Works while falling, too.'],
      ['air',AIR_JUMP_METERS,0xe4ccff,'Tap again in midair while Santa’s hat pompom is purple. Recharges on landing.'],
      ['dive',REVERSE_DIVE_METERS,0xffbc73,'Hold while falling to slow down. After 0.2s, you turn back. Release to drop straight down.'],
      ['kick',LAST_KICK_METERS,0xb2fff0,'After Double Jump, tap twice while falling. The teal sparks confirm the first tap. A quick third tap at the arrow turns you mid-rise.']] as const).map(([key,meters,hue,help])=>({
        icon:this.skillHud.querySelector<HTMLElement>(`[data-skill="${key}"]`)!,altitude:meters*10,hue,help
      }));
    this.paintSantaSpeed();
    this.pauseMenu = new EndlessPauseMenu({
      skills: () => this.skills.filter(skill=>this.run.skillPeak>=skill.altitude).map(({icon,help})=>({title:icon.getAttribute('aria-label')!,help})),
      canPause: () => !this.run.over && this.resultAt === undefined && this.endingAt === undefined,
      onPause: () => {
        this.pendingJump = false;
        this.soundJump.stop();
        this.soundGift.stop();
        this.soundRescue.stop();
        this.soundUnlock.stop();
        this.lifeAward.silence();
        if (this.soundBgm.isPlaying) this.soundBgm.pause();
        this.scene.pause();
      },
      focusGame: () => this.sys.canvas.focus({preventScroll:true}),
      onContinue: () => this.continueFromPause(false),
      onRestart: () => this.continueFromPause(true),
      onSound: () => this.cycleAudioMode(),
    });
    this.endingSkip = document.getElementById('star-skip') as HTMLButtonElement;
    const skip = () => this.finishHomeStar();
    this.endingSkip.addEventListener('click', skip);
    this.events.once('shutdown', () => this.endingSkip.removeEventListener('click', skip));
    this.audioMode = readAudioMode(() => window.localStorage);
    this.updateSoundButton();
    const startInput = () => {
      if (this.pauseMenu.opened || this.resultAt !== undefined || this.endingAt !== undefined || this.waitForRelease) return;
      this.pendingJump = true;
      this.unlockAudio();
    };
    const keyboardStart = () => { if (!this.hudHasFocus()) startInput(); };
    const changeSound = (event: MouseEvent) => {
      // A pointer click should return Space to the game. Keyboard users
      // activating the control deliberately keep their normal tab focus.
      if (event.detail > 0) this.audioButton.blur();
      this.cycleAudioMode();
    };
    const same = document.getElementById('retry-run') as HTMLAnchorElement;
    const fresh = document.getElementById('new-run') as HTMLAnchorElement;
    const stage = document.getElementById('retry-stage') as HTMLButtonElement;
    const stageClick = () => {
      if(!stage.hidden) this.beginRetry(true,reachedRetryStage(this.run.highest)?.at);
    };
    stage.addEventListener('click',stageClick);
    const retry = (event: MouseEvent, sameMap: boolean) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      this.beginRetry(sameMap);
    };
    const sameClick = (event: MouseEvent) => retry(event, true);
    const freshClick = (event: MouseEvent) => retry(event, false);
    const resultSpace = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || this.resultAt === undefined
          || (document.activeElement !== same && document.activeElement !== fresh &&
            document.activeElement !== stage)) return;
      event.preventDefault();
      if (!event.repeat) {
        if(document.activeElement===stage)stageClick();
        else this.beginRetry(document.activeElement === same);
      }
    };
    same.addEventListener('click', sameClick);
    fresh.addEventListener('click', freshClick);
    window.addEventListener('keydown', resultSpace);
    const changeSpeed=(event:MouseEvent)=>{
      if(this.pauseMenu.opened||this.run.over||this.resultAt!==undefined||this.endingAt!==undefined)return;
      this.run.santaSpeed=this.run.santaSpeed===1?2:1;
      this.paintSantaSpeed();
      if(event.detail>0)this.speedButton.blur();
    };
    const isolateSpeedSpace=(event:KeyboardEvent)=>{
      if(event.code==='Space')event.stopPropagation();
    };
    this.speedButton.addEventListener('keydown',isolateSpeedSpace);
    this.speedButton.addEventListener('keyup',isolateSpeedSpace);
    this.speedButton.addEventListener('click',changeSpeed);
    this.audioButton.addEventListener('click', changeSound);
    this.input.on('pointerdown', startInput);
    this.input.keyboard.on('keydown-SPACE', keyboardStart);
    this.events.once('shutdown', () => {
      same.removeEventListener('click', sameClick);
      stage.removeEventListener('click',stageClick);
      fresh.removeEventListener('click', freshClick);
      window.removeEventListener('keydown', resultSpace);
      this.pauseMenu.destroy();
      this.audioButton.removeEventListener('click', changeSound);
      this.audioButton.hidden = true;
      this.speedButton.removeEventListener('keydown',isolateSpeedSpace);
      this.speedButton.removeEventListener('keyup',isolateSpeedSpace);
      this.speedButton.removeEventListener('click',changeSpeed);
      this.speedButton.hidden=true;
      this.skillHud.hidden=true;
      this.input.off('pointerdown', startInput);
      this.input.keyboard.off('keydown-SPACE', keyboardStart);
      this.soundBgm.destroy();
      this.soundJump.destroy();
      this.soundGift.destroy();
      this.soundRescue.destroy();
      this.soundUnlock.destroy();
      this.lifeAward.destroy();
    });
    this.label = this.add.text(this.widthPx/2, 7, '', {
      fontFamily: 'system-ui, sans-serif', fontSize: '23px', fontStyle: 'bold', color: '#fefefe',
      padding: {x: 10, y: 2}, backgroundColor: '#081052'
    }).setOrigin(.5,0).setDepth(8);
    this.stats = this.add.text(this.widthPx/2, 39, '', {
      fontFamily: 'system-ui, sans-serif', fontSize: '12px', color: '#e5f3ff',
      padding: {x: 6, y: 4}, backgroundColor: '#081052'
    }).setOrigin(.5,0).setDepth(8);
    this.stageStamp = new StageStamp(this,this.widthPx,this.reduceMotion);
    this.stageBanner = this.stageStamp.title;
    this.paint();
  }

  private get giftGaugeX(){return this.widthPx-104;}
  private static readonly GIFT_GAUGE_WIDTH=97;
  private static readonly GIFT_BAR_HEIGHT=7;

  private addLifeGauge(x: number) {
    this.nextLifeBar = this.add.graphics().setDepth(8.5);
    this.lifeHats = [-21, 0, 21].map(dx =>
      this.add.image(x+dx, 89, 'hat', 0).setDisplaySize(20,20).setDepth(9));
    this.lifeCount = this.add.text(x-2,89,'', {
      fontFamily:'system-ui, sans-serif', fontSize:'15px', fontStyle:'bold',color:'#fefefe',
      stroke:'#081052', strokeThickness:3
    }).setOrigin(0,.5).setDepth(9);
    this.progressGift = this.add.image(this.giftGaugeX+13,116,'gift-box-ribbon').setDisplaySize(17,17).setDepth(9);
    this.nextLifeText = this.add.text(this.giftGaugeX+59,116,'', {
      fontFamily:'system-ui, sans-serif', fontSize:'15px', fontStyle:'bold',color:'#fff3cd'
    }).setOrigin(.5,.5).setDepth(9);
  }

  private paintLife(alive: boolean, visible: boolean) {
    const stock = alive ? this.run.extraLives : 0;
    if(this.run.isPractice){
      this.lifeHats.forEach((hat,i)=>hat.setVisible(visible&&i===0).setAlpha(stock>0?1:.09).setX(this.portrait.x-15));
      this.lifeCount.setVisible(visible).setText(String(stock));
    }else{
      const overflow = stock >= this.lifeHats.length + 1;
      this.lifeHats.forEach((hat, i) => hat.setVisible(visible && (!overflow || i===0))
        .setAlpha(i<stock ? 1 : .09)
        .setX(this.portrait.x+(overflow ? -15 : (i-1)*21)));
      this.lifeCount.setVisible(visible && overflow).setText(overflow ? '+'+stock : '');
    }
    this.progressGift.setVisible(visible);
    const goal=this.run.nextLifeAt??MAX_RUN_GIFTS;
    const label=this.run.gifts+' / '+goal;
    this.nextLifeText.setVisible(visible);
    if(this.nextLifeText.text!==label){
      this.nextLifeText.setText(label);
      // Preserve the larger type for everyday scores, fitting double
      // four-digit totals without touching the gift icon or the edge.
      this.nextLifeText.setScale(Math.min(1,68/this.nextLifeText.width));
    }
    const bars=this.nextLifeBar.clear().setVisible(visible);
    if (visible) {
      const left=this.giftGaugeX, panelWidth=EndlessScene.GIFT_GAUGE_WIDTH;
      const x=left+5,y=129,width=panelWidth-10,h=EndlessScene.GIFT_BAR_HEIGHT;
      bars.fillStyle(0x081052,.93).fillRoundedRect(left,103,panelWidth,39,6);
      bars.lineStyle(1,0x7eb4c8,.72).strokeRoundedRect(left,103,panelWidth,39,6);
      bars.fillStyle(0x293759,.98).fillRoundedRect(x,y,width,h,h/2);
      const filled=Math.min(width,width*this.run.gifts/goal);
      if (filled>0) bars.fillStyle(0xffd983,.96).fillRoundedRect(x,y,filled,h,Math.min(h/2,filled/2));
    }
  }

  private lifeEffectX(displayedStock:number) {
    return this.portrait.x+(this.run.isPractice||displayedStock>=4 ? -15 : (Math.max(0,displayedStock-1)-1)*21);
  }

  private paintRescue() {
    const g=this.rescueTarget;
    g.clear();
    const flight=this.run.rescueFlight;
    const confirm=this.time.now < this.rescueNoticeUntil;
    this.rescueHint.setVisible(Boolean(flight || confirm));
    if (!flight) {
      if (confirm) this.rescueHint.setText('Safe landing');
      return;
    }
    const choices=flight.phase==='descent' && flight.alternateId!==undefined;
    this.rescueHint.setText(choices ? 'Tap to switch the landing' : '★  Star Rescue');
    const draw=(id:number,color:number,primary:boolean)=>{
      const platform=this.run.platforms.find(p=>p.id===id);
      if (!platform) return;
      const y=this.screenY(platform.y);
      if (y<3 || y>=this.heightPx) return;
      g.lineStyle(primary?2.5:1.5,color,primary?.96:.7)
        .strokeRoundedRect(platform.x-3,y-3,platform.width+6,24,5);
      if (primary) g.fillStyle(color,1).fillTriangle(platform.x+platform.width/2-5,y-14,
        platform.x+platform.width/2+5,y-14,platform.x+platform.width/2,y-6);
    };
    draw(flight.targetId,0xffdf78,true);
    if(choices && flight.alternateId!==flight.targetId) draw(flight.alternateId!,0xa3e5ff,false);
  }

  private burstRescue(x: number, y: number) {
    const screen = Math.max(28, Math.min(this.heightPx-25,this.screenY(y)));
    const volume = VOLUME[this.audioMode].rescue;
    if (volume) this.soundRescue.play({volume});
    const count=this.reduceMotion?3:13;
    const core=this.add.image(x,screen,'gift-spark').setDepth(5).setDisplaySize(55,55).setTint(0xffd87a);
    core.name='rescue-star';
    this.tweens.add({targets:core,alpha:0,duration:385,onComplete:()=>core.destroy()});
    for(let i=0;i<count;i++){
      const angle=-Math.PI+Math.PI*2*i/count;
      const r=this.reduceMotion?0:46+(i%4)*16;
      const star=this.add.image(x,screen,'gift-spark').setDepth(5).setDisplaySize(18-i%3*3,18-i%3*3)
        .setTint(i%3?0xffd981:0xf4fbff);
      star.name='rescue-star';
      this.tweens.add({targets:star,x:x+Math.cos(angle)*r,
        y:screen+Math.sin(angle)*r- (this.reduceMotion?0:18),alpha:0,
        duration:430+i%3*90,ease:'Sine.easeOut',onComplete:()=>star.destroy()});
    }
  }

  private screenY(height: number) {
    return screenY(height, this.run.heightCamera, this.heightPx);
  }

  private hudHasFocus() {
    return document.activeElement===this.audioButton||document.activeElement===this.speedButton||(document.activeElement?.id==='pause-open'||document.activeElement?.id==='skill-pause-open');
  }

  private paintSantaSpeed(){
    const speed=this.run.santaSpeed;
    this.speedButton.textContent=speed===2?'2×':'1×';
    this.speedButton.setAttribute('aria-pressed',String(speed===2));
  }

  private continueFromPause(restart: boolean) {
    this.pendingJump = false;
    this.space.reset();
    this.waitForRelease=this.input.activePointer.isDown;
    this.events.once('resume', () => {
      if (restart) {
        this.soundBgm.stop();
        for (const effect of this.children.list.slice()) {
          if (effect.name === 'gift-sparkle' || effect.name === 'gift-box-bonus' || effect.name === 'rescue-star' || effect.name === 'spike-impact' || effect.name === 'wall-skill-spark' || effect.name === 'air-skill-spark' || effect.name === 'wall-recovery-spark') {
            this.tweens.killTweensOf(effect);
            effect.destroy();
          }
        }
        this.resetRun(this.seed);
      } else if (VOLUME[this.audioMode].bgm && this.soundBgm.isPaused) {
        this.soundBgm.resume();
      } else this.applyAudioMode();
    });
    this.scene.resume();
  }

  private cycleAudioMode() {
    this.audioMode = nextAudioMode(this.audioMode);
    saveAudioMode(() => window.localStorage, this.audioMode);
    this.updateSoundButton();
    this.soundJump.stop();
    this.soundGift.stop();
    this.soundRescue.stop();
    this.soundUnlock.stop();
    this.lifeAward.silence();
    this.unlockAudio();
  }

  private updateSoundButton() {
    const state = {on: 'On', quiet: 'Quiet', muted: 'Muted'}[this.audioMode];
    this.audioButton.textContent = 'Sound: ' + state;
    this.audioButton.dataset.audioMode = this.audioMode;
    const label = {on:'On',quiet:'Quiet',muted:'Off'}[this.audioMode];
    this.audioButton.dataset.audioLabel = label;
    this.pauseMenu.setAudioLabel(label);
    this.audioButton.setAttribute('aria-label', 'Sound: ' + state);
    this.audioButton.title = 'Switch between normal, quiet (no music), and muted';
  }

  private unlockAudio() {
    // Retry is a user gesture in the same document: keep the decoded track and
    // resume its context here, not from the delayed animation callback.
    this.audioUnlocked = true;
    const context = (this.sound as Phaser.Sound.WebAudioSoundManager).context;
    if (context && context.state !== 'running') {
      void context.resume().then(() => this.applyAudioMode()).catch(() => {});
    }
    this.applyAudioMode();
  }

  private applyAudioMode() {
    const {bgm} = VOLUME[this.audioMode];
    if (!this.sys.isActive() || this.pauseMenu.opened) return;
    const canPlay = this.retryAt !== undefined || (!this.run.over && this.endingAt === undefined);
    if (!bgm || !canPlay) {
      this.soundBgm.stop();
    } else if (this.audioUnlocked && !this.soundBgm.isPlaying) {
      this.soundBgm.play({volume: bgm, loop: true});
    }
  }

  private makeRun(seed:number,practice:boolean){
    const run=new Run(seed,this.heightPx,practice,true,true);
    if(practice&&this.practiceStart&&!run.startPracticeAt(this.practiceStart.at))
      return new Run(seed,this.heightPx,practice,true,true);
    return run;
  }

  private showGiftPickup(gift: GiftPickup, chime=true) {
    const volume = VOLUME[this.audioMode].gift;
    if (volume && chime) this.soundGift.play({volume});
    const bonus=gift.value===10;
    if(bonus){
      const text=this.add.text(gift.x,this.screenY(gift.y)-12,'+'+gift.credited,{
        color:'#ccffd9',fontFamily:'system-ui,sans-serif',fontSize:'18px',fontStyle:'bold',stroke:'#103332',strokeThickness:3,
      }).setDepth(5).setOrigin(.5,1).setName('gift-box-bonus');
      this.tweens.add({targets:text,y:text.y-(this.reduceMotion?0:25),alpha:0,duration:650,
        ease:'Sine.easeOut',onComplete:()=>text.destroy()});
    }
    const count = this.reduceMotion ? 1 : bonus?7:5;
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI * .5 + i * 2 * Math.PI / count;
      const sparkle = this.add.image(gift.x, this.screenY(gift.y), 'gift-spark')
        .setDepth(4).setDisplaySize(i === 0 ? 16 : 10, i === 0 ? 16 : 10);
      if(bonus)sparkle.setTint(0x85ffc1);
      sparkle.name = 'gift-sparkle';
      this.tweens.add({
        targets: sparkle,
        x: sparkle.x + (this.reduceMotion ? 0 : Math.cos(angle) * 24),
        y: sparkle.y + (this.reduceMotion ? 0 : Math.sin(angle) * 24 - 8),
        alpha: 0,
        duration: 320,
        ease: 'Sine.easeOut',
        onComplete: () => sparkle.destroy(),
      });
    }
  }

  update(_time: number, delta: number) {
    if (this.pauseMenu.opened) return;
    if (this.resultAt !== undefined) { this.paintResult(_time); return; }
    if (this.endingAt !== undefined) { this.paintHomeStar(_time); return; }
    if (this.run.over) return;
    const held = this.input.activePointer.isDown
      || (this.space.isDown && !this.hudHasFocus());
    if (this.waitForRelease) {
      if (held) return;
      this.waitForRelease = false;
    }
    if (!this.started) {
      if (!held && !this.pendingJump) {
        this.scenery.paint(this.sceneryHeight,this.sceneryCamera,_time,this.run.stellarActive,this.practiceStart?.challenge?this.practiceStart.at:undefined);
        this.paintBanner();
        return;
      }
      this.started = true;
    }
    this.accumulator += Math.min(delta, STEP_MS * 5);
    while (this.accumulator >= STEP_MS) {
      this.accumulator -= STEP_MS;
      const current = this.run.player;
      const previousSkillPeak=this.run.skillPeak;
      const previousLives = this.run.extraLives;
      this.run.tick(held || this.pendingJump);
      this.showNewSkills(previousSkillPeak);
      if (this.run.boostLaunch || this.run.wallJump)
        this.boostPresentation.start(this.time.now);
      if(this.run.boostLaunch?.dive){
        const {x,y}=this.run.boostLaunch;
        this.flashAirJump(x,y,true,'hold');
        const vol=VOLUME[this.audioMode].rescue;
        if(vol)this.soundRescue.play({volume:vol*.82});
      }
      if(this.run.wormholeLaunch){
        const {x,y}=this.run.wormholeLaunch;
        this.flashAirJump(x,y,true,'wall');
        const vol=VOLUME[this.audioMode].rescue;
        if(vol) this.soundRescue.play({volume:vol*.9});
      }
      if(this.run.airJump) {
        const {x,y}=this.run.airJump;
        this.skillJumpPresentation.start(this.time.now,this.run.player.direction,'air',x,y+this.santa.displayHeight*.42);
        this.flashAirJump(x,y,true);
        const volume=VOLUME[this.audioMode].jump;
        if(volume) this.soundJump.play({volume:volume*.62,rate:1.16});
      }
      if(this.run.spikeHit||this.run.walkerHit||this.run.diveInterrupted)this.skillJumpPresentation.reset();
      if (this.run.spikeHit) this.flashSpike(this.run.spikeHit.x,this.run.spikeHit.y);
      if (this.run.walkerHit) this.flashSpike(this.run.walkerHit.x,this.run.walkerHit.y,0xcc9cff);
      if(this.run.reverseDive){
        const {x,y}=this.run.reverseDive;
        this.skillJumpPresentation.dive(this.time.now,x,y+this.santa.displayHeight*.42);
        this.flashAirJump(x,y,true,'hold');
        const volume=VOLUME[this.audioMode].jump;
        if(volume)this.soundJump.play({volume:volume*.7,rate:.82});
      }
      if(this.run.lastKickTurn){
        const {x,y}=this.run.lastKickTurn;
        this.lastKickJet.start(this.time.now,x,y);
      }
      if(this.run.lastKick){
        const {x,y}=this.run.lastKick;
        this.lastKickJet.start(this.time.now,x,y);
        const volume=VOLUME[this.audioMode].jump;
        if(volume)this.soundJump.play({volume:volume*.72,rate:1.24});
      }
      const wallJump=this.run.wallJump, wallCue=this.run.wallContact;
      if(wallJump){
        this.skillJumpPresentation.start(this.time.now,this.run.player.direction,wallJump.recovery?'recovery':'wall',
          wallJump.x,wallJump.y+this.santa.displayHeight*.42);
        this.flashWall(wallJump,true);
      }
      else if(wallCue) this.flashWall(wallCue,false);
      this.pendingJump = false;
      if(this.run.extraLives<previousLives) this.lifeAward.spend(this.lifeEffectX(previousLives),89);
      if (this.run.rescue) {
        this.boostPresentation.reset();
        this.skillJumpPresentation.reset();
        const run=this.run, {x,y,cause}=run.rescue;
        // Let the HUD register the spent charge first. The simulation never waits.
        const cueDelay=cause==='spike'||cause==='walker'?65:(this.reduceMotion?65:115);
        this.time.delayedCall(cueDelay,()=>{
          if(this.run===run&&!run.over&&this.endingAt===undefined) this.burstRescue(x,y);
        });
      }
      if (this.run.rescueLanding) this.rescueNoticeUntil = this.time.now + 720;
      const jump = VOLUME[this.audioMode].jump;
      if (jump && !this.run.rescue && current.landed && this.run.player.ticks === 1 && this.run.player.vy > 0) this.soundJump.play({volume: jump});
      const award=this.run.extraLives>previousLives;
      if (award) this.lifeAward.play(this.lifeEffectX(this.run.extraLives),89,VOLUME[this.audioMode].gift);
      for (const gift of this.run.giftPickups) this.showGiftPickup(gift,!award);
      if (this.run.homeStarLanded) { this.startHomeStar(_time); return; }
      if (this.run.over) {
        this.paint(delta);
        this.showResult();
        return;
      }
    }
    this.paint(delta);
  }

  private paint(delta?: number) {
    const vy=this.run.player.vy, now=this.time.now;
    this.sceneryHeight=delta===undefined?this.run.highest:this.boostPresentation.follow(this.sceneryHeight,this.run.highest,delta,now,vy);
    this.sceneryCamera=delta===undefined?this.run.heightCamera:this.boostPresentation.follow(this.sceneryCamera,this.run.heightCamera,delta,now,vy);
    this.boostPresentation.paint(now,vy);
    this.scenery.paint(this.sceneryHeight, this.sceneryCamera, this.time.now,this.run.stellarActive,this.practiceStart?.challenge?this.practiceStart.at:undefined);
    this.paintBanner();
    const {player} = this.run;
    const centerOffset=this.santa.displayHeight*.42;
    this.skillUnlock.paint(now,player.x,this.screenY(player.y)-centerOffset);
    this.wallJumpCue.paint(now,this.run.wallHint,this.screenY(player.y)-centerOffset);
    this.lastKickJet.paint(now,y=>this.screenY(y));
    this.lastKickJet.paintTurn(player.x,this.screenY(player.y)-centerOffset,player.direction,this.run.lastKickTurnReady);
    const angle=this.skillJumpPresentation.paint(now,player.x,player.y+centerOffset,y=>this.screenY(y));
    this.santa.setOrigin(.5,angle ? .5 : .92).setAngle(angle)
      .setPosition(player.x,this.screenY(player.y)-(angle?centerOffset:0));
    if(this.run.spikeStun){
      // Match Classic's turn frame and red hit tint, at the actual point of impact.
      this.santa.anims.stop();
      this.santa.setFrame(4).setTint(0xff666e);
      this.portrait.setFrame(5);
      this.wasSpikeStunned=true;
    }else{
      this.santa.clearTint();
      this.santa.anims.play(player.direction>0?'endless-right':'endless-left',true);
      this.santa.anims.timeScale=this.run.santaSpeed;
      if(this.wasSpikeStunned) this.portrait.setFrame(0);
      this.wasSpikeStunned=false;
    }
    this.airInputCue.paint(this.santa,this.screenY(player.y),this.run.airInputFeedback);
    const trailCount=giftTrailCount(this.run.gifts);
    for (let i=0;i<trailCount;i++) {
      const star=this.giftTrail[i] || (this.giftTrail[i]=this.add.image(0,0,'gift-spark').setDepth(1.5));
      const wave=this.reduceMotion?0:Math.sin(this.time.now*.005+i*1.7)*3;
      star.setPosition(player.x-player.direction*(28+i*8), this.screenY(player.y)-26+i*6+wave)
        .setAlpha(.65-i*.12).setDisplaySize(8-i,8-i).setVisible(true);
    }
    this.giftTrail.slice(trailCount).forEach(star=>star.setVisible(false));
    const summit=this.run.summitPlatform;
    const visible = this.run.platforms.concat(this.run.specials).filter(p => (!summit||p.y<summit.y)&&this.screenY(p.y)>-20&&this.screenY(p.y)<this.heightPx);
    this.gimmickGraphic.clear();
    this.paintNewMeltBreaks(visible);
    let usedSpikes=0,usedMarks=0;
    const glyph = {moving:'↔', crumble:'⌁', ice:'◇', boost:'↑', 'moving-ice':'↔ ◇',
      'crumble-boost':'⌁ ↑',blink:'◷','moving-blink':'↔ ◷',spike:'','air-shelf':'','long-shelf':'','wall-shelf':'','walker-ledge':'',wormhole:'◈'};
    visible.forEach((p, i) => {
      const y=this.screenY(p.y);
      const img = this.platforms[i] || (this.platforms[i] = this.add.image(0, 0, 'panel').setOrigin(0, 0));
      const shortcut=p.kind==='air-shelf'||p.kind==='long-shelf'||p.kind==='wall-shelf';
      img.setPosition(p.x,y).setDisplaySize(p.width,shortcut?24:20).setVisible(true).clearTint().setAlpha(1);
      if (p.kind === 'ice' || p.kind === 'moving-ice') img.setTint(0xc1edff);
      if (p.kind === 'boost' || p.kind === 'crumble-boost') img.setTint(0xffdf92);
      if(shortcut)img.setTint(0xf3f7fc);
      if(p.diveBonus){
        const charged=p.id===this.run.chargedDivePad,color=charged?0xffdf92:0xd6b5ff;
        img.setTint(color);
        this.gimmickGraphic.lineStyle(charged?2:1,color,charged?.92:.72)
          .strokeRoundedRect(p.x,y,p.width,17,5);
      }
      if(p.kind==='wormhole'){
        img.setTint(0x9ed9ff);
        this.paintWormhole(p.x+p.width/2,y,p.width,now);
      }
      if (p.breakAt !== undefined && Math.floor((p.breakAt-this.run.frames)/5)%2===0) img.setAlpha(this.reduceMotion?.7:.55);
      if (p.kind==='spike') {
        const hazard=spikeBounds(p);
        this.gimmickGraphic.fillStyle(0xcb5363,.88).fillRoundedRect(hazard.x,y+3,hazard.width,5,2);
        const count=Math.max(1,Math.ceil(hazard.width/27)), part=hazard.width/count;
        for (let j=0;j<count;j++) {
          const spike=this.spikeTiles[usedSpikes] || (this.spikeTiles[usedSpikes]=this.add.image(0,0,'icespear',0).setOrigin(0,1).setDepth(.7));
          spike.setPosition(hazard.x+part*j,y+4).setDisplaySize(part,23).setVisible(true);
          usedSpikes++;
        }
      }
      if (p.kind==='blink'||p.kind==='moving-blink') {
        const state=blinkState(p,this.run.frames);
        img.setTint(state.solid?0xd6cfff:0xa3b0e8)
          .setAlpha(this.reduceMotion?(state.solid?.95:.16):(state.solid?Math.max(.55,state.alpha):Math.min(.26,state.alpha)));
        if(!state.solid||state.phase!=='solid'){
          const g=this.gimmickGraphic;
          g.lineStyle(1,0xe0d8ff,.83);
          for(let x=p.x;x<p.x+p.width;x+=11) g.lineBetween(x,y+3,Math.min(x+6,p.x+p.width),y+3);
        }
      }
      if(p.melt){
        const worn=p.melt>=2;
        if(!p.kind||shortcut)img.setTint(worn?0xadddf2:0xd4edfa);
        img.setAlpha(img.alpha*(worn?.53:.82));
        this.paintMeltedEdge(p.id,p.x,y+img.displayHeight,p.width,worn,now);
      }
      const badge=p.diveBonus?(p.id===this.run.chargedDivePad?'↑':'↶'):p.kind?glyph[p.kind]:'';
      if(badge){
        const mark=this.marks[usedMarks]??(this.marks[usedMarks]=this.add.text(0,0,'',{
          fontFamily:'system-ui, sans-serif',fontSize:'14px',fontStyle:'bold',color:'#081052'
        }).setOrigin(.5,0).setDepth(1));
        usedMarks++;
        mark.setPosition(p.x+p.width/2,y-2).setText(badge).setVisible(true);
      }
    });
    this.platforms.slice(visible.length).forEach(img=>img.setVisible(false));
    this.marks.slice(usedMarks).forEach(mark=>mark.setVisible(false));
    this.spikeTiles.slice(usedSpikes).forEach(spike=>spike.setVisible(false));
    const parcel=this.run.fallingGift.parcel;
    const gifts: Gift[] = [...this.run.giftItems,...this.run.giftFever.drops];
    if(parcel) gifts.push(parcel);
    const giftSupports=new Set(visible.filter(p=>blinkState(p,this.run.frames).solid).map(p=>p.id));
    const visibleGifts=gifts.filter(g=>(!g.perched||giftSupports.has(g.id))&&
      this.screenY(g.y)>-GIFT_BOX_SIZE&&this.screenY(g.y)<this.heightPx+GIFT_BOX_SIZE);
    visibleGifts.forEach((g, i) => {
      const key=g.value===10?'gift-box-ribbon-star':'gift-box-ribbon';
      const img = this.giftPool[i] || (this.giftPool[i] = this.add.image(0,0,key).setDepth(1));
      if(img.texture.key!==key)img.setTexture(key);
      const size=g.id<=GIFT_FEVER_ID_BASE?FEVER_BOX_SIZE:GIFT_BOX_SIZE;
      img.setPosition(g.x,this.screenY(g.y)).setDisplaySize(size,size).setVisible(true);
    });
    this.giftPool.slice(visibleGifts.length).forEach(img => img.setVisible(false));
    this.paintSummit();
    this.paintMeteor();
    this.paintOuterWalker();
    this.paintParcelCue();
    this.paintFever();
    this.paintRescue();
    this.paintScore();
    this.paintLife(!this.run.over,true);
  }

  private showNewSkills(before:number){
    const now=this.run.skillPeak,run=this.run;
    if(now<=before)return;
    let hue:number|undefined;
    for(const {icon,altitude,hue:color} of this.skills){
      if(before>=altitude||now<altitude)continue;
      hue=color;
      icon.classList.add('skill-unlocking');
      this.time.delayedCall(530,()=>{if(this.run===run)icon.classList.remove('skill-unlocking');});
    }
    if(hue===undefined)return;
    this.skillUnlock.start(this.time.now,hue);
    const volume=VOLUME[this.audioMode].unlock;
    if(volume)this.soundUnlock.play({volume});
  }

  private resetSkillUnlock(){
    this.soundUnlock.stop();
    this.skillUnlock.reset();
    for(const {icon} of this.skills)icon.classList.remove('skill-unlocking');
  }

  private paintScore() {
    const available=!this.run.over&&this.resultAt===undefined&&this.endingAt===undefined;
    let show=false;
    for(const {icon,altitude} of this.skills){
      const unlocked=available&&this.run.skillPeak>=altitude;
      if(icon.hidden===unlocked)icon.hidden=!unlocked;
      show ||= unlocked;
    }
    if(this.skillHud.hidden===show)this.skillHud.hidden=!show;
    this.label.setText(Math.floor(this.run.scoreHeight / 10) + ' m');
    this.stats.setText(this.run.isStageRetry ? 'Stage retry  ·  Gifts ' + this.run.gifts
      : this.run.isPractice ? 'Practice  ·  Gifts ' + this.run.gifts
      : 'Gifts ' + this.run.gifts + '  ·  Best ' + Math.floor(this.best.height / 10) + ' m');
  }

  private paintFever() {
    const fever=this.run.giftFever, glow=this.feverGlow.clear();
    const show=fever.phase==='active'&&!this.run.over&&this.endingAt===undefined;
    this.feverBanner.setVisible(show&&!this.run.rescueFlight&&this.time.now>=this.rescueNoticeUntil);
    if(!show)return;
    const frames=Math.max(0,GIFT_FEVER_FRAMES-(this.run.frames-(fever.startedAt??this.run.frames)));
    this.feverBanner.setText('★  GIFT FEVER  ·  '+Math.ceil(frames/60)+'s');
    if(this.reduceMotion)return;
    for(let side=0;side<2;side++)for(let i=0;i<5;i++){
      const y=32+(i*59+this.run.frames*3)%260;
      const x=side?this.widthPx-9-i*5:9+i*5;
      glow.fillStyle(0xffd685,.27-(i%2)*.09).fillCircle(x,y,1.3+i%3*.45);
    }
  }

  private paintParcelCue() {
    const g=this.parcelMarker.clear();
    const drop=this.run.fallingGift;
    if(drop.warning){
      const progress=Math.max(0,Math.min(1,1-(drop.warning.at-this.run.frames)/39));
      const x=drop.warning.x,y=145;
      g.lineStyle(1.5,0xffd57c,.65+progress*.25).strokeCircle(x,y,9-progress*3);
      g.fillStyle(0xffedaf,.9).fillTriangle(x-4,y-1,x+4,y-1,x,y+5);
    }else if(drop.parcel&&!this.reduceMotion){
      const {x,y}=drop.parcel, sy=this.screenY(y);
      if(sy>4&&sy<this.heightPx){
        g.fillStyle(0xffdc8e,.54).fillCircle(x-4,sy-15,1.5);
        g.fillStyle(0xffe9a6,.32).fillCircle(x+4,sy-23,1.2);
        g.fillStyle(0xffecc0,.15).fillCircle(x-1,sy-31,1.1);
      }
    }
  }

  private flashAirJump(x:number,y:number, leap:boolean, skill:'air'|'hold'|'wall'='air') {
    const tones=skill==='hold'?[0xffd581,0xffefb5]:skill==='wall'?[0x8ee8ff,0xcbfff3]:[0xadddff,0xe4ccff];
    const sy=this.screenY(y);
    const count=this.reduceMotion?2:leap?6:5;
    for(let i=0;i<count;i++){
      const angle=Math.PI*2*i/count;
      const spark=this.add.image(x+Math.cos(angle)*11,sy-(leap?4:22)+Math.sin(angle)*8,'gift-spark')
        .setTint(tones[i%2]).setDepth(4).setDisplaySize(leap?13:15,leap?13:15);
      spark.name='air-skill-spark';
      this.tweens.add({targets:spark,x:spark.x+(this.reduceMotion?0:Math.cos(angle)*16),
        y:spark.y+(this.reduceMotion?0:leap?20+Math.sin(angle)*12:Math.sin(angle)*17),
        alpha:0,duration:leap?290:460,onComplete:()=>spark.destroy()});
    }
  }

  private flashWall(event:{x:number;y:number;side:'left'|'right';recovery?:true}, leap:boolean) {
    const direction=event.side==='left'?1:-1;
    const x=Math.max(9,Math.min(this.widthPx-9,event.x+direction*4));
    const y=this.screenY(event.y)-21;
    if(y<0||y>this.heightPx) return;
    const count=this.reduceMotion?1:leap?4:2;
    for(let i=0;i<count;i++){
      const spark=this.add.image(x+direction*i*3,y+i*4,'gift-spark').setDepth(4)
        .setTint(event.recovery?(leap?0xffd175:0xffe7ae):(leap?0x9bedff:0xcceeff)).setDisplaySize(leap?19-i*2:12,leap?19-i*2:12);
      spark.name=event.recovery?'wall-recovery-spark':'wall-skill-spark';
      this.tweens.add({targets:spark,x:spark.x+(this.reduceMotion?0:direction*(9+i*4)),
        y:spark.y+(this.reduceMotion?0:leap?12:-7),alpha:0,duration:leap?255:160,
        onComplete:()=>spark.destroy()});
    }
  }

  private paintNewMeltBreaks(visible:readonly {id:number;x:number;y:number;width:number;melt?:number}[]){
    if(!this.priorMelting.size&&!visible.some(p=>(p.melt??0)>=2))return;
    const live=new Set([...this.run.platforms,...this.run.specials].map(p=>p.id));
    let played=0;
    for(const [id,p] of this.priorMelting){
      const y=this.screenY(p.y);
      if(played>=3||live.has(id)||y<0||y>=this.heightPx)continue;
      played++;
      const count=this.reduceMotion?1:5;
      for(let i=0;i<count;i++){
        const x=p.x+p.width*(i+1)/(count+1),r=1.3+(i%3)*.65;
        const drop=this.add.circle(x,y+15,r,i%2?0xcceefe:0x89d9f0,.68).setDepth(1.2);
        drop.name='melt-drop';
        this.tweens.add({targets:drop,x:x+(this.reduceMotion?0:(i-2)*2),
          y:drop.y+(this.reduceMotion?0:14+i*3),alpha:0,duration:210+i*18,
          onComplete:()=>drop.destroy()});
      }
    }
    this.priorMelting.clear();
    for(const p of visible)if((p.melt??0)>=2)this.priorMelting.set(p.id,{x:p.x,y:p.y,width:p.width});
  }

  private paintMeltedEdge(id:number,x:number,bottom:number,width:number,worn:boolean,now:number){
    const g=this.gimmickGraphic,count=worn?3:2;
    for(let i=0;i<count;i++){
      const lane=(i+1)/(count+1);
      const seed=Math.abs(id*31+i*68)%17;
      const sx=x+width*(lane+(seed-8)*.004);
      const wave=this.reduceMotion?0:Math.sin(now*.003+i*1.7+seed)*1.6;
      const length=(worn?13:6)+seed*(worn?.6:.29)+wave;
      const dropWidth=(worn?3:2)+seed*.085;
      g.fillStyle(worn?0x70b9df:0x96cee7,worn?.32:.37)
        .fillRoundedRect(sx-dropWidth/2,bottom-3,dropWidth,length,dropWidth/2);
      g.fillStyle(0xd7f4ff,worn?.27:.41)
        .fillRoundedRect(sx-dropWidth*.26,bottom-4,Math.max(1,dropWidth*.31),length*.64,1);
      if(worn)g.fillStyle(0xa1dbf2,.32).fillCircle(sx,bottom+length+1,dropWidth*.36);
    }
  }

  private paintOuterWalker() {
    const state=this.run.outerWalker.state,glow=this.outerWalkerGlow.clear();
    const body=this.outerWalkerBody;
    body.setVisible(false);
    if(!state||this.run.over||this.endingAt!==undefined) return;
    const {x,direction,phase,phaseFrame}=state,y=this.screenY(state.y);
    if(phase==='arrival'){
      // Fixed screen-edge warning. The collider/body remain above the view
      // until the telegraph gives an actual drop into the visible playfield.
      const cueY=x>this.widthPx-106?143:66;
      const radius=this.reduceMotion?13:11+Math.min(7,phaseFrame/3);
      glow.lineStyle(1.5,0xd398ff,.86).strokeEllipse(x,cueY,radius*2,11);
      glow.lineBetween(x-5,cueY+5,x,cueY+10).lineBetween(x,cueY+10,x+5,cueY+5);
      glow.fillStyle(0x88f5ed,.82).fillCircle(x,cueY-3,2.5);
      return;
    }
    if(y< -16||y>=this.heightPx+12) return;
    const walkingFrame=[0,1,2,1][Math.floor(phaseFrame/7)%4];
    const falling=phase==='falling'||phase==='drop';
    body.setPosition(x,y).setFlipX(direction<0).setFrame(falling?3:walkingFrame).setVisible(true)
      .setAngle(this.reduceMotion||!falling?0:direction*Math.min(13,phaseFrame*.45));
    // Tiny violet rim light differentiates the solid body from the dark sky.
    glow.fillStyle(0xab76e5,.13).fillEllipse(x,y-21,49,45);
    if(!falling)glow.lineStyle(1,0xb86bec,.55).strokeEllipse(x,y,34,6);
  }

  private flashSpike(x:number,y:number,tint=0xffa49d) {
    const impact=this.add.image(x,this.screenY(y)-10,'gift-spark').setDepth(5).setTint(tint);
    impact.name='spike-impact';
    impact.setDisplaySize(this.reduceMotion?17:32,this.reduceMotion?17:32);
    this.tweens.add({targets:impact,alpha:0,duration:220,onComplete:()=>impact.destroy()});
  }

  private paintMeteor() {
    const g=this.meteorGraphic;
    g.clear();
    const event=this.run.meteor, hit=this.run.meteorImpact;
    if(event){
      const target=this.run.specials.find(p=>p.id===event.platformId);
      if(target){
        const x=target.x+target.width/2, y=this.screenY(target.y);
        const remaining=event.impact-this.run.frames;
        g.lineStyle(2,0xffa15c,this.reduceMotion?.72:.59+(Math.sin(this.run.frames*.25)+1)*.16);
        g.strokeRect(target.x-3,y-3,target.width+6,25);
        g.fillStyle(0xffc477,.88);
        g.fillTriangle(x-5,y-27,x+5,y-27,x,y-18);
        if(remaining<=29&&remaining>=0&&!this.reduceMotion){
          const t=1-remaining/29, sx=event.fromLeft?-46:this.widthPx+46;
          const mx=sx+(x-sx)*t, my=-34+(y+34)*t;
          g.lineStyle(9,0xf26a42,.24);
          g.lineBetween(mx,my,mx-(x-sx)*.14,my-(y+34)*.14);
          g.lineStyle(3,0xffb965,.93);
          g.lineBetween(mx,my,mx-(x-sx)*.11,my-(y+34)*.11);
          g.fillStyle(0xffebbe,.96);g.fillCircle(mx,my,5);
        }
      }
    }
    if(hit){
      const t=(this.run.frames-hit.frame)/29;
      const y=this.screenY(hit.y);
      if(this.reduceMotion){
        g.fillStyle(0xffb866,(1-t)*.43);g.fillCircle(hit.x,y,8);
      } else {
        g.lineStyle(2,0xffbd70,(1-t)*.7);g.strokeCircle(hit.x,y,4+t*26);
        g.fillStyle(0xffb36a,1-t);
        for(let i=0;i<8;i++){
          const angle=i/8*Math.PI*2,r=5+t*(23+i%3*7);
          g.fillCircle(hit.x+Math.cos(angle)*r,y+Math.sin(angle)*r,1.4);
        }
      }
    }
  }

  private paintWormhole(x:number,y:number,width:number,now:number){
    const g=this.gimmickGraphic;
    const breath=this.reduceMotion?0:Math.sin(now/210);
    const scale=Math.min(70,width*.7);
    for(let i=0;i<4;i++){
      g.lineStyle(i===1?2:1,i%2===0?0xa3aaff:0xd9fbff,.68-i*.12);
      g.strokeEllipse(x,y-11-i*3,scale+i*6+breath*4,13+i*4);
    }
    g.fillStyle(0xf4f0ff,.76).fillCircle(x,y-17,2.9);
  }

  private paintBanner() {
    if (this.run.rescueFlight || this.time.now < this.rescueNoticeUntil) {
      this.stageStamp.hide();
      return;
    }
    const stellar=this.run.stellarActive?challengeSceneryAt(this.sceneryHeight/10):undefined;
    const zone=stageAt(this.sceneryHeight/10);
    const id=stellar?.id??zone.id;
    const now=this.time.now;
    if(id!==this.stageId) {
      this.stageId=id;
      if(stellar)this.stageStamp.showStellar(stellar,now);
      else this.stageStamp.show(zone,now);
    }
    this.stageStamp.paint(now);
  }

  private paintSummit() {
    const g=this.summitGlow.clear(),p=this.run.summitPlatform;
    const y=p?this.screenY(p.y):Infinity;
    if(!p||y<-30||y>=this.heightPx){this.summitMark.setVisible(false);return;}
    const fl=this.reduceMotion?0:.08*Math.sin(this.time.now/170);
    g.fillStyle(0xba78f2,.21+fl).fillRoundedRect(p.x-1,y-6,p.width+2,26,8);
    g.fillStyle(0x362349,.98).fillRoundedRect(p.x,y,p.width,14,4);
    g.fillStyle(0xffe0a5,1).fillRoundedRect(p.x,y,p.width,4,2);
    g.lineStyle(1,0xdfb5ff,.8).strokeRoundedRect(p.x,y,p.width,14,4);
    this.summitMark.setY(y-9).setText('◈  WHITE HOLE').setVisible(true);
  }

  private startHomeStar(time: number) {
    if(this.endingAt!==undefined||!this.run.homeStarLanded)return;
    this.endingAt=time;
    this.endingRevealed=false;
    this.resetSkillUnlock();
    this.followingSky=this.run.nextSky();
    this.followingSeed=this.followingSky.mapSeed;
    this.lifeAward.reset();
    this.boostPresentation.reset();
    this.skillJumpPresentation.reset();
    this.wallJumpCue.hide();
    this.lastKickJet.reset();
    this.airInputCue.hide();
    this.santa.setOrigin(.5,.92).setAngle(0);
    this.gimmickGraphic.clear();
    this.priorMelting.clear();
    this.parcelMarker.clear();
    this.outerWalkerBody.setVisible(false);
    this.outerWalkerGlow.clear();
    this.feverGlow.clear();
    this.feverBanner.setVisible(false);
    this.spikeTiles.forEach(spike=>spike.setVisible(false));
    this.pendingJump=false;
    this.soundBgm.stop();
    this.soundJump.stop();
    this.soundRescue.stop();
    if(VOLUME[this.audioMode].gift) this.soundGift.play({volume:VOLUME[this.audioMode].gift});
    // Commit the record before the animation or a potential tab close.
    this.best=saveScoredBest(this.run.isPractice||this.run.isStageRetry,()=>window.localStorage,
      {height:Math.floor(this.run.scoreHeight),gifts:this.run.gifts},this.best).best;
    this.audioButton.hidden=true;
    this.speedButton.hidden=true;
    this.skillHud.hidden=true;
    this.pauseMenu.setAvailable(false);
    this.portrait.setVisible(false);
    this.paintLife(true,false);
    this.stageStamp.hide();
    this.rescueHint.setVisible(false);
    this.rescueTarget.clear();
    this.meteorGraphic.clear();
    this.label.setVisible(false);
    this.stats.setVisible(false);
    [this.platforms,this.marks,this.giftPool,this.giftTrail].forEach(pool=>pool.forEach(x=>x.setVisible(false)));
    this.summitMark.setVisible(false);
    this.summitGlow.clear();
    this.andromedaLaunch.start(this.run.player.x,this.screenY(this.run.player.y)-this.santa.displayHeight*.42);
    this.santa.anims.stop();
    this.paintHomeStar(time);
  }

  private paintHomeStar(time: number) {
    if(this.endingDone || this.endingAt===undefined) return;
    const elapsed=Math.max(0,time-this.endingAt);
    const launch=this.reduceMotion?0:ANDROMEDA_LAUNCH_MS;
    if(elapsed<launch){
      const f=this.andromedaLaunch.frame(elapsed);
      const flyHeight=this.run.summitHeight+f.travel;
      this.scenery.paint(flyHeight,flyHeight,time,true);
      this.santa.setVisible(true).setOrigin(.5,.5).setPosition(f.x,f.y)
        .setScale(.6*f.scale).setAngle(f.rotation).setAlpha(f.alpha);
      return;
    }
    const arrivalElapsed=elapsed-launch;
    if(!this.endingRevealed){
      this.endingRevealed=true;
      this.andromedaLaunch.clear();
      this.santa.setVisible(false).setOrigin(.5,.92).setScale(.6).setAngle(0).setAlpha(1);
      document.getElementById('star-ending')!.hidden=false;
      this.endingSkip.focus();
    }
    const descentAt=this.reduceMotion?1800:2300;
    if(arrivalElapsed<descentAt){this.scenery.paint(this.run.summitHeight,this.run.summitHeight,time,true);return;}
    if(this.reduceMotion||arrivalElapsed>=7000){this.finishHomeStar();return;}
    const progress=(arrivalElapsed-descentAt)/(7000-descentAt);
    const overlay=document.getElementById('star-ending')!;
    overlay.classList.add('returning');
    document.getElementById('star-title')!.textContent='Back to the snow';
    const height=descentHeight(progress,this.run.summitHeight);
    this.scenery.paint(height,height,time,true);
    // The platforms coming into view below the falling Santa already belong
    // to the new seed. The ground stays in the same place at the handoff.
    const incoming=this.followingSky?.platforms.filter(p=>{
      const y=screenY(p.y,height,this.heightPx);
      return height<this.heightPx*.65&&y>=-20&&y<this.heightPx;
    })??[];
    incoming.forEach((p,i)=>{
      const tile=this.platforms[i]??(this.platforms[i]=this.add.image(0,0,'panel').setOrigin(0,0));
      tile.setPosition(p.x,screenY(p.y,height,this.heightPx)).setDisplaySize(p.width,20)
        .clearTint().setAlpha(1).setVisible(true);
    });
    this.platforms.slice(incoming.length).forEach(p=>p.setVisible(false));
    this.santa.setVisible(true).setPosition(this.widthPx/2+Math.sin(progress*14)*12*(1-progress),
      this.heightPx*(.43+.37*progress));
  }

  private finishHomeStar() {
    if(this.endingDone || this.endingAt===undefined||!this.followingSky||this.followingSeed===undefined)return;
    this.endingDone=true;
    this.resetRun(this.followingSeed,this.followingSky);
  }

  private showResult() {
    this.soundBgm.stop();
    this.soundJump.stop();
    this.soundRescue.stop();
    this.resetSkillUnlock();
    this.boostPresentation.reset();
    this.skillJumpPresentation.reset();
    this.lifeAward.reset();
    this.resultAt = this.time.now;
    this.outerWalkerBody.setVisible(false);
    this.outerWalkerGlow.clear();
    this.feverGlow.clear();
    this.feverBanner.setVisible(false);
    this.pendingJump = false;
    this.stageStamp.hide();
    const panel = document.getElementById('run-result')!;
    const report = document.getElementById('run-height')!;
    const previousBest=readBest(()=>window.localStorage);
    const score = {height: Math.floor(this.run.scoreHeight), gifts: this.run.gifts};
    const saved = saveScoredBest(this.run.isPractice||this.run.isStageRetry,() => window.localStorage,score,this.best);
    document.getElementById('run-title')!.textContent = 'Run over';
    this.best = saved.best;
    this.wallJumpCue.hide();
    this.lastKickJet.reset();
    this.airInputCue.hide();
    this.paintScore();
    this.audioButton.inert = true;
    this.speedButton.inert=true;
    this.pauseMenu.setAvailable(false);
    const meters=Math.floor(score.height/10);
    const localMeters=Math.floor(this.run.highest/10);
    const format=(n:number)=>n.toLocaleString('en-US');
    document.getElementById('run-meters')!.textContent=format(meters);
    report.toggleAttribute('data-long',meters>=100000);
    const zone=challengeSceneryAt(localMeters)?.name??stageAt(localMeters).title;
    document.getElementById('run-stage')!.textContent=(this.run.skyLap>1?'Lap '+this.run.skyLap+' · ':'')+zone;
    document.getElementById('run-gifts')!.textContent='Gifts collected · '+format(score.gifts);
    const newBest=saved.improved&&saved.persisted&&!this.run.isPractice&&!this.run.isStageRetry;
    panel.toggleAttribute('data-new-best',newBest);
    document.getElementById('run-best-badge')!.hidden=!newBest;
    const difference=meters-Math.floor(previousBest.height/10);
    const gain=newBest&&previousBest.height>0&&difference>0?' · +'+format(difference)+' m':'';
    document.getElementById('run-record')!.textContent = this.run.isStageRetry ? 'Stage retry · Score not saved' : this.run.isPractice ? 'Practice · Score not saved' :
      'Best: '+format(Math.floor(this.best.height / 10))+' m · Gifts '+format(this.best.gifts)
      +gain+(saved.improved&&!saved.persisted?' (not saved)':'');
    if(newBest&&VOLUME[this.audioMode].unlock)this.soundUnlock.play({volume:VOLUME[this.audioMode].unlock});
    const stage=this.run.isPractice?undefined:reachedRetryStage(this.run.highest);
    const stageButton=document.getElementById('retry-stage')!;
    const sameButton=document.getElementById('retry-run')!;
    stageButton.hidden=!stage;
    if(stage)stageButton.textContent='Retry '+stage.title+' · '+stage.at.toLocaleString('en-US')+' m';
    sameButton.classList.toggle('primary',!stage);
    sameButton.setAttribute('href',practiceRunHref(this.run.isPractice,this.seed,this.practiceStart?.id));
    document.getElementById('new-run')!.setAttribute('href',practiceRunHref(this.run.isPractice,undefined,this.practiceStart?.id));
    paintLeaderboard(document.getElementById('result-ranking')!,!this.run.isPractice&&!this.run.isStageRetry);
    panel.hidden = false;
    this.rescueHint.setVisible(false);
    this.paintLife(false,true);
    this.santa.anims.stop();
    this.santa.setVisible(false);
    for (const star of this.giftTrail) star.setVisible(false);
    this.resultSanta.setVisible(true).setTexture('scg', 2).setAngle(0);
    this.paintResult(this.resultAt);
    (stage?stageButton:sameButton).focus({preventScroll:true});
  }

  private beginRetry(sameMap: boolean, stageAt?:number) {
    if (this.resultAt === undefined || this.retryAt !== undefined) return;
    this.retryAt = this.time.now;
    this.retryStageAt=stageAt;
    this.retrySeed = sameMap ? this.seed : (this.seed + 1 + Math.floor(Math.random() * 0xffffffff)) >>> 0;
    this.unlockAudio();
    const panel = document.getElementById('run-result')!;
    panel.classList.add('retrying');
    (panel.firstElementChild as HTMLElement).inert = true;
    if (document.activeElement instanceof HTMLElement && panel.contains(document.activeElement)) document.activeElement.blur();
    if (this.endingDone || this.reduceMotion) this.resetRun(this.retrySeed,undefined,this.retryStageAt);
    else this.paintResult(this.retryAt);
  }

  private paintResult(now: number) {
    if (this.endingDone) return;
    const elapsed = Math.max(0, now - this.resultAt!);
    // Use most of the viewport behind the translucent card; keep the face in
    // the upper portion even on a short mobile viewport.
    const scale = Math.min(this.widthPx * 1.6, this.heightPx * .94) / 800;
    const y = this.heightPx * .52;
    if (this.retryAt === undefined) {
      const beat = this.reduceMotion ? 4 : Math.min(4, Math.floor(elapsed / 150));
      this.portrait.setFrame([3, 5, 8, 4, 5][beat]).setAngle(beat < 4 ? [0, -9, 13, -6][beat] : 0);
      if (beat < 2) {
        this.resultSanta.setTexture('scg', 2 + beat).setAngle(0);
      } else {
        const sway = this.reduceMotion ? 0 : Math.sin((elapsed - 300) / 105) * 7
          * Math.max(0, 1 - (elapsed - 300) / 1300);
        this.resultSanta.setTexture('santa-dizzy').setAngle(sway);
      }
      this.resultSanta.setScale(scale * 800 / this.resultSanta.height)
        .setPosition(this.widthPx / 2, y - Math.max(0, 1 - elapsed / 190) * (this.reduceMotion ? 0 : 17));
      return;
    }
    const retry = now - this.retryAt;
    if (retry < 180) {
      this.portrait.setFrame(1).setAngle(0);
      this.resultSanta.setTexture('scg', 6).setAngle(0).setScale(scale).setY(y + 21 * (retry / 180));
    } else if (retry < 760) {
      if (Number(this.resultSanta.frame.name) === 6) {
        const volume = VOLUME[this.audioMode].jump;
        if (volume) this.soundJump.play({volume});
      }
      const t = (retry - 180) / 580;
      this.portrait.setFrame(0);
      this.resultSanta.setFrame(this.retrySeed === this.seed ? 0 : 1).setScale(scale * (1 - .42 * t))
        .setPosition(this.widthPx / 2 + 24 * t, y + 21 - (y + this.resultSanta.displayHeight/2 + 48) * (1 - (1 - t) ** 3));
    } else this.resetRun(this.retrySeed!,undefined,this.retryStageAt);
  }

  private resetRun(seed:number,continuing?:Run,stageAt?:number) {
    for(const effect of this.children.list.slice()){
      if(effect.name==='gift-box-bonus'){this.tweens.killTweensOf(effect);effect.destroy();}
    }
    this.soundRescue.stop();
    this.resetSkillUnlock();
    this.wallJumpCue.hide();
    this.lastKickJet.reset();
    this.airInputCue.hide();
    const panel = document.getElementById('run-result')!;
    panel.hidden = true;
    panel.removeAttribute('data-new-best');
    panel.classList.remove('retrying');
    (panel.firstElementChild as HTMLElement).inert = false;
    this.resultSanta.setVisible(false);
    this.portrait.setVisible(true).setFrame(0).setAngle(0);
    this.rescueNoticeUntil = 0;
    this.audioButton.hidden = false;
    this.audioButton.inert = false;
    this.speedButton.inert=false;
    this.speedButton.hidden=false;
    this.pauseMenu.setAvailable(true);
    this.resultAt = this.retryAt = this.retrySeed = this.endingAt = undefined;
    this.retryStageAt=undefined;
    this.endingDone = false;
    this.endingRevealed=false;
    this.andromedaLaunch.clear();
    this.santa.setScale(.6).setAngle(0).setAlpha(1);
    const ending = document.getElementById('star-ending')!;
    ending.hidden=true;
    ending.classList.remove('returning');
    if(document.activeElement===this.endingSkip)this.endingSkip.blur();
    this.followingSky=undefined;
    this.followingSeed=undefined;
    document.getElementById('star-title')!.textContent = 'White Hole';
    this.seed = seed;
    const url = new URL(location.href);
    url.searchParams.set('seed', String(seed));
    if(continuing) {this.practiceStart=undefined;url.searchParams.delete('stage');}
    history.replaceState(history.state, '', url);
    const speed=this.run.santaSpeed;
    if(stageAt!==undefined&&!this.run.isPractice){
      const candidate=new Run(seed,this.heightPx,false,true,true);
      continuing=candidate.startStageRetryAt(stageAt,this.run.lapOffset)?candidate:undefined;
    }
    this.run = continuing??this.makeRun(seed,this.run.isPractice);
    this.run.santaSpeed=speed;
    this.paintSantaSpeed();
    this.wasSpikeStunned=false;
    this.priorMelting.clear();
    for(const drop of this.children.list.filter(o=>o.name==='melt-drop')){
      this.tweens.killTweensOf(drop);
      drop.destroy();
    }
    this.lifeAward.reset();
    this.boostPresentation.reset();
    this.skillJumpPresentation.reset();
    this.sceneryHeight = this.sceneryCamera = this.accumulator = 0;
    this.stageId = '';
    this.started = this.pendingJump = false;
    this.waitForRelease = this.space.isDown || this.input.activePointer.isDown;
    this.label.setVisible(true);
    this.stats.setVisible(true);
    this.santa.setVisible(true);
    this.paint();
    this.applyAudioMode();
  }
}
