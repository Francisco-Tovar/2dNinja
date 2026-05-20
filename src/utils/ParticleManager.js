import Phaser from 'phaser';

/**
 * ParticleManager: Spawns high-end neon VFX using Phaser's Particle systems and Graphics.
 */
export class ParticleManager {
  constructor(scene) {
    this.scene = scene;
    
    // Create base textures for particles programmatically if they don't exist
    this.createTextureIfNotExists('cyan_dot', 8, 8, (ctx) => {
      let grad = ctx.createRadialGradient(4, 4, 0, 4, 4, 4);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.3, '#00f0ff');
      grad.addColorStop(1, 'rgba(0, 240, 255, 0)');
      ctx.fillStyle = grad;
      ctx.arc(4, 4, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    this.createTextureIfNotExists('purple_dot', 8, 8, (ctx) => {
      let grad = ctx.createRadialGradient(4, 4, 0, 4, 4, 4);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.3, '#bc00dd');
      grad.addColorStop(1, 'rgba(188, 0, 221, 0)');
      ctx.fillStyle = grad;
      ctx.arc(4, 4, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    this.createTextureIfNotExists('red_dot', 8, 8, (ctx) => {
      let grad = ctx.createRadialGradient(4, 4, 0, 4, 4, 4);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.3, '#ff003c');
      grad.addColorStop(1, 'rgba(255, 0, 60, 0)');
      ctx.fillStyle = grad;
      ctx.arc(4, 4, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    this.createTextureIfNotExists('smoke_puff', 16, 16, (ctx) => {
      let grad = ctx.createRadialGradient(8, 8, 0, 8, 8, 8);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.4)');
      grad.addColorStop(0.5, 'rgba(100, 100, 100, 0.15)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.arc(8, 8, 8, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  /**
   * Helper to draw a texture dynamically into Phaser's cache if not already present
   */
  createTextureIfNotExists(key, width, height, drawCallback) {
    if (this.scene.textures.exists(key)) return;
    
    let canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    let ctx = canvas.getContext('2d');
    
    drawCallback(ctx);
    
    this.scene.textures.addCanvas(key, canvas);
  }

  /**
   * Spawns ground dash dust trailing behind the player
   */
  createDashDust(x, y, flipX) {
    const emitter = this.scene.add.particles(x, y + 16, 'smoke_puff', {
      speed: { min: 20, max: 80 },
      angle: flipX ? { min: -30, max: 30 } : { min: 150, max: 210 },
      scale: { start: 1, end: 2 },
      alpha: { start: 0.6, end: 0 },
      lifespan: 300,
      maxParticles: 8,
      blendMode: 'ADD'
    });
    emitter.setDepth(1);
    // Auto destroy particle manager when particles fade
    this.scene.time.delayedCall(350, () => emitter.destroy());
  }

  /**
   * Spawns a glowing neon saber trail arc dynamically
   */
  createSaberSlash(x, y, flipX, comboIndex) {
    // Left empty: user does not want semicircle visual slash trails
  }

  /**
   * Spawns a glowing robot impact effect sprite at the contact coordinate
   */
  createSaberImpact(x, y, flipX) {
    const effect = this.scene.add.sprite(x, y, 'robot_impact_1');
    effect.setDepth(3);
    effect.setScale(0.5);
    effect.setFlipX(flipX);
    
    effect.play('robot_impact_effect');
    effect.on('animationcomplete', () => {
      effect.destroy();
    });
  }

  /**
   * Spawns a glowing bonus energy bomb explosion when player buster shots deal damage
   */
  createEnergyBombEffect(x, y) {
    const bomb = this.scene.add.sprite(x, y, 'bonus_bomb_1');
    bomb.setDepth(3);
    bomb.setScale(0.4);
    
    bomb.play('bonus_bomb_effect');
    bomb.on('animationcomplete', () => {
      bomb.destroy();
    });
  }

  /**
   * Spawns hit sparks when player's saber strikes an enemy
   */
  createHitSparks(x, y, isCharged = false) {
    // Neon cyan sparks for normal hits, giant electric flash for charged shots
    const colorKey = 'cyan_dot';
    const count = isCharged ? 25 : 12;
    const speed = isCharged ? { min: 100, max: 250 } : { min: 50, max: 150 };

    const emitter = this.scene.add.particles(x, y, colorKey, {
      speed: speed,
      angle: { min: 0, max: 360 },
      scale: { start: isCharged ? 2 : 1.2, end: 0 },
      lifespan: { min: 200, max: 400 },
      quantity: count,
      blendMode: 'ADD'
    });
    emitter.setDepth(4);
    
    // Add flashing light sparks
    const sparkLines = this.scene.add.graphics();
    sparkLines.setDepth(4);
    sparkLines.setBlendMode('ADD');
    sparkLines.lineStyle(2, 0xffffff, 1);
    
    const linesCount = isCharged ? 8 : 4;
    const len = isCharged ? 32 : 16;
    sparkLines.beginPath();
    for (let i = 0; i < linesCount; i++) {
      const angle = (i / linesCount) * Math.PI * 2 + Math.random() * 0.4;
      sparkLines.moveTo(x, y);
      sparkLines.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    }
    sparkLines.strokePath();
    
    // Fade and destroy sparks
    this.scene.tweens.add({
      targets: sparkLines,
      alpha: 0,
      duration: 150,
      onComplete: () => sparkLines.destroy()
    });

    this.scene.time.delayedCall(450, () => emitter.destroy());
  }

  /**
   * Demonic explosion on enemy death (bloody/purple digital decay)
   */
  createDemonicExplosion(x, y, scale = 1) {
    // Spawns purple and red energy bubbles and debris flying out
    const emitterPurple = this.scene.add.particles(x, y, 'purple_dot', {
      speed: { min: 40, max: 120 },
      angle: { min: 0, max: 360 },
      scale: { start: 1.5 * scale, end: 0 },
      lifespan: { min: 300, max: 600 },
      quantity: 15,
      blendMode: 'ADD'
    });
    emitterPurple.setDepth(3);

    const emitterRed = this.scene.add.particles(x, y, 'red_dot', {
      speed: { min: 50, max: 140 },
      angle: { min: 0, max: 360 },
      scale: { start: 1.5 * scale, end: 0 },
      lifespan: { min: 250, max: 500 },
      quantity: 15,
      blendMode: 'ADD'
    });
    emitterRed.setDepth(3);

    // Shockwave ring
    const ring = this.scene.add.graphics();
    ring.setDepth(3);
    ring.setBlendMode('ADD');
    ring.lineStyle(3, 0xff003c, 0.8);
    ring.strokeCircle(x, y, 5);

    this.scene.tweens.add({
      targets: ring,
      scaleX: 6 * scale,
      scaleY: 6 * scale,
      alpha: 0,
      duration: 300,
      onComplete: () => ring.destroy()
    });

    this.scene.time.delayedCall(650, () => {
      emitterPurple.destroy();
      emitterRed.destroy();
    });
  }

  /**
   * Spawns energy charge shells collapsing into the player
   */
  createChargeParticle(player, chargeLevel) {
    const angle = Math.random() * Math.PI * 2;
    const distance = 40 + Math.random() * 20;
    const startX = player.x + Math.cos(angle) * distance;
    const startY = player.y + Math.sin(angle) * distance;

    const p = this.scene.add.image(startX, startY, 'red_dot');
    p.setDepth(3);
    p.setBlendMode('ADD');
    p.setScale(chargeLevel > 0.9 ? 1.5 : 0.8);

    this.scene.tweens.add({
      targets: p,
      x: player.x,
      y: player.y,
      scaleX: 0.1,
      scaleY: 0.1,
      duration: 300,
      ease: 'Quad.easeIn',
      onComplete: () => p.destroy()
    });
  }
}
