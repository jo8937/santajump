type Feedback={airborneReady:boolean;firstTap:boolean;diveProgress:number};

/** Silent, local signals: shoulder for an unused charge, feet for live input.
 * Shapes and locations differ so the signals are not distinguished by hue alone. */
export class AirInputCue {
  readonly charge:Phaser.GameObjects.Graphics;
  readonly firstTap:Phaser.GameObjects.Graphics;
  readonly hold:Phaser.GameObjects.Graphics;

  constructor(scene:Phaser.Scene,private width:number,private height:number){
    this.charge=scene.add.graphics().setDepth(4.5).setVisible(false).setName('air-jump-charge');
    this.charge.fillStyle(0x17102d,.8).fillCircle(0,0,6)
      .fillStyle(0xe4ccff,.94).fillCircle(0,0,3.5)
      .fillStyle(0xfff7ff,.98).fillCircle(-.7,-.7,1.35);
    this.firstTap=scene.add.graphics().setDepth(4.5).setVisible(false).setName('last-kick-first-tap');
    this.firstTap.fillStyle(0x0a2434,.86).fillEllipse(0,0,23,12)
      .fillStyle(0xb2fff0,.96).fillTriangle(-9,2,-3,2,-5,-4)
      .fillTriangle(9,2,3,2,5,-4);
    this.hold=scene.add.graphics().setDepth(4.5).setVisible(false).setName('diveback-hold-progress');
  }

  paint(x:number,feet:number,facing:1|-1,feedback:Feedback|undefined){
    if(!feedback||feet<-16||feet>this.height+10){this.hide();return;}
    const center=Math.max(15,Math.min(this.width-15,x));
    const shoulder=Math.max(10,Math.min(this.width-10,x+facing*25));
    const underfoot=Math.max(16,Math.min(this.height-8,feet+11));
    this.charge.setVisible(feedback.airborneReady).setPosition(shoulder,Math.max(10,feet-35));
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
