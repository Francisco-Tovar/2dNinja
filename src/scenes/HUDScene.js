import Phaser from 'phaser';

/**
 * HUDScene: Overlay UI displaying vertical HP/Shield meters, buster charges, and score counters.
 */
export class HUDScene extends Phaser.Scene {
  constructor() {
    super('HUDScene');
  }

  create() {
    this.gameScene = this.scene.get('GameScene');

    // Add player portrait at top-left
    this.portrait = this.add.image(42, 36, 'robot_portrait_right');
    this.portrait.setScale(0.25);
    this.portrait.setDepth(10);

    // UI Styles shifted right to accommodate the portrait
    this.scoreText = this.add.text(80, 16, 'SCORE: 000000', {
      font: '12px "Press Start 2P"',
      fill: '#ffffff'
    });

    this.essenceText = this.add.text(80, 36, 'DEMON ESSENCE: 00', {
      font: '10px "Press Start 2P"',
      fill: '#bc00dd' // Demonic purple
    });

    // Score and Essence trackers
    this.score = 0;
    this.essence = 0;

    // Graphics container for the health gauges
    this.hudGraphics = this.add.graphics();
    this.hudGraphics.setDepth(10);
  }

  addScore(amount) {
    this.score += amount;
    const paddedScore = String(this.score).padStart(6, '0');
    this.scoreText.setText(`SCORE: ${paddedScore}`);
  }

  collectEssence() {
    this.essence += 1;
    const paddedEss = String(this.essence).padStart(2, '0');
    this.essenceText.setText(`DEMON ESSENCE: ${paddedEss}`);
  }

  update() {
    if (!this.gameScene || !this.gameScene.player) return;

    const player = this.gameScene.player;
    const g = this.hudGraphics;
    g.clear();

    // Flash portrait red when player is hurt
    if (player.isHurt) {
      this.portrait.setTint(0xff0000);
    } else {
      this.portrait.clearTint();
    }

    // 1. Draw Vertical HP Meter (Mega Man X style)
    const barX = 24;
    const barY = 70;
    const barW = 10;
    const barH = 120; // total height

    // Gauge background container
    g.fillStyle(0x1c171e, 0.8);
    g.lineStyle(2, 0xff003c, 0.6); // blood red border outline
    g.fillRoundedRect(barX - 2, barY - 2, barW + 4, barH + 4, 2);
    g.strokeRoundedRect(barX - 2, barY - 2, barW + 4, barH + 4, 2);

    // Dynamic HP Level
    const hpRatio = player.hp / player.maxHp;
    const currentHpH = barH * hpRatio;
    const hpOffset = barH - currentHpH;

    if (hpRatio > 0) {
      // Draw health bars segmented style
      g.fillStyle(0xff003c, 1.0); // red energy
      
      // We draw ticks/segments
      const segmentsCount = 20;
      const segH = barH / segmentsCount;
      
      for (let i = 0; i < segmentsCount; i++) {
        const segY = barY + i * segH;
        if (segY >= barY + hpOffset) {
          g.fillRect(barX, segY + 1, barW, segH - 2);
        }
      }
    }

    // 2. Draw Shield Meter (drawn in cyan next to HP if active)
    if (player.shield > 0) {
      const shX = barX + 16;
      g.fillStyle(0x1c171e, 0.8);
      g.lineStyle(2, 0x00f0ff, 0.6); // cyan border outline
      g.fillRoundedRect(shX - 2, barY - 2, barW + 4, barH + 4, 2);
      g.strokeRoundedRect(shX - 2, barY - 2, barW + 4, barH + 4, 2);

      const shRatio = player.shield / player.maxShield;
      const currentShH = barH * shRatio;
      const shOffset = barH - currentShH;

      g.fillStyle(0x00f0ff, 1.0); // cyan energy shield
      const segmentsCount = 20;
      const segH = barH / segmentsCount;

      for (let i = 0; i < segmentsCount; i++) {
        const segY = barY + i * segH;
        if (segY >= barY + shOffset) {
          g.fillRect(shX, segY + 1, barW, segH - 2);
        }
      }
    }

    // 3. Draw Buster Charging Meter
    if (player.isCharging) {
      const progress = Math.min(1.0, player.chargeTime / player.maxChargeTime);
      const chX = player.shield > 0 ? barX + 32 : barX + 16;
      
      // Draw charge warning bar
      g.fillStyle(0x1c171e, 0.8);
      g.lineStyle(2, 0x00ff88, 0.5); // green charge border
      g.fillRoundedRect(chX - 2, barY - 2, barW + 4, barH + 4, 2);
      g.strokeRoundedRect(chX - 2, barY - 2, barW + 4, barH + 4, 2);

      const currentChH = barH * progress;
      const chOffset = barH - currentChH;

      // Pulse color between cyan and green depending on charge readiness
      const chargeCol = progress >= 1.0 ? 0x00f0ff : 0x00ff88;
      g.fillStyle(chargeCol, 0.8 + Math.sin(this.time.now * 0.05) * 0.2); // glowing pulsation
      
      const segmentsCount = 20;
      const segH = barH / segmentsCount;

      for (let i = 0; i < segmentsCount; i++) {
        const segY = barY + i * segH;
        if (segY >= barY + chOffset) {
          g.fillRect(chX, segY + 1, barW, segH - 2);
        }
      }
    }
  }
}
