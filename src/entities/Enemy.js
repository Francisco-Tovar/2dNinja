import Phaser from 'phaser';
import { audioSynth } from '../utils/AudioSynth.js';

/**
 * Base Enemy Class: Standard behaviors for all demons.
 */
export class Enemy extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, texture, config = {}) {
    super(scene, x, y, texture);
    
    // Add to scene and enable physics
    scene.add.existing(this);
    scene.physics.add.existing(this);
    
    // Config properties
    this.maxHp = config.maxHp || 10;
    this.hp = this.maxHp;
    this.damageValue = config.damageValue || 10;
    this.scoreValue = config.scoreValue || 100;
    
    this.isHurt = false;
    this.isDead = false;
    this.knockbackForce = config.knockbackForce || 180;
    
    // Physics defaults
    this.setCollideWorldBounds(true);
    this.setBounce(0.1);
  }

  /**
   * Method to take damage from player attacks
   */
  takeDamage(amount, sourceX) {
    if (this.isHurt || this.isDead) return;
    
    const prevHp = this.hp;
    this.hp -= amount;
    this.isHurt = true;
    
    console.log(`%c[ENEMY HIT] ${this.constructor.name} at (x: ${Math.round(this.x)}, y: ${Math.round(this.y)}) hit for ${amount} damage. HP: ${prevHp} -> ${this.hp}`, "color: #00f0ff;");
    if (this.hp <= 0) {
      console.log(`%c[ENEMY KILLED] ${this.constructor.name} defeated!`, "color: #00ff88; font-weight: bold;");
    }

    // Hit flash white
    this.setTintFill(0xffffff);
    
    // Recoil knockback away from source
    const knockDirection = this.x > sourceX ? 1 : -1;
    this.setVelocityX(knockDirection * this.knockbackForce);
    this.setVelocityY(-100); // slight bounce
    
    // Play hit sound
    audioSynth.playHit();
    
    // Spawn hit sparks
    if (this.scene.particleManager) {
      this.scene.particleManager.createHitSparks(this.x, this.y, amount > 20);
    }
    
    // Flash reset tween
    this.scene.tweens.add({
      targets: this,
      alpha: 1,
      duration: 120,
      onComplete: () => {
        this.clearTint();
        this.isHurt = false;
        
        // Recover original speed in AI update if not dead
        if (this.hp <= 0) {
          this.die();
        }
      }
    });
  }

  /**
   * Handle enemy defeat
   */
  die() {
    if (this.isDead) return;
    this.isDead = true;
    
    // Stop physics
    this.setVelocity(0);
    this.body.setEnable(false);
    
    // Explosion sound
    audioSynth.playExplosion();
    
    // Spawns big particles
    if (this.scene.particleManager) {
      this.scene.particleManager.createDemonicExplosion(this.x, this.y, 1.2);
    }
    
    // Award score and check drops
    if (this.scene.hud) {
      this.scene.hud.addScore(this.scoreValue);
    }
    
    // Check if we should drop health
    if (Math.random() < 0.35) {
      this.spawnDrop();
    }
    
    // Tweens out and destroys
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      scaleX: 0.1,
      scaleY: 0.1,
      duration: 200,
      onComplete: () => {
        this.destroy();
      }
    });
  }

  /**
   * Spawn a health cylinder/cube drop
   */
  spawnDrop() {
    const drops = this.scene.dropsGroup;
    if (!drops) return;
    
    const drop = drops.create(this.x, this.y - 8, 'cyber_drop');
    if (drop) {
      drop.body.setGravityY(400);
      drop.body.setBounceY(0.4);
      drop.body.setCollideWorldBounds(true);
      
      // Cyber neon glowing drop effect
      drop.setTint(0x00f0ff);
      
      // Floating tween animation
      this.scene.tweens.add({
        targets: drop,
        y: drop.y - 4,
        duration: 800,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
    }
  }

  /**
   * Simple horizontal movement patrolling helper
   */
  patrol(speed, checkLedges = true) {
    if (this.isHurt || this.isDead) return;
    
    // Move in facing direction
    const direction = this.flipX ? -1 : 1;
    this.setVelocityX(direction * speed);
    
    // Ledge detection
    if (checkLedges && this.body.blocked.down) {
      // Check blockages (walls)
      if (this.body.blocked.left || this.body.blocked.right) {
        this.flipX = !this.flipX;
        return;
      }
      
      // Raycast slightly ahead of the enemy to check if there is ground
      const checkX = this.x + (direction * 16);
      const checkY = this.y + this.height / 2 + 8;
      
      const groundLayer = this.scene.terrainLayer;
      if (groundLayer) {
        const tile = groundLayer.getTileAtWorldXY(checkX, checkY);
        if (!tile || !tile.collides) {
          // No ground ahead, turn around
          this.flipX = !this.flipX;
        }
      }
    }
  }
}
