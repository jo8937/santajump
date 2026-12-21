import {clamp01,easeScenery} from '../endless/skyBands.ts';

const MAX_BOOST_MS = 1450;
const FOLLOW_NORMAL_MS = 145;
const FOLLOW_BOOST_MS = 28;

export function boostStrength(elapsed: number, upwardVelocity: number, reducedMotion: boolean) {
  if (reducedMotion || elapsed < 0 || elapsed >= MAX_BOOST_MS || upwardVelocity <= 0) return 0;
  // Fade with velocity into the crest, with a second cap for unusual stalls.
  return clamp01(upwardVelocity / 700) * clamp01((MAX_BOOST_MS - elapsed) / 220);
}

/** Scenic camera and margin-only VFX. The run remains the only source of position. */
export class BoostPresentation {
  private readonly streaks?: Phaser.GameObjects.Graphics;
  private startedAt = -Infinity;
  private readonly width: number;
  private readonly height: number;
  private readonly reduceMotion: boolean;

  constructor(scene: Phaser.Scene, width: number, height: number, reduceMotion: boolean) {
    this.width = width;
    this.height = height;
    this.reduceMotion = reduceMotion;
    if (!reduceMotion) this.streaks = scene.add.graphics().setDepth(-.5);
  }

  public start(now: number) {
    if (!this.reduceMotion) this.startedAt = now;
  }

  public follow(current: number, target: number, delta: number, now: number, verticalVelocity: number) {
    const strength = target > current ? boostStrength(now - this.startedAt, verticalVelocity, this.reduceMotion) : 0;
    if (!strength) return easeScenery(current,target,delta);
    const timeConstant = FOLLOW_NORMAL_MS - (FOLLOW_NORMAL_MS - FOLLOW_BOOST_MS) * strength;
    return target + (current - target) * Math.exp(-Math.max(0, Math.min(100, delta)) / timeConstant);
  }

  public paint(now: number, verticalVelocity: number) {
    const g = this.streaks;
    if (!g) return;
    g.clear();
    const elapsed = now - this.startedAt;
    if (verticalVelocity <= 0 || elapsed >= MAX_BOOST_MS) {
      this.startedAt = -Infinity;
      return;
    }
    const strength = boostStrength(elapsed, verticalVelocity, this.reduceMotion);
    if (!strength) return;

    const top = Math.min(136, this.height * .27);
    const margin = Math.min(22, this.width * .055);
    const space = this.height - top;
    for (let side = 0; side < 2; side++) {
      for (let i = 0; i < 6; i++) {
        const t = ((i / 6 + side * .091 + elapsed * (.0019 + (i % 3) * .00045)) % 1);
        const y = top + t * space;
        const tip = Math.min(this.height, y + (20 + i * 8) * (.45 + .55 * strength));
        const x = side ? this.width - margin * (.24 + i % 3 * .22) : margin * (.24 + i % 3 * .22);
        const drift = margin * .12 * (side ? 1 : -1);
        const alpha = strength * (i % 2 ? .44 : .68) * Math.min(1,(1-t) * 8,t * 12);
        g.lineStyle(3,0x7cc9ff,alpha * .34).lineBetween(x,y,x+drift,tip);
        g.lineStyle(1,0xecfbff,alpha).lineBetween(x,Math.min(tip,y+3),x+drift,tip);
      }
    }
  }

  public reset() {
    this.startedAt = -Infinity;
    this.streaks?.clear();
  }
}
