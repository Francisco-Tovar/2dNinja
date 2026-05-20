import Phaser from 'phaser';
import { audioSynth } from '../utils/AudioSynth.js';

/**
 * Preloader Scene: Loads assets, compiles procedural graphics, and handles loading UI.
 */
export class Preloader extends Phaser.Scene {
  constructor() {
    super('Preloader');
  }

  preload() {
    // 1. Loading UI setup
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;
    
    // Background dimming
    this.add.rectangle(0, 0, width, height, 0x050308).setOrigin(0);

    // Cyberpunk loading bar container
    const progressBar = this.add.graphics();
    const progressBox = this.add.graphics();
    progressBox.fillStyle(0xbc00dd, 0.2); // neon purple glow container
    progressBox.fillRoundedRect(width / 2 - 160, height / 2 - 15, 320, 30, 4);

    // Text instructions
    const loadingText = this.make.text({
      x: width / 2,
      y: height / 2 - 40,
      text: 'SYSTEM INITIALIZATION...',
      style: {
        font: '14px "Press Start 2P"',
        fill: '#00f0ff'
      }
    });
    loadingText.setOrigin(0.5);

    const percentText = this.make.text({
      x: width / 2,
      y: height / 2 + 40,
      text: '0%',
      style: {
        font: '12px "Outfit"',
        fill: '#ffffff'
      }
    });
    percentText.setOrigin(0.5);

    // Event updates
    this.load.on('progress', (value) => {
      percentText.setText(parseInt(value * 100) + '%');
      progressBar.clear();
      progressBar.fillStyle(0x00f0ff, 1.0); // neon cyan progress
      progressBar.fillRoundedRect(width / 2 - 155, height / 2 - 10, 310 * value, 20, 3);
    });

    this.load.on('complete', () => {
      progressBar.destroy();
      progressBox.destroy();
      loadingText.destroy();
      percentText.destroy();
    });

    // 2. Load static background assets
    this.load.image('bg_jungle_mid', '/assets/images/bg_jungle_mid.png');

    // Load Robot character animation frame assets
    // Idle right (18 frames)
    for (let i = 1; i <= 18; i++) {
      this.load.image(`robot_idle_right_${i}`, `/assets/ROBOT-artassets/robotIDLEright/robotIDLEright (${i}).png`);
    }
    // Idle left (18 frames)
    for (let i = 1; i <= 18; i++) {
      this.load.image(`robot_idle_left_${i}`, `/assets/ROBOT-artassets/robotIDLEleft/robotIDLEleft (${i}).png`);
    }
    // Walk right (9 frames)
    for (let i = 1; i <= 9; i++) {
      this.load.image(`robot_walk_right_${i}`, `/assets/ROBOT-artassets/robotWALKright/robotWALKright (${i}).png`);
    }
    // Walk left (9 frames)
    for (let i = 1; i <= 9; i++) {
      this.load.image(`robot_walk_left_${i}`, `/assets/ROBOT-artassets/robotWALKleft/robotWALKleft (${i}).png`);
    }
    // Attack right (17 frames)
    for (let i = 1; i <= 17; i++) {
      this.load.image(`robot_attack_right_${i}`, `/assets/ROBOT-artassets/robotATTACKright/robotATTACKright (${i}).png`);
    }
    // Attack left (17 frames)
    for (let i = 1; i <= 17; i++) {
      this.load.image(`robot_attack_left_${i}`, `/assets/ROBOT-artassets/robotATTACKleft/robotATTACKleft (${i}).png`);
    }
    // Impact effect (8 frames)
    for (let i = 1; i <= 8; i++) {
      this.load.image(`robot_impact_${i}`, `/assets/ROBOT-artassets/robotIMPACTeffect/robotIMPACTeffect (${i}).png`);
    }
    // Portrait
    this.load.image('robot_portrait_left', '/assets/ROBOT-artassets/robotPORTRAIT/robotPORTRAITleft.png');
    this.load.image('robot_portrait_right', '/assets/ROBOT-artassets/robotPORTRAIT/robotPORTRAITright.png');

    // Load energy ball bomb impact effect (11 frames)
    for (let i = 1; i <= 11; i++) {
      this.load.image(`bonus_bomb_${i}`, `/assets/bonusBOMBeffect/bonusBOMBeffect (${i}).png`);
    }

    // 3. Generate procedural game sprites on HTML5 canvas
    this.generateProceduralSprites();
  }

