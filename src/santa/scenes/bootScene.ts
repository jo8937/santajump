/**
 * 
 *  Loading
 * 
 */
export class BootScene extends Phaser.Scene {
  private loadingBar: Phaser.GameObjects.Graphics;
  private progressBar: Phaser.GameObjects.Graphics;

  constructor() {
    super({
      key: "BootScene"
    });
  }

  preload(): void {
    // set the background and create loading bar
    this.cameras.main.setBackgroundColor(0x98d687);
    this.createLoadingbar();

    // pass value to change the loading bar fill
    this.load.on(
      "progress",
      function(value) {
        this.progressBar.clear();
        this.progressBar.fillStyle(0xfff6d3, 1);
        this.progressBar.fillRect(
          this.cameras.main.width / 4,
          this.cameras.main.height / 2 - 16,
          (this.cameras.main.width / 2) * value,
          16
        );
      },
      this
    );

    // delete bar graphics, when loading complete
    this.load.on(
      "complete",
      function() {
        this.progressBar.destroy();
        this.loadingBar.destroy();
      },
      this
    );

    // load out package
    this.load.pack("preload", "./assets/pack.json", "preload");
    this.load.audio('bgm', ['./assets/bgm.mp3']);
    this.load.audio('jump', ['./assets/jump.mp3']);
    if (new URLSearchParams(location.search).get('mode') === 'endless') {
      this.load.audio('gift-chime', ['./assets/gift-chime.wav']);
      this.load.audio('star-rescue', ['./assets/star-rescue.wav']);
      this.load.audio('skill-unlock', ['./assets/skill-unlock.wav']);
      this.load.image('santa-dizzy', './assets/characters/santa-dizzy-grimace.webp');
      this.load.spritesheet('outer-walker','./assets/characters/outer-walker.webp?v=586a6cc735bc',{frameWidth:96,frameHeight:96});
      this.load.svg('gift-box-ribbon','./assets/endless/gift-box-ribbon.svg');
      this.load.svg('gift-box-ribbon-star','./assets/endless/gift-box-ribbon-star.svg');
      this.load.image('gift-spark', './assets/external/star.png');
      this.load.image('scenery-earth-photo', './assets/scenery/earth-atlas.jpg');
      this.load.image('scenery-space-photo', './assets/scenery/space-atlas.jpg');
      this.load.image('scenery-planet-photo', './assets/scenery/planet-atlas.jpg');
      this.load.image('scenery-nordic-panorama', './assets/scenery/nordic-ascent.jpg');
    }

    // setTimeout(function(f){
    //   return () => {
    //     try{
    //      f.progressBar.destroy();
    //      f.loadingBar.destroy();      
    //     }catch(e){
    //       console.log(e);
    //     }
    //   }
    // }(this),5000);
  }

  create(): void {
    const mode = new URLSearchParams(location.search).get('mode');
    this.scene.start(mode === 'endless' ? 'EndlessScene' : 'MainScene');
  }

  private createLoadingbar(): void {
    this.loadingBar = this.add.graphics();
    this.loadingBar.fillStyle(0x5dae47, 1);
    this.loadingBar.fillRect(
      this.cameras.main.width / 4 - 2,
      this.cameras.main.height / 2 - 18,
      this.cameras.main.width / 2 + 4,
      20
    );
    this.progressBar = this.add.graphics();
  }
}
