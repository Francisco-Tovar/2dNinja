import Phaser from 'phaser';
import { audioSynth } from '../utils/AudioSynth.js';

/**
 * GameOverScene: Handles Victory or Defeat screens with stats reporting and retry loops.
 */
export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOverScene');
  }

  init(data) {
    this.victory = data.victory || false;
    this.score = data.score || 0;
    this.essence = data.essence || 0;
  }

  create() {
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;

    // Dark background
    this.add.rectangle(0, 0, width, height, 0x050308).setOrigin(0);

    // Dynamic Header
    const stateTitle = this.victory ? 'SYSTEM COMPLETED' : 'SYSTEM CRASHED';
    const stateSubtitle = this.victory ? 'DEMON PROTOCOL TERMINATED' : 'ZERO PROTOCOL CORRUPTED';
    const titleColor = this.victory ? '#00ff88' : '#ff003c'; // Green victory, Red defeat
    const shadowColor = this.victory ? '#00c0aa' : '#bc00dd';

    // Title shadows
    this.add.text(width / 2 + 3, height / 2 - 100 + 3, stateTitle, {
      font: '26px "Press Start 2P"',
      fill: shadowColor
    }).setOrigin(0.5);

    this.add.text(width / 2, height / 2 - 100, stateTitle, {
      font: '26px "Press Start 2P"',
      fill: titleColor
    }).setOrigin(0.5);

    // Subtitle
    this.add.text(width / 2, height / 2 - 60, stateSubtitle, {
      font: '12px "Press Start 2P"',
      fill: '#ffffff'
    }).setOrigin(0.5);

    // 2. Stats Panel
    const panelBg = this.add.graphics();
    panelBg.fillStyle(0x110d18, 0.7);
    panelBg.lineStyle(2, this.victory ? 0x00ff88 : 0xff003c, 0.5);
    panelBg.fillRoundedRect(width / 2 - 200, height / 2 - 20, 400, 110, 6);
    panelBg.strokeRoundedRect(width / 2 - 200, height / 2 - 20, 400, 110, 6);

    const paddedScore = String(this.score).padStart(6, '0');
    this.add.text(width / 2, height / 2 + 10, `FINAL SCORE: ${paddedScore}`, {
      font: '12px "Press Start 2P"',
      fill: '#ffffff'
    }).setOrigin(0.5);

    this.add.text(width / 2, height / 2 + 38, `DEMON ESSENCE: ${this.essence}`, {
      font: '12px "Press Start 2P"',
      fill: '#9ea8b6'
    }).setOrigin(0.5);

    // 3. Retry prompt
    const promptText = this.add.text(width / 2, height / 2 + 130, 'PRESS SPACE TO INITIALIZE REBOOT', {
      font: '10px "Press Start 2P"',
      fill: '#00f0ff'
    }).setOrigin(0.5);

    this.tweens.add({
      targets: promptText,
      alpha: 0.2,
      duration: 600,
      yoyo: true,
      repeat: -1
    });

    // 4. Return instructions
    this.add.text(width / 2, height / 2 + 160, 'PRESS ESC TO RETURN TO MASTER DECK', {
      font: '8px "Press Start 2P"',
      fill: '#5c6570'
    }).setOrigin(0.5);

    // 5. Input key configurations
    const keySpace = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    const keyEsc = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);

    // Click handler backup
    this.input.on('pointerdown', () => {
      this.rebootGame();
    });

    this.time.delayedCall(200, () => {
      keySpace.on('down', () => {
        this.rebootGame();
      });
      keyEsc.on('down', () => {
        this.returnToMenu();
      });
    });
  }

  rebootGame() {
    audioSynth.playPowerUp();
    this.cameras.main.flash(200, 0, 240, 255);
    
    this.time.delayedCall(500, () => {
      this.scene.start('GameScene');
    });
  }

  returnToMenu() {
    audioSynth.playBuster();
    this.cameras.main.fadeOut(300, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.start('MainMenu');
    });
  }
}
