import {tr,uiFont} from '../endless/i18n.ts';
/**
 *
 *
 *
 */

export class DeadScene extends Phaser.Scene {
  private infoText: Phaser.GameObjects.Text[];
  private scg: Phaser.GameObjects.Sprite;

  constructor() {
    super({
      key: "DeadScene"
    });
  }

  init(): void {}

  private setText() {
    this.infoText = [
      this.add.text(
        this.sys.canvas.width / 2 - 80,
        this.sys.canvas.height / 3,
        tr('Game Over'),
        {
          fontFamily: uiFont(),
          fontSize: "32px",
          fill: "#000"
        }
      ),
      this.add.text(
        this.sys.canvas.width / 2 - 80,
        60 + this.sys.canvas.height / 3,
        tr('Click to restart game'),
        {
          fontFamily: uiFont(),
          fontSize: "14px",
          fill: "#000"
        }
      )
    ];
  }
  jumpSound : Phaser.Sound.BaseSound;
  create(): void {
    this.jumpSound = this.sound.add('jump');
    this.scg = this.add.sprite(
      this.sys.canvas.width / 2,
      this.sys.canvas.height / 2,
      "scg",
      0
    );
    this.setFailFace();
    this.setText();
    this.events.once('shutdown', () => this.jumpSound.destroy());
    this.input.once("pointerdown", () => {
      this.setWarai();
      this.tweens.chain({
        tweens: [
          { targets: this.scg, y: this.scg.y + 50, ease: "Cubic", duration: 600,
            onComplete: () => this.setRebirthFace() },
          { targets: this.scg, y: -800, scaleX: .5, scaleY: .5, ease: "Bounce", duration: 1200 }
        ],
        onComplete: () => this.backToGame()
      });
    });
  }

  public setFailFace() {
    let idx = 2 + Math.floor(Math.random() * 4);
    this.scg.setFrame(idx);
  }
  public setRebirthFace() {
    let idx = Math.floor(Math.random()  * 2);
    this.scg.setFrame(idx);
    this.jumpSound.play();
    //this.scg_timeline.play();
  }
  public setWarai() {
    this.scg.setFrame(6);
  }
  public backToGame() {
    this.scene.stop("BackGroundScene");
    this.scene.stop("UIScene");
    this.scene.stop("DeadScene");
    this.scene.start("MainScene");
  }
}
