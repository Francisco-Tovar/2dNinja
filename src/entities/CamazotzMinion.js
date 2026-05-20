import Phaser from 'phaser';
import { Enemy } from './Enemy.js';

/**
 * CamazotzMinion: A flying bat demon that hovers and shoots fireballs at the player.
 */
export class CamazotzMinion extends Enemy {
  constructor(scene, x, y) {
    super(scene, x, y, 'camazotz', {
      maxHp: 8,
      damageValue: 12,
      scoreValue: 150
    });

    // Flying physics
    this.body.setGravityY(0);
    this.body.setAllowGravity(false);
    this.setSize(24, 24);
    this.setOffset(4, 4);

    // Hover variables
    this.hoverBaseY = y;
    this.hoverTime = Math.random() * 100;
    this.hoverSpeed = 0.05;
    this.hoverAmplitude = 12;

    // AI Variables
    this.shootCooldown = 1500; // ms
    this.nextShootTime = 0;
    this.patrolRange = 100;
    this.startX = x;
    this.patrolSpeed = 40;
  }

  preUpdate(time, delta) {
    super.preUpdate(time, delta);
    if (this.isDead) return;

    // Sine wave hovering
    this.hoverTime += this.hoverSpeed;
    this.y = this.hoverBaseY + Math.sin(this.hoverTime) * this.hoverAmplitude;

    const player = this.scene.player;
    if (!player) return;

    const dist = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);

    // AI States: Target or Patrol
    if (dist < 280 && !this.isHurt) {
      // Look at player
      this.flipX = player.x < this.x;

      // Maintain elevation slightly above player, slide towards them
      const targetY = player.y - 48;
      this.hoverBaseY += (targetY - this.hoverBaseY) * 0.03;

      // Slow drift towards player horizontally to stay within shooting distance
      const targetSpeedX = (player.x > this.x ? 1 : -1) * 35;
      this.setVelocityX(this.body.velocity.x * 0.95 + targetSpeedX * 0.05);

      // Shooting logic
      if (time > this.nextShootTime) {
        this.shootFireball(time);
      }
    } else {
      // Standard flying patrol around starting point
      if (this.x > this.startX + this.patrolRange) {
        this.flipX = true;
      } else if (this.x < this.startX - this.patrolRange) {
        this.flipX = false;
      }
      
      const speedX = this.flipX ? -this.patrolSpeed : this.patrolSpeed;
      this.setVelocityX(this.isHurt ? this.body.velocity.x : speedX);
      
      // Return slowly to starting elevation
      this.hoverBaseY += (this.startY - this.hoverBaseY) * 0.02;
    }
  }

  shootFireball(time) {
    this.nextShootTime = time + this.shootCooldown;

    const bullets = this.scene.enemyProjectiles;
    if (!bullets) return;

    // Spawn fireball
    const fb = bullets.get(this.x, this.y);
    if (fb) {
      fb.setActive(true);
      fb.setVisible(true);
      fb.setTexture('demon_fireball');
      
      // Setup physics for projectile
      this.scene.physics.add.existing(fb);
      fb.body.setAllowGravity(false);
      fb.body.setSize(12, 12);
      
      // Play brief sound
      if (this.scene.audioSynth) {
        this.scene.audioSynth.playBuster();
      }

      // Calculate direction to player
      const player = this.scene.player;
      let angle = Phaser.Math.Angle.Between(this.x, this.y, player.x, player.y);
      
      // Add slight offset randomness to make it realistic
      angle += (Math.random() - 0.5) * 0.1;

      const bulletSpeed = 160;
      fb.body.setVelocity(
        Math.cos(angle) * bulletSpeed,
        Math.sin(angle) * bulletSpeed
      );

      // Rotate fireball to align with trajectory
      fb.setRotation(angle);

      // Auto cleanup when offscreen or after 3 seconds
      this.scene.time.delayedCall(3000, () => {
        if (fb.active) {
          fb.setActive(false);
          fb.setVisible(false);
          if (fb.body) fb.body.setVelocity(0, 0);
        }
      });
    }
  }
}
