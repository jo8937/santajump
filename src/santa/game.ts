import {paintLeaderboard} from './endless/leaderboard';
import {installPracticeMenu} from './scenes/practiceMenu';
import {installOptionsMenu} from './scenes/optionsMenu';
import {applyLanguage} from './endless/i18n.ts';
/// <reference path="../phaser.d.ts"/>

import { MainScene } from "./scenes/mainScene";
import { BootScene } from "./scenes/bootScene";
import { EndingScene } from "./scenes/endingScene";
import { DeadScene } from "./scenes/deadScene";
import { PauseScene } from "./scenes/pauseScene";
import { BackGroundScene } from "./scenes/backGroundScene";
import { EndlessScene } from "./scenes/endlessScene";
import { UIScene } from "./scenes/uiScene";

// main game configuration
const config: GameConfig = {
  width: 400,
  height: 600,
  backgroundColor: "#FFFFFF",
  type: Phaser.AUTO,
  parent: "game",
  scene: [BootScene, EndingScene, DeadScene, PauseScene, MainScene, BackGroundScene, UIScene, EndlessScene],
  physics: {
    default: "arcade",
    arcade: {
      gravity: { y: 1300 }
    }
  },
  input: {
    keyboard: true,
    mouse: true,
    touch: true,
    gamepad: false,
    activePointers: 1
  }
};

// game class
export class Game extends Phaser.Game {
  constructor(config: GameConfig) {
    super(config);
  }
}

// The deferred bundle runs after the document is parsed; localize before loading a scene.
applyLanguage(document);

// when the page is loaded, create our game instance
window.onload = () => {
  const query=new URLSearchParams(location.search);
  const mode=query.get('mode');
  if (mode !== 'classic' && mode !== 'endless') {
    paintLeaderboard(document.getElementById('title-ranking')!);
    installPracticeMenu(query);
    installOptionsMenu();
    return;
  }
  document.getElementById('mode-menu')!.hidden = true;
  document.getElementById('mode-back')!.hidden = mode === 'endless';


  if(window.innerWidth && window.innerHeight){
    // X 375 x 812 (635)     // XR 414 x 896     // nexus 412 x 732     // note9 360 x 740     // Max : 768 x 1024
    const MAX_HEIGHT = 800;
    //const MAX_WIDTH = 768;
    //config.width = window.innerWidth < MAX_WIDTH ? window.innerWidth : MAX_WIDTH;  
    config.height = window.innerHeight < MAX_HEIGHT ? window.innerHeight : MAX_HEIGHT;  
  }
  
  var game = new Game(config);
};

