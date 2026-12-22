import {createPompomTexture,POMPOM_TEXTURE} from './pompomCharge';
type Feedback={airborneReady:boolean;firstTap:boolean;diveProgress:number};

/** Silent, local signals: hat pompom for an unused charge, feet for live input.
 * Shapes and locations differ so the signals are not distinguished by hue alone. */
export class AirInputCue {
  readonly charge:Phaser.GameObjects.Image;
  readonly firstTap:Phaser.GameObjects.Graphics;
  readonly hold:Phaser.GameObjects.Graphics;

  constructor(scene:Phaser.Scene,private width:number,private height:number){
    createPompomTexture(scene);
    this.charge=scene.add.image(0,0,POMPOM_TEXTURE,0).setDepth(2.05)
      .setVisible(false).setName('air-jump-charge');
    this.firstTap=scene.add.graphics().setDepth(4.5).setVisible(false).setName('last-kick-first-tap');
    this.firstTap.fillStyle(0x0a2434,.86).fillEllipse(0,0,23,12)
      .fillStyle(0xb2fff0,.96).fillTriangle(-9,2,-3,2,-5,-4)
      .fillTriangle(9,2,3,2,5,-4);
    this.hold=scene.add.graphics().setDepth(4.5).setVisible(false).setName('diveback-hold-progress');
  }

  paint(santa:Phaser.GameObjects.Sprite,feet:number,feedback:Feedback|undefined){
    if(!feedback||feet<-16||feet>this.height+10){this.hide();return;}
    const center=Math.max(15,Math.min(this.width-15,santa.x));
    const underfoot=Math.max(16,Math.min(this.height-8,feet+11));
    const frame=Number(santa.frame.name);
    this.charge.setVisible(feedback.airborneReady&&frame!==4)
      .setFrame(frame).setOrigin(santa.originX,santa.originY)
      .setScale(santa.scaleX,santa.scaleY).setAngle(santa.angle)
      .setAlpha(santa.alpha).setPosition(santa.x,santa.y);
    this.firstTap.setVisible(feedback.firstTap).setPosition(center,underfoot);
    // Delay the drawing only, not physics, so very brief taps don't flicker orange.
    const p=feedback.diveProgress,g=this.hold.setVisible(p>=.25).setPosition(center,underfoot);
    if(p>=.25){
      g.clear().fillStyle(0x21172b,.88).fillRoundedRect(-13,-3,26,6,3)
        .fillStyle(0xffbc73,.97).fillRoundedRect(-12,-2,24*p,4,2);
    }
  }

  hide(){this.charge.setVisible(false);this.firstTap.setVisible(false);this.hold.setVisible(false);}
}
