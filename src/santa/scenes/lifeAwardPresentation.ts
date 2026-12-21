const CHIME = 'gift-chime';
const SECOND_NOTE_MS = 112;

/** A short reward flourish confined to the life HUD; no simulation or score changes. */
export class LifeAwardPresentation {
  private readonly scene: Phaser.Scene;
  private readonly reducedMotion: boolean;
  private readonly lower: Phaser.Sound.BaseSound;
  private readonly upper: Phaser.Sound.BaseSound;
  private readonly particles = new Set<Phaser.GameObjects.Image | Phaser.GameObjects.Graphics>();
  private note?: Phaser.Time.TimerEvent;
  private disposed = false;

  constructor(scene: Phaser.Scene, reducedMotion: boolean) {
    this.scene = scene;
    this.reducedMotion = reducedMotion;
    this.lower = scene.sound.add(CHIME);
    this.upper = scene.sound.add(CHIME);
  }

  /** Volume is the current gift volume; zero suppresses both notes but not the reward. */
  public play(x: number, y: number, volume: number) {
    if (this.disposed) return;
    this.reset();
    const level = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 0;
    if (level > 0) {
      this.lower.play({volume: level * .48, rate: .86});
      this.note = this.scene.time.delayedCall(SECOND_NOTE_MS, () => {
        this.note = undefined;
        this.upper.play({volume: level * .64, rate: 1.28});
      });
    }
    const count = this.reducedMotion ? 2 : 7;
    const bounded = (v: number, extent: number) => Math.max(7, Math.min(extent - 7, v));
    const {width,height} = this.scene.sys.canvas;
    for (let i = 0; i < count; i++) {
      const angle = Math.PI * 2 * i / count;
      const radius = 15 + (i % 3) * 8;
      const startX = bounded(x + (this.reducedMotion ? (i * 2 - 1) * 10 : Math.cos(angle) * 5), width);
      const startY = bounded(y + (this.reducedMotion ? (i ? -6 : 6) : Math.sin(angle) * 5), height);
      const size = i % 3 === 0 ? 15 : 10;
      const particle = this.scene.add.image(startX,startY,'gift-spark')
        .setDisplaySize(size,size).setTint(i % 3 ? 0xffd981 : 0xfff3b5).setDepth(10);
      particle.name = 'life-award-star';
      this.particles.add(particle);
      this.scene.tweens.add({
        targets:particle,
        x: this.reducedMotion ? startX : bounded(x + Math.cos(angle) * radius,width),
        y: this.reducedMotion ? startY : bounded(y + Math.sin(angle) * radius - 5,height),
        alpha:0, duration:this.reducedMotion ? 250 : 420 + i % 3 * 45, ease:'Sine.easeOut',
        onComplete:()=>{
          this.particles.delete(particle);
          particle.destroy();
        },
      });
    }
  }

  /** The spent icon briefly separates from the gauge, glows, then disappears. */
  public spend(x: number, y: number) {
    if (this.disposed) return;
    this.reset();
    const {width,height} = this.scene.sys.canvas;
    const cx = Math.max(19, Math.min(width - 19, x));
    const cy = Math.max(19, Math.min(height - 19, y));
    const ring = this.scene.add.graphics({x:cx,y:cy}).setDepth(10);
    ring.lineStyle(2,0xffd78f,.9).strokeCircle(0,0,10);
    const hat = this.scene.add.image(cx,cy,'hat',0)
      .setDisplaySize(17,17).setTint(0xffdf9e).setDepth(10);
    for (const particle of [ring,hat]) {
      particle.name = 'life-spent';
      this.particles.add(particle);
      this.scene.tweens.add({
        targets:particle,
        alpha:0,
        ...(this.reducedMotion ? {} : particle===ring
          ? {scaleX:1.75,scaleY:1.75}
          : {y:cy-9,angle:-12}),
        duration:particle===ring ? 225 : 165,
        ease:'Sine.easeOut',
        onComplete:()=>{
          this.particles.delete(particle);
          particle.destroy();
        },
      });
    }
  }

  /** Cancel a pending note immediately on sound-mode changes or Pause. */
  public silence() {
    this.note?.remove(false);
    this.note = undefined;
    this.lower.stop();
    this.upper.stop();
  }

  public reset() {
    if (this.disposed) return;
    this.silence();
    for (const particle of this.particles) {
      this.scene.tweens.killTweensOf(particle);
      particle.destroy();
    }
    this.particles.clear();
  }

  public destroy() {
    if (this.disposed) return;
    this.reset();
    this.disposed = true;
    this.lower.destroy();
    this.upper.destroy();
  }
}