  create() {
    // Brief system start audio test trigger on key
    this.input.keyboard.on('keydown', () => {
      audioSynth.init();
    });

    // Compile robot animations
    // 1. Idle animations (18 frames)
    this.anims.create({
      key: 'robot_idle_right',
      frames: Array.from({ length: 18 }, (_, i) => ({ key: `robot_idle_right_${i + 1}` })),
      frameRate: 15,
      repeat: -1
    });
    this.anims.create({
      key: 'robot_idle_left',
      frames: Array.from({ length: 18 }, (_, i) => ({ key: `robot_idle_left_${i + 1}` })),
      frameRate: 15,
      repeat: -1
    });

    // 2. Walk animations (9 frames)
    this.anims.create({
      key: 'robot_walk_right',
      frames: Array.from({ length: 9 }, (_, i) => ({ key: `robot_walk_right_${i + 1}` })),
      frameRate: 14,
      repeat: -1
    });
    this.anims.create({
      key: 'robot_walk_left',
      frames: Array.from({ length: 9 }, (_, i) => ({ key: `robot_walk_left_${i + 1}` })),
      frameRate: 14,
      repeat: -1
    });

    // 3. Attack animations (17 frames)
    this.anims.create({
      key: 'robot_attack_right',
      frames: Array.from({ length: 17 }, (_, i) => ({ key: `robot_attack_right_${i + 1}` })),
      frameRate: 32,
      repeat: 0
    });
    this.anims.create({
      key: 'robot_attack_left',
      frames: Array.from({ length: 17 }, (_, i) => ({ key: `robot_attack_left_${i + 1}` })),
      frameRate: 32,
      repeat: 0
    });

    // 4. Impact effect animation (8 frames)
    this.anims.create({
      key: 'robot_impact_effect',
      frames: Array.from({ length: 8 }, (_, i) => ({ key: `robot_impact_${i + 1}` })),
      frameRate: 20,
      repeat: 0
    });

    // 5. Energy bomb explosion animation (11 frames)
    this.anims.create({
      key: 'bonus_bomb_effect',
      frames: Array.from({ length: 11 }, (_, i) => ({ key: `bonus_bomb_${i + 1}` })),
      frameRate: 20,
      repeat: 0
    });
    
    // Jump straight to the Main Menu
    this.scene.start('MainMenu');
  }

