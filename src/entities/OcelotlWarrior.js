import Phaser from 'phaser';
import { Enemy } from './Enemy.js';

/**
 * OcelotlWarrior: A fast, agile jaguar-demon that chases and pounces on the player.
 */
export class OcelotlWarrior extends Enemy {
  constructor(scene, x, y) {
    super(scene, x, y, 'ocelotl', {
      maxHp: 12,
      damageValue: 15,
      scoreValue: 200
    });

    this.setSize(32, 24);
    this.setOffset(0, 8);

    // AI configurations
    this.patrolSpeed = 60;
    this.chaseSpeed = 140;
    this.pounceCooldown = 2500; // ms
    this.nextPounceTime = 0;
    
    // Set physics gravity
    this.body.setGravityY(600);
  }

  preUpdate(time, delta) {
    super.preUpdate(time, delta);
    if (this.isDead) return;

    const player = this.scene.player;
    if (!player) return;

    const dist = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);
    const sameLevel = Math.abs(this.y - player.y) < 64;

    // AI Decision loop
    if (dist < 220 && !this.isHurt) {
      // Look at player
      this.flipX = player.x < this.x;
      const chaseDirection = this.flipX ? -1 : 1;

      // Pounce attack if grounded, close, and off cooldown
      if (this.body.blocked.down && time > this.nextPounceTime && dist < 150) {
        this.pounce(chaseDirection, time);
      } else if (this.body.blocked.down) {
        // Chase player on ground
        this.setVelocityX(chaseDirection * this.chaseSpeed);
        
        // Face player
        this.setFlipX(player.x < this.x);
      }
    } else {
      // Normal platform patrol
      this.patrol(this.patrolSpeed, true);
    }
  }

  pounce(direction, time) {
    this.nextPounceTime = time + this.pounceCooldown;
    
    // Jump high and forward
    this.setVelocityY(-250);
    this.setVelocityX(direction * this.chaseSpeed * 1.6);
    
    // Brief visual squash/stretch
    this.setScale(1.2, 0.8);
    this.scene.time.delayedCall(150, () => {
      if (!this.isDead) this.setScale(1, 1);
    });

    // Claw slash effect
    this.scene.time.delayedCall(200, () => {
      if (this.isDead) return;
      
      // Draw temporary blood claw swipe overlay
      const claw = this.scene.add.graphics();
      claw.setDepth(2);
      claw.lineStyle(2, 0xff003c, 0.8);
      claw.beginPath();
      
      const startX = this.x + (direction * 16);
      const startY = this.y;
      
      claw.moveTo(startX, startY - 12);
      claw.lineTo(startX + (direction * 10), startY + 12);
      claw.moveTo(startX - 4, startY - 8);
      claw.lineTo(startX - 4 + (direction * 10), startY + 16);
      claw.strokePath();

      this.scene.tweens.add({
        targets: claw,
        alpha: 0,
        duration: 100,
        onComplete: () => claw.destroy()
      });
    });
  }
}
