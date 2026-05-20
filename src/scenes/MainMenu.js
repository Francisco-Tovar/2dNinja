import Phaser from 'phaser';
import { audioSynth } from '../utils/AudioSynth.js';

/**
 * MainMenu Scene: Looping parallax background cinematic, retro-arcade title, controls helper.
 */
export class MainMenu extends Phaser.Scene {
  constructor() {
    super('MainMenu');
  }

  create() {
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;

    // 1. Add static background sky
    this.add.image(width / 2, height / 2, 'bg_sky').setDisplaySize(width, height);

    // 2. Add looping parallax layers
    this.ruinsFar = this.add.tileSprite(0, 0, width, height, 'bg_ruins_far')
      .setOrigin(0);
      
    const jungleFrame = this.textures.get('bg_jungle_mid').get();
    const jungleScale = height / jungleFrame.height;
    this.jungleMid = this.add.tileSprite(0, 0, width, height, 'bg_jungle_mid')
      .setOrigin(0);
    this.jungleMid.setTileScale(jungleScale, jungleScale);

    // Dark overlay to make UI legible
    this.add.rectangle(0, 0, width, height, 0x000000, 0.45).setOrigin(0);

    // 3. Neon Cyber-Aztec Title Text
    // Cyber shadow
    this.add.text(width / 2 + 4, height / 2 - 80 + 4, 'CYBORG AZTLAN', {
      font: '38px "Press Start 2P"',
      fill: '#bc00dd' // purple neon shadow
    }).setOrigin(0.5);

    const titleText = this.add.text(width / 2, height / 2 - 80, 'CYBORG AZTLAN', {
      font: '38px "Press Start 2P"',
      fill: '#00f0ff' // cyan glowing core
    }).setOrigin(0.5);

    // Subtitle
    this.add.text(width / 2, height / 2 - 30, '— ZERO PROTOCOL —', {
      font: '16px "Press Start 2P"',
      fill: '#ff003c' // blood red
    }).setOrigin(0.5);

    // 4. Prompt: PRESS SPACE, START OR CLICK TO START
    const promptText = this.add.text(width / 2, height / 2 + 40, 'PRESS SPACE, START OR CLICK TO START', {
      font: '12px "Press Start 2P"',
      fill: '#ffffff'
    }).setOrigin(0.5);

    // Flashing effect for start prompt
    this.tweens.add({
      targets: promptText,
      alpha: 0.1,
      duration: 700,
      yoyo: true,
      repeat: -1
    });


    // 6. Interaction listeners to trigger transition
    const startTrigger = () => {
      // Initialize sound system
      audioSynth.init();
      audioSynth.playPowerUp();

      // Flashing flash start feedback
      this.cameras.main.flash(250, 0, 240, 255);
      
      promptText.setText('INITIALIZING SYSTEM...');
      promptText.style.color = '#00ff88';

      this.time.delayedCall(800, () => {
        this.cameras.main.fadeOut(500, 0, 0, 0);
        this.cameras.main.once('camerafadeoutcomplete', () => {
          this.scene.start('GameScene');
        });
      });
      
      // Remove listeners to prevent duplicate trigger
      this.input.off('pointerdown', startTrigger);
      this.input.keyboard.off('keydown-SPACE', startTrigger);
      if (this.input.gamepad) {
        this.input.gamepad.off('down', startGamepadTrigger);
      }
    };

    const startGamepadTrigger = (pad, button, index) => {
      // Button 0 (A) or Button 9 (Start)
      if (button.index === 0 || button.index === 9) {
        startTrigger();
      }
    };

    this.input.on('pointerdown', startTrigger);
    this.input.keyboard.on('keydown-SPACE', startTrigger);
    if (this.input.gamepad) {
      this.input.gamepad.on('down', startGamepadTrigger);

      // Troubleshooting Gamepad Connection Logs
      console.log('[DEBUG] Gamepad Manager initialized. Press any button on your gamepad to register it in the browser.');
      this.input.gamepad.on('connected', (pad) => {
        console.log('[DEBUG] Phaser detected connected Gamepad:', pad.id, 'at index:', pad.index);
      });
      this.input.gamepad.on('down', (pad, button, index) => {
        console.log('[DEBUG] Phaser Gamepad button down - Index:', button.index, 'Value:', button.value);
      });
    }

    window.addEventListener('gamepadconnected', (e) => {
      console.log('[DEBUG] Browser Window detected connected Gamepad:', e.gamepad.id, 'Mapping:', e.gamepad.mapping);
    });
  }

  update() {
    // Parallax background scroll
    if (this.ruinsFar) {
      this.ruinsFar.tilePositionX += 0.15;
    }
    if (this.jungleMid) {
      this.jungleMid.tilePositionX += 0.45;
    }
  }
}
