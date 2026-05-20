import Phaser from 'phaser';
import { Preloader } from './scenes/Preloader.js';
import { MainMenu } from './scenes/MainMenu.js';
import { GameScene } from './scenes/GameScene.js';
import { HUDScene } from './scenes/HUDScene.js';
import { GameOverScene } from './scenes/GameOverScene.js';

// Phaser Game Configuration
const config = {
  type: Phaser.AUTO,
  width: 1024,
  height: 576,
  parent: 'game-container',
  backgroundColor: '#050308',
  input: {
    gamepad: true
  },
  
  // Custom pixel-art crisp scale settings
  render: {
    pixelArt: true,
    antialias: false,
    roundPixels: true
  },
  
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { y: 0 }, // Individual entities control their own gravity
      debug: false       // Toggle to true if debugging hitbox boundaries
    }
  },
  
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  
  // Registering scenes chronologically
  scene: [Preloader, MainMenu, GameScene, HUDScene, GameOverScene]
};

// Initialize Phaser Game instance
export const game = new Phaser.Game(config);
