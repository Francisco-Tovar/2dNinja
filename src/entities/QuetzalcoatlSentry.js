import Phaser from 'phaser';
import { Enemy } from './Enemy.js';
import { audioSynth } from '../utils/AudioSynth.js';

/**
 * QuetzalcoatlSentry: A heavy obsidian shield golem. Blocks attacks from the front and slams the ground.
 */
export class QuetzalcoatlSentry extends Enemy {
  constructor(scene, x, y) {
    super(scene, x, y, 'sentry', {
      maxHp: 20,
      damageValue: 20,
      scoreValue: 400,
      knockbackForce: 60 // heavy, barely knocked back
    });

    this.setSize(36, 48);
    this.setOffset(6, 0);

    // AI configurations
    this.patrolSpeed = 30;
    this.isAttacking = false;
    this.nextAttackTime = 0;
    this.attackCooldown = 3500; // ms
    this.isPreparingAttack = false;

    this.body.setGravityY(600);
  }

  /**
   * Override damage: Block frontal attacks unless preparing to slam
   */
  takeDamage(amount, sourceX) {
    if (this.isDead) return;

    // flipX = true: Facing LEFT (shield is left). Attack from LEFT (sourceX < x) is blocked.
    // flipX = false: Facing RIGHT (shield is right). Attack from RIGHT (sourceX > x) is blocked.
    const isFront = (this.flipX && sourceX < this.x) || (!this.flipX && sourceX > this.x);

    if (isFront && !this.isPreparingAttack) {
      // Spark block animation
      if (this.scene.particleManager) {
        // Cyan sparks but smaller/compressed to look like shield sparks
        this.scene.particleManager.createHitSparks(this.x + (this.flipX ? -16 : 16), this.y, false);
      }
      
      // Metallic clink sound (play normal hit but higher pitch or short buster pitch)
      audioSynth.playBuster();
      
      // Visual feedback: brief slide back
      this.setVelocityX(this.flipX ? 20 : -20);
      
      // Popup "BLOCK" or shield flash
      this.setTint(0x777777);
      this.scene.time.delayedCall(100, () => this.clearTint());
      return;
    }

    // Normal damage
    super.takeDamage(amount, sourceX);
  }

  preUpdate(time, delta) {
    super.preUpdate(time, delta);
    if (this.isDead) return;

    const player = this.scene.player;
    if (!player) return;

    const dist = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);

    if (this.isAttacking || this.isPreparingAttack) {
      // Keep velocity 0 during attack animation
      if (!this.isHurt) this.setVelocityX(0);
      return;
    }

    if (dist < 180 && time > this.nextAttackTime) {
      // Trigger slam attack
      this.flipX = player.x < this.x; // Face player
      this.prepareSlam(time);
    } else {
      // Patrol slowly
      this.patrol(this.patrolSpeed, true);
    }
  }

  prepareSlam(time) {
    this.isPreparingAttack = true;
    this.nextAttackTime = time + this.attackCooldown;
    
    // Stop moving
    this.setVelocityX(0);

    // Flashing red warn tint
    let flashCount = 0;
    const flashTimer = this.scene.time.addEvent({
      delay: 100,
      callback: () => {
        if (this.isDead) {
          flashTimer.destroy();
          return;
        }
        if (flashCount % 2 === 0) {
          this.setTint(0xff0000);
        } else {
          this.clearTint();
        }
        flashCount++;
        if (flashCount >= 6) {
          flashTimer.destroy();
          this.clearTint();
          this.executeSlam();
        }
      },
      loop: true
    });
  }

  executeSlam() {
    if (this.isDead) return;
    this.isPreparingAttack = false;
    this.isAttacking = true;

    // Slam stretch down, then snap up
    this.setScale(1.1, 0.7);
    
    this.scene.time.delayedCall(150, () => {
      if (this.isDead) return;
      this.setScale(1, 1);
      
      // Screen shake on slam impact
      this.scene.cameras.main.shake(120, 0.006);
      
      // Play heavy impact sound
      audioSynth.playExplosion();

      // Spawn shockwave along ground
      const direction = this.flipX ? -1 : 1;
      this.spawnShockwave(direction);

      this.scene.time.delayedCall(400, () => {
        this.isAttacking = false;
      });
    });
  }

  spawnShockwave(direction) {
    const shockwaves = this.scene.enemyProjectiles;
    if (!shockwaves) return;

    const wave = shockwaves.get(this.x + (direction * 20), this.y + 16);
    if (wave) {
      wave.setActive(true);
      wave.setVisible(true);
      wave.setTexture('shockwave');
      
      this.scene.physics.add.existing(wave);
      wave.body.setAllowGravity(false);
      wave.body.setSize(20, 16);
      
      // Set moving speed
      const waveSpeed = 220;
      wave.body.setVelocity(direction * waveSpeed, 0);

      // Flips the sprite to face moving direction
      wave.setFlipX(direction < 0);

      // Spawn dust trail
      const particleTimer = this.scene.time.addEvent({
        delay: 60,
        callback: () => {
          if (!wave.active || !wave.body) {
            particleTimer.destroy();
            return;
          }
          if (this.scene.particleManager) {
            this.scene.particleManager.createDashDust(wave.x, wave.y, direction < 0);
          }
        },
        loop: true
      });

      // Cleanup
      this.scene.time.delayedCall(1800, () => {
        wave.setActive(false);
        wave.setVisible(false);
        if (wave.body) wave.body.setVelocity(0, 0);
        particleTimer.destroy();
      });
    }
  }
}
