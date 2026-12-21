import {Run, STEP_MS} from '../endless/ascent';
import {readBest, saveBest, Score} from '../endless/records';

export class EndlessScene extends Phaser.Scene {
  public run: Run;
  private santa: Phaser.GameObjects.Sprite;
  private space: Phaser.Input.Keyboard.Key;
  private platforms: Phaser.GameObjects.Image[] = [];
  private giftPool: Phaser.GameObjects.Image[] = [];
  private marks: Phaser.GameObjects.Text[] = [];
  private best: Score;
  private label: Phaser.GameObjects.Text;
  private soundJump: Phaser.Sound.BaseSound;
  private soundBgm: Phaser.Sound.BaseSound;
  private accumulator = 0;
  private started = false;
  private seed: number;
  private widthPx: number;
  private heightPx: number;

  constructor() { super({key: 'EndlessScene'}); }

  create() {
    this.widthPx = this.sys.canvas.width;
    this.heightPx = this.sys.canvas.height;
    const query = new URLSearchParams(location.search);
    const raw = query.get('seed');
    this.seed = raw !== null && /^\d{1,10}$/.test(raw) && Number(raw) <= 0xffffffff
      ? Number(raw) : (Math.random() * 0x100000000) >>> 0;
    this.run = new Run(this.seed, this.heightPx);
    this.best = readBest(() => window.localStorage);
    this.add.image(0, 0, 'bg').setOrigin(0, 0).setDisplaySize(this.widthPx, this.heightPx);
    this.santa = this.add.sprite(200, 0, 'santa', 5).setScale(.6).setOrigin(.5, .92).setDepth(2);

    for (const [key, start, end] of [['endless-left', 0, 3], ['endless-right', 5, 8]] as const) {
      if (!this.anims.get(key)) {
        this.anims.create({key, frames: this.anims.generateFrameNumbers('santa', {start, end}), frameRate: 10, repeat: -1});
      }
    }
    this.space = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.soundJump = this.sound.add('jump');
    this.soundBgm = this.sound.add('bgm', {loop: true, volume: .35});
    const startBgm = () => { if (!this.soundBgm.isPlaying) this.soundBgm.play(); };
    this.input.on('pointerdown', startBgm);
    this.input.keyboard.on('keydown-SPACE', startBgm);
    this.events.once('shutdown', () => {
      this.input.off('pointerdown', startBgm);
      this.input.keyboard.off('keydown-SPACE', startBgm);
      this.soundBgm.destroy();
      this.soundJump.destroy();
    });
    this.label = this.add.text(16, 13, '', {
      fontFamily: 'system-ui, sans-serif', fontSize: '16px', color: '#fefefe',
      padding: {x: 9, y: 5}, backgroundColor: '#081052'
    }).setDepth(3);
    this.paint();
  }

  private screenY(height: number) {
    return this.heightPx * .8 + this.run.heightCamera - height;
  }

  update(_time: number, delta: number) {
    if (this.run.over) return;
    if (!this.started) {
      if (!(this.space.isDown || this.input.activePointer.isDown)) return;
      this.started = true;
    }
    this.accumulator += Math.min(delta, STEP_MS * 5);
    while (this.accumulator >= STEP_MS) {
      this.accumulator -= STEP_MS;
      const current = this.run.player;
      this.run.tick(this.space.isDown || this.input.activePointer.isDown);
      if (current.landed && this.run.player.ticks === 1 && this.run.player.vy > 0) this.soundJump.play();
      if (this.run.over) {
        this.showResult();
        break;
      }
    }
    this.paint();
  }

  private paint() {
    const {player} = this.run;
    this.santa.setPosition(player.x, this.screenY(player.y));
    this.santa.anims.play(player.direction > 0 ? 'endless-right' : 'endless-left', true);
    const visible = this.run.platforms.concat(this.run.specials).filter(p => this.screenY(p.y) > -30 && this.screenY(p.y) < this.heightPx + 25);
    visible.forEach((p, i) => {
      const img = this.platforms[i] || (this.platforms[i] = this.add.image(0, 0, 'panel').setOrigin(0, 0));
      img.setPosition(p.x, this.screenY(p.y)).setDisplaySize(p.width, 20).setVisible(true).clearTint().setAlpha(1);
      if (p.kind === 'ice') img.setTint(0xc1edff);
      if (p.breakAt !== undefined && Math.floor((p.breakAt - this.run.frames) / 5) % 2 === 0) img.setAlpha(.55);
      const mark = this.marks[i] || (this.marks[i] = this.add.text(0, 0, '', {
        fontFamily: 'system-ui, sans-serif', fontSize: '14px', fontStyle: 'bold', color: '#081052'
      }).setOrigin(.5, 0).setDepth(1));
      const glyph = {moving:'↔', crumble:'⌁', ice:'◇', boost:'↑'};
      mark.setPosition(p.x + p.width / 2, this.screenY(p.y) - 2)
        .setText(p.kind ? glyph[p.kind] : '').setVisible(Boolean(p.kind));
    });
    this.platforms.slice(visible.length).forEach(img => img.setVisible(false));
    this.marks.slice(visible.length).forEach(mark => mark.setVisible(false));
    const gifts = this.run.giftItems.filter(g => this.screenY(g.y) > -24 && this.screenY(g.y) < this.heightPx + 24);
    gifts.forEach((g, i) => {
      const img = this.giftPool[i] || (this.giftPool[i] = this.add.image(0, 0, 'hukuro').setDisplaySize(25, 25).setDepth(1));
      img.setPosition(g.x, this.screenY(g.y)).setVisible(true);
    });
    this.giftPool.slice(gifts.length).forEach(img => img.setVisible(false));
    this.label.setText(Math.floor(this.run.highest / 10) + ' m  ·  Gifts ' + this.run.gifts
      + '  ·  Best ' + Math.floor(this.best.height / 10) + ' m');
  }

  private showResult() {
    this.soundBgm.stop();
    const panel = document.getElementById('run-result')!;
    const report = document.getElementById('run-height')!;
    const score = {height: Math.floor(this.run.highest), gifts: this.run.gifts};
    const saved = saveBest(() => window.localStorage, score);
    this.best = saved.best;
    report.textContent = Math.floor(score.height / 10) + ' m · Gifts ' + score.gifts;
    document.getElementById('run-record')!.textContent =
      (saved.improved && saved.persisted ? 'New best: ' : 'Best: ')
      + Math.floor(this.best.height / 10) + ' m · Gifts ' + this.best.gifts
      + (saved.improved && !saved.persisted ? ' (not saved)' : '');
    document.getElementById('retry-run')!.setAttribute('href', '?mode=endless&seed=' + this.seed);
    panel.hidden = false;
    document.getElementById('retry-run')!.focus();
  }
}