  /**
   * Generates game textures dynamically using HTML5 Canvas
   * ensures no missing assets and exact styling matching the theme.
   */
  generateProceduralSprites() {
    // A. Cyber Drop (Health capsule)
    this.createDynamicTexture('cyber_drop', 12, 16, (ctx) => {
      // Glow border
      ctx.shadowBlur = 4;
      ctx.shadowColor = '#00f0ff';
      ctx.fillStyle = '#00f0ff';
      ctx.fillRect(0, 0, 12, 16);
      
      // Cyber core stripes
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(3, 4, 6, 2);
      ctx.fillRect(3, 10, 6, 2);
    });

    // B. Normal Buster Bullet
    this.createDynamicTexture('bullet', 8, 8, (ctx) => {
      let grad = ctx.createRadialGradient(4, 4, 1, 4, 4, 4);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.4, '#00f0ff');
      grad.addColorStop(1, 'rgba(0, 240, 255, 0)');
      ctx.fillStyle = grad;
      ctx.arc(4, 4, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    // C. Charged Buster Bullet
    this.createDynamicTexture('charge_bullet', 24, 24, (ctx) => {
      // Spinning solar sphere
      let grad = ctx.createRadialGradient(12, 12, 2, 12, 12, 12);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.2, '#00f0ff');
      grad.addColorStop(0.7, '#bc00dd');
      grad.addColorStop(1, 'rgba(188, 0, 221, 0)');
      ctx.fillStyle = grad;
      ctx.arc(12, 12, 12, 0, Math.PI * 2);
      ctx.fill();

      // Cyber tech crosswires
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(4, 11, 16, 2);
      ctx.fillRect(11, 4, 2, 16);
    });

    // D. Demon Fireball Projectile
    this.createDynamicTexture('demon_fireball', 16, 16, (ctx) => {
      let grad = ctx.createRadialGradient(8, 8, 2, 8, 8, 8);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.4, '#ff003c'); // Blood red
      grad.addColorStop(0.8, '#5c0099'); // dark purple
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.arc(8, 8, 8, 0, Math.PI * 2);
      ctx.fill();
    });

    // E. Sentry Shockwave Wave
    this.createDynamicTexture('shockwave', 20, 24, (ctx) => {
      ctx.fillStyle = '#bc00dd'; // purple
      ctx.beginPath();
      ctx.moveTo(0, 24);
      ctx.lineTo(8, 0);
      ctx.lineTo(12, 12);
      ctx.lineTo(20, 24);
      ctx.fill();

      // White inner core
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(3, 24);
      ctx.lineTo(8, 6);
      ctx.lineTo(11, 14);
      ctx.lineTo(17, 24);
      ctx.fill();
    });

    // F. Breakable Aztec Urn
    this.createDynamicTexture('urn', 24, 32, (ctx) => {
      // Draw clay pot body (brownish gray)
      ctx.fillStyle = '#4c424a';
      ctx.beginPath();
      ctx.arc(12, 18, 10, 0, Math.PI * 2);
      ctx.fill();

      // Pot rim / collar
      ctx.fillRect(5, 4, 14, 4);
      ctx.fillRect(3, 2, 18, 2);

      // Cyber neon circuit patterns embedded on clay
      ctx.fillStyle = '#00f0ff';
      ctx.fillRect(7, 14, 10, 2);
      ctx.fillRect(11, 16, 2, 8);
      
      // Bottom base
      ctx.fillStyle = '#362f35';
      ctx.fillRect(6, 28, 12, 4);
    });

    // G. Totem Checkpoint
    this.createDynamicTexture('totem_deactive', 16, 48, (ctx) => {
      // Grey stone tower
      ctx.fillStyle = '#5c545d';
      ctx.fillRect(0, 0, 16, 48);
      // Carved eyes (dark)
      ctx.fillStyle = '#222222';
      ctx.fillRect(3, 8, 3, 3);
      ctx.fillRect(10, 8, 3, 3);
      ctx.fillRect(3, 24, 10, 2);
    });

    this.createDynamicTexture('totem_active', 16, 48, (ctx) => {
      // Dark slate body
      ctx.fillStyle = '#383239';
      ctx.fillRect(0, 0, 16, 48);
      // Glowing neon cyan eyes and cyber-carvings
      ctx.shadowBlur = 6;
      ctx.shadowColor = '#00f0ff';
      ctx.fillStyle = '#00f0ff';
      ctx.fillRect(3, 8, 3, 3);
      ctx.fillRect(10, 8, 3, 3);
      // Cyber lines down the face
      ctx.fillRect(8, 15, 2, 25);
      ctx.fillRect(3, 24, 10, 2);
      ctx.fillRect(3, 34, 10, 2);
    });

    // H. Exit Portal Ring
    this.createDynamicTexture('portal', 48, 64, (ctx) => {
      // Outer purple ring
      ctx.shadowBlur = 8;
      ctx.shadowColor = '#bc00dd';
      ctx.strokeStyle = '#bc00dd';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(24, 32, 20, 28, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Inner glowing cyan swirl
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(24, 32, 15, 22, 0, 0, Math.PI * 2);
      ctx.stroke();
    });

    // I. Camazotz flying Bat (base frame)
    this.createDynamicTexture('camazotz', 32, 32, (ctx) => {
      // Purple demonic body
      ctx.fillStyle = '#7a0099';
      ctx.beginPath();
      ctx.arc(16, 16, 7, 0, Math.PI * 2);
      ctx.fill();

      // Wings extended out
      ctx.fillStyle = '#bc00dd';
      ctx.beginPath();
      ctx.moveTo(16, 16);
      ctx.lineTo(4, 6);
      ctx.lineTo(10, 20);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(16, 16);
      ctx.lineTo(28, 6);
      ctx.lineTo(22, 20);
      ctx.fill();

      // Red eyes
      ctx.fillStyle = '#ff003c';
      ctx.fillRect(13, 14, 2, 2);
      ctx.fillRect(17, 14, 2, 2);
    });

    // J. Ocelotl Jaguar (base frame)
    this.createDynamicTexture('ocelotl', 32, 32, (ctx) => {
      // Blood red predator body
      ctx.fillStyle = '#ff003c';
      ctx.fillRect(4, 12, 24, 12); // body
      ctx.fillRect(22, 4, 8, 10); // neck/head
      
      // Legs
      ctx.fillStyle = '#cc002c';
      ctx.fillRect(6, 24, 4, 6);
      ctx.fillRect(12, 24, 4, 6);
      ctx.fillRect(18, 24, 4, 6);
      ctx.fillRect(24, 24, 4, 6);
      
      // Glowing green cyber-eye
      ctx.fillStyle = '#00f0ff';
      ctx.fillRect(27, 6, 2, 2);
    });

    // K. Quetzalcoatl Sentry Golem (base frame)
    this.createDynamicTexture('sentry', 48, 48, (ctx) => {
      // Obsidian heavy legs
      ctx.fillStyle = '#1c171e';
      ctx.fillRect(10, 36, 10, 12);
      ctx.fillRect(28, 36, 10, 12);

      // Heavy torso
      ctx.fillStyle = '#2f2732';
      ctx.fillRect(6, 12, 36, 26);
      
      // Red power core
      ctx.fillStyle = '#ff003c';
      ctx.fillCircle = (x, y, r) => {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      };
      ctx.fillCircle(24, 24, 4);

      // Giant obsidian front shield
      ctx.fillStyle = '#4c3f50';
      ctx.fillRect(34, 4, 8, 40); // shield slab
      
      // Neon purple trim spikes
      ctx.fillStyle = '#bc00dd';
      ctx.fillRect(42, 10, 2, 4);
      ctx.fillRect(42, 22, 2, 4);
      ctx.fillRect(42, 34, 2, 4);
    });

    // L. Procedural Tileset (Solid blocks, Cyber platforms, and Highly-Visible Hazard Spikes)
    this.createDynamicTexture('tileset_img', 512, 32, (ctx) => {
      ctx.clearRect(0, 0, 512, 32);

      // Tile 0: TILE_SOLID (Aztec Surface Stone with glowing cyan top-trim)
      ctx.fillStyle = '#1c1721';
      ctx.fillRect(0, 0, 32, 32);
      ctx.strokeStyle = '#3e3547';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, 30, 30);
      
      // Cyan glowing top trim (cyber floor line)
      ctx.fillStyle = '#00f0ff';
      ctx.fillRect(1, 1, 30, 4);
      
      // Cyber circuit decals descending from top trim
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(8, 5); ctx.lineTo(8, 14); ctx.lineTo(14, 20);
      ctx.moveTo(24, 5); ctx.lineTo(24, 12); ctx.lineTo(18, 18);
      ctx.stroke();

      // Tile 1: TILE_FILL (Deeper Aztec filler stone block - dark and clean)
      ctx.fillStyle = '#110f17';
      ctx.fillRect(32, 0, 32, 32);
      ctx.strokeStyle = '#272030';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(33, 1, 30, 30);
      
      // Subtle dark rock texture cracks
      ctx.strokeStyle = '#1d1726';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(40, 10); ctx.lineTo(46, 12); ctx.lineTo(43, 22);
      ctx.moveTo(56, 18); ctx.lineTo(50, 24);
      ctx.stroke();

      // Tile 4: TILE_PLATFORM (Sleek neon purple platform)
      ctx.fillStyle = '#220b30';
      ctx.fillRect(128, 4, 32, 24);
      ctx.fillStyle = '#bc00dd';
      ctx.fillRect(128, 4, 32, 4);
      ctx.strokeStyle = '#ff00d4';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(136, 8); ctx.lineTo(136, 28);
      ctx.moveTo(144, 8); ctx.lineTo(144, 28);
      ctx.moveTo(152, 8); ctx.lineTo(152, 28);
      ctx.stroke();

      // Tile 12: TILE_SPIKE (Highly visible obsidian spikes with neon red glow & yellow warning line)
      ctx.fillStyle = '#261b24';
      ctx.strokeStyle = '#ff003c';
      ctx.lineWidth = 2;
      const spikeX = 384;
      for (let i = 0; i < 3; i++) {
        const offset = spikeX + (i * 10) + 1;
        ctx.beginPath();
        ctx.moveTo(offset, 32);
        ctx.lineTo(offset + 5, 4);
        ctx.lineTo(offset + 10, 32);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#ffcc00';
      ctx.fillRect(spikeX, 30, 32, 2);
    });

    // M. Procedural bg_sky (Apocalyptic Sunset with glowing Cyber-Moon)
    this.createDynamicTexture('bg_sky', 1024, 576, (ctx) => {
      // Dark linear sunset gradient
      let grad = ctx.createLinearGradient(0, 0, 0, 576);
      grad.addColorStop(0, '#050209'); // deep black-purple
      grad.addColorStop(0.5, '#160822'); // toxic purple
      grad.addColorStop(1, '#4f0c1b'); // apocalyptic dark red glow
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1024, 576);

      // A premium glowing apocalyptic cyber-sun
      // 1. Outer atmospheric halo (large, soft glow)
      let haloGrad = ctx.createRadialGradient(750, 160, 10, 750, 160, 130);
      haloGrad.addColorStop(0, 'rgba(255, 0, 85, 0.35)');
      haloGrad.addColorStop(0.5, 'rgba(255, 60, 0, 0.15)');
      haloGrad.addColorStop(1, 'rgba(255, 0, 85, 0)');
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(750, 160, 130, 0, Math.PI * 2);
      ctx.fill();

      // 2. Inner intense core (bright white-orange-crimson gradient)
      let coreGrad = ctx.createRadialGradient(750, 160, 0, 750, 160, 60);
      coreGrad.addColorStop(0, '#ffffff'); // intense white hot center
      coreGrad.addColorStop(0.2, '#ffaa00'); // fiery gold
      coreGrad.addColorStop(0.6, '#ff0055'); // neon hot pink
      coreGrad.addColorStop(1, '#660022'); // deep crimson outline
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(750, 160, 60, 0, Math.PI * 2);
      ctx.fill();

      // Very distant obsidian mountain range silhouette
      ctx.fillStyle = '#0a030c';
      ctx.beginPath();
      ctx.moveTo(0, 576);
      ctx.lineTo(200, 460);
      ctx.lineTo(400, 576);
      ctx.lineTo(600, 500);
      ctx.lineTo(750, 576);
      ctx.lineTo(1024, 470);
      ctx.lineTo(1024, 576);
      ctx.closePath();
      ctx.fill();
    });

    // N. Procedural bg_ruins_far (Mid-distance Cyber-Aztec pyramids parallax layer)
    this.createDynamicTexture('bg_ruins_far', 1024, 576, (ctx) => {
      ctx.clearRect(0, 0, 1024, 576);

      // Draw dark purple cyber pyramids/ruins
      ctx.fillStyle = '#0a030f';
      
      // Left Pyramid (Taller, steps up higher into the sky)
      ctx.beginPath();
      ctx.moveTo(80, 480);
      ctx.lineTo(260, 220); 
      ctx.lineTo(440, 480);
      ctx.closePath();
      ctx.fill();
      
      // Neon cyan grid lines on the left pyramid (high-intensity neon)
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      // Vertical center line
      ctx.moveTo(260, 220); ctx.lineTo(260, 480);
      // Horizontal tier lines (stepped)
      ctx.moveTo(215, 285); ctx.lineTo(305, 285);
      ctx.moveTo(170, 350); ctx.lineTo(350, 350);
      ctx.moveTo(125, 415); ctx.lineTo(395, 415);
      ctx.stroke();

      // Right Pyramid
      ctx.beginPath();
      ctx.moveTo(560, 480);
      ctx.lineTo(740, 250); 
      ctx.lineTo(920, 480);
      ctx.closePath();
      ctx.fill();
      
      // Neon pink grid lines on the right pyramid
      ctx.strokeStyle = '#ff00d4';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      // Vertical center line
      ctx.moveTo(740, 250); ctx.lineTo(740, 480);
      // Horizontal tier lines
      ctx.moveTo(695, 307); ctx.lineTo(785, 307);
      ctx.moveTo(650, 365); ctx.lineTo(830, 365);
      ctx.moveTo(605, 422); ctx.lineTo(875, 422);
      ctx.stroke();

      // --- FLOATING NEON OBELISKS (highly visible in the upper-middle sky) ---
      // Obelisk 1 (Left-Center, high sky)
      ctx.fillStyle = '#0a030f';
      ctx.beginPath();
      ctx.moveTo(480, 160);
      ctx.lineTo(495, 120);
      ctx.lineTo(510, 160);
      ctx.lineTo(495, 200);
      ctx.closePath();
      ctx.fill();
      
      ctx.strokeStyle = '#ff00d4';
      ctx.lineWidth = 2;
      ctx.stroke();
      
      ctx.strokeStyle = '#00f0ff';
      ctx.beginPath();
      ctx.moveTo(495, 130);
      ctx.lineTo(495, 190);
      ctx.stroke();

      // Obelisk 2 (Far Left, high sky)
      ctx.fillStyle = '#0a030f';
      ctx.beginPath();
      ctx.moveTo(150, 140);
      ctx.lineTo(160, 100);
      ctx.lineTo(170, 140);
      ctx.lineTo(160, 180);
      ctx.closePath();
      ctx.fill();
      
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 2;
      ctx.stroke();
      
      ctx.strokeStyle = '#ff00d4';
      ctx.beginPath();
      ctx.moveTo(160, 110);
      ctx.lineTo(160, 170);
      ctx.stroke();
    });
  }

  /**
   * Helper to write dynamic texture canvases directly to Phaser's cache
   */
  createDynamicTexture(key, width, height, drawCallback) {
    let canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    let ctx = canvas.getContext('2d');
    
    drawCallback(ctx);
    
    this.textures.addCanvas(key, canvas);
  }
}
