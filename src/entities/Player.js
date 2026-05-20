import Phaser from 'phaser';
import { audioSynth } from '../utils/AudioSynth.js';

/**
 * Player: The Cyborg Ninja "Zero"
 * Handles movement, wall clings, cyber-dashing, charging buster, Z-Saber combo attacks, and procedural visual rendering.
 */
export class Player extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y) {
    // We use the new robot idle sprite frame to initialize the sprite
    super(scene, x, y, 'robot_idle_right_1');
    
    scene.add.existing(this);
    scene.physics.add.existing(this);
    
    // Core stats
    this.maxHp = 100;
    this.hp = 100;
    this.maxShield = 50;
    this.shield = 0;
    this.isHurt = false;
    this.hurtTimer = 0;
    this.invulnerable = false;

    // Movement attributes
    this.moveSpeed = 180;
    this.jumpForce = 280;
    this.doubleJumpAvailable = true;
    this.isWallSliding = false;
    this.wallSlideSpeed = 60;
    this.lastWallSide = ''; // 'left' or 'right'

    // Cyber-dash state
    this.isDashing = false;
    this.dashSpeed = 360;
    this.dashDuration = 220; // ms
    this.dashCooldown = 450; // ms
    this.nextDashTime = 0;
    this.dashTimer = 0;
    this.dashAirUsed = false;

    // Combat state: Z-Saber Combo
    this.isAttacking = false;
    this.comboIndex = 0; // 0, 1, or 2
    this.comboWindow = 900; // ms
    this.attackDuration = 535; // ms (matching the 17-frame attack animation at 32 fps)
    this.attackTimer = 0;
    this.isAirSpinning = false;
    this.isDashSlashing = false;

    // Combat state: Cyber Buster
    this.isCharging = false;
    this.chargeTime = 0;
    this.maxChargeTime = 1200; // ms for full charge

    // Physics settings
    this.body.setGravityY(600);
    this.body.setCollideWorldBounds(true);
    
    // Scale and size collision box to center the 192x192 robot frame
    this.setScale(0.52);
    this.body.setSize(60, 110);
    this.body.setOffset(66, 55);

    // Setup input keys
    this.cursors = scene.input.keyboard.createCursorKeys();
    this.wasd = scene.input.keyboard.addKeys({
      up: Phaser.Input.Keyboard.KeyCodes.W,
      left: Phaser.Input.Keyboard.KeyCodes.A,
      down: Phaser.Input.Keyboard.KeyCodes.S,
      right: Phaser.Input.Keyboard.KeyCodes.D
    });
    this.keyDash = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT);
    this.keyDashC = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.C);
    this.keyAttackZ = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.Z);
    this.keyBusterX = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.X);

    // Track controller button history
    this.prevPadButtons = {};

    // Mouse control backups
    scene.input.on('pointerdown', (pointer) => {
      if (pointer.leftButtonDown()) {
        this.triggerAttack();
      }
    });

    // Procedural rendering graphics object
    this.visuals = scene.add.graphics();
    this.visuals.setDepth(2);

    // Flowing hair chain (Verlet-like simulation)
    // 6 segments, each following the player's head coordinate
    this.hairPoints = [];
    for (let i = 0; i < 6; i++) {
      this.hairPoints.push({ x: x - i * 8, y: y });
    }
    
    // Ghost dash after-images list
    this.afterImages = [];
    this.facingLeft = false;
  }

  /**
   * Perform a physical dash
   */
  startDash(time) {
    if (this.isDashing || time < this.nextDashTime || this.isHurt) return;
    if (!this.body.blocked.down && this.dashAirUsed) return; // limit to 1 air dash per jump

    this.isDashing = true;
    this.dashTimer = time + this.dashDuration;
    this.nextDashTime = time + this.dashDuration + this.dashCooldown;
    
    if (!this.body.blocked.down) {
      this.dashAirUsed = true;
      // Air dash suspends gravity
      this.body.setAllowGravity(false);
      this.body.velocity.y = 0;
    }

    // Determine dash direction
    let dir = this.facingLeft ? -1 : 1;
    if (this.cursors.left.isDown || this.wasd.left.isDown) dir = -1;
    if (this.cursors.right.isDown || this.wasd.right.isDown) dir = 1;
    this.facingLeft = dir < 0;

    this.setVelocityX(dir * this.dashSpeed);
    
    // Play sound
    audioSynth.playDash();

    // Spawn initial dust
    if (this.scene.particleManager) {
      this.scene.particleManager.createDashDust(this.x, this.y, this.facingLeft);
    }
  }

  /**
   * Z-Saber Combo trigger
   */
  triggerAttack() {
    if (this.isHurt || this.isWallSliding) return;
    const time = this.scene.time.now;

    // Interrupt current attack only if comboing forward
    if (this.isAttacking && time - this.lastAttackTime < this.attackDuration) return;

    // Check if we are dashing or in mid-air
    if (!this.body.blocked.down) {
      // Mid-air spin slash
      this.isAirSpinning = true;
      this.isAttacking = true;
      this.attackTimer = time + this.attackDuration * 1.5;
      audioSynth.playSlash();
      if (this.scene.particleManager) {
        this.scene.particleManager.createSaberSlash(this.x, this.y, this.facingLeft, 2);
      }
      this.performSaberOverlapCheck(36); // circle overlap check
      return;
    }

    if (this.isDashing) {
      // Dash Slash! Thrust saber forward
      this.isDashSlashing = true;
      this.isAttacking = true;
      this.attackTimer = time + this.attackDuration * 1.2;
      
      // Stop dash state, but keep momentum
      this.isDashing = false;
      this.body.setAllowGravity(true);
      this.setVelocityX((this.facingLeft ? -1 : 1) * this.dashSpeed * 0.8);
      
      audioSynth.playSlash();
      if (this.scene.particleManager) {
        this.scene.particleManager.createSaberSlash(this.x + (this.facingLeft ? -20 : 20), this.y, this.facingLeft, 0);
      }
      this.performSaberOverlapCheck(44);
      return;
    }

    // Ground 3-hit combo
    if (time - this.lastAttackTime < this.comboWindow) {
      this.comboIndex = (this.comboIndex + 1) % 3;
    } else {
      this.comboIndex = 0;
    }

    this.isAttacking = true;
    this.attackTimer = time + this.attackDuration;
    this.lastAttackTime = time;

    // Stop horizontal velocity on ground attacks for weight
    this.setVelocityX(0);

    // Play attack effects
    audioSynth.playSlash();
    if (this.scene.particleManager) {
      this.scene.particleManager.createSaberSlash(this.x + (this.facingLeft ? -16 : 16), this.y, this.facingLeft, this.comboIndex);
    }

    this.performSaberOverlapCheck(40);
  }

  /**
   * Check if Z-Saber slash overlaps and damages enemies
   */
  performSaberOverlapCheck(radius) {
    const enemies = this.scene.enemiesGroup;
    if (!enemies) return;

    // Attack zone centered relative to player
    const direction = this.facingLeft ? -1 : 1;
    
    // Slash offset: in front of player (or around player if air spin)
    const attackX = this.isAirSpinning ? this.x : this.x + (direction * 24);
    const attackY = this.y;

    enemies.getChildren().forEach((enemy) => {
      if (enemy.active && !enemy.isDead) {
        const dist = Phaser.Math.Distance.Between(attackX, attackY, enemy.x, enemy.y);
        // Cylinder check: horizontal and vertical proximity
        if (dist <= radius && Math.abs(attackY - enemy.y) < 40) {
          // Normal attack deals 6 damage, combo 3 deals 12, dash slash deals 9
          let dmg = 6;
          if (this.comboIndex === 2 && !this.isAirSpinning && !this.isDashSlashing) dmg = 12;
          if (this.isDashSlashing) dmg = 9;
          
          enemy.takeDamage(dmg, this.x);
          
          if (this.scene.particleManager) {
            this.scene.particleManager.createSaberImpact(enemy.x, enemy.y, this.facingLeft);
          }
        }
      }
    });

    // Check breakable urns too
    const urns = this.scene.breakablesGroup;
    if (urns) {
      urns.getChildren().forEach((urn) => {
        if (urn.active) {
          const dist = Phaser.Math.Distance.Between(attackX, attackY, urn.x, urn.y);
          if (dist <= radius) {
            urn.breakUrn();
          }
        }
      });
    }
  }

  /**
   * Fire Cyber Buster projectile
   */
  fireBuster(chargeVal) {
    const pGroup = this.scene.playerProjectiles;
    if (!pGroup) return;

    const spawnX = this.x + (this.facingLeft ? -16 : 16);
    const spawnY = this.y - 4;

    const proj = pGroup.get(spawnX, spawnY);
    if (proj) {
      proj.setActive(true);
      proj.setVisible(true);
      
      this.scene.physics.add.existing(proj);
      proj.body.setAllowGravity(false);

      const direction = this.facingLeft ? -1 : 1;
      const speed = 350;

      if (chargeVal >= 1.0) {
        // Charged shot (Massive sphere)
        proj.setTexture('charge_bullet');
        proj.body.setSize(32, 32);
        proj.body.setVelocity(direction * speed, 0);
        proj.isCharged = true;
        proj.damageValue = 35;
        proj.setScale(1.5);
        audioSynth.playChargedBuster();

        // Flashing tint
        proj.setTint(0x00f0ff);
        this.scene.tweens.add({
          targets: proj,
          angle: 360,
          duration: 500,
          repeat: -1
        });
      } else if (chargeVal >= 0.5) {
        // Semi-charged shot (medium size)
        proj.setTexture('bullet');
        proj.body.setSize(16, 16);
        proj.body.setVelocity(direction * speed * 1.1, 0);
        proj.isCharged = false;
        proj.damageValue = 18;
        proj.setScale(1.0);
        audioSynth.playBuster();
        proj.setTint(0x00ff88); // green-cyan
      } else {
        // Normal shot
        proj.setTexture('bullet');
        proj.body.setSize(8, 8);
        proj.body.setVelocity(direction * speed * 1.2, 0);
        proj.isCharged = false;
        proj.damageValue = 8;
        proj.setScale(0.6);
        audioSynth.playBuster();
        proj.setTint(0x00f0ff); // cyan
      }

      // Cleanup
      this.scene.time.delayedCall(1500, () => {
        if (proj.active) {
          proj.setActive(false);
          proj.setVisible(false);
          if (proj.body) proj.body.setVelocity(0, 0);
        }
      });
    }
  }

  /**
   * Take damage from an enemy or hazard
   */
  takeDamage(amount, sourceX, sourceType = 'unknown') {
    if (this.isHurt || this.invulnerable || this.hp <= 0) return;

    this.isHurt = true;
    this.invulnerable = true;
    this.hurtTimer = this.scene.time.now + 600; // 600ms stun/hurt time
    
    const prevHp = this.hp;
    const prevShield = this.shield;

    // Shield absorb logic
    if (this.shield > 0) {
      this.shield -= amount;
      if (this.shield < 0) {
        this.hp += this.shield; // subtract overflow from HP
        this.shield = 0;
      }
    } else {
      this.hp -= amount;
    }

    if (this.hp < 0) this.hp = 0;

    console.log(`%c[PLAYER HIT] Received ${amount} damage from [${sourceType}]. Shield: ${prevShield} -> ${this.shield} | HP: ${prevHp} -> ${this.hp}`, "color: #ff0055; font-weight: bold;");
    if (this.hp <= 0) {
      console.log(`%c[PLAYER DIED] Defeated by [${sourceType}]. Zero Protocol terminated. Re-initializing...`, "color: #ff0000; font-weight: bold; text-transform: uppercase;");
    }

    // Recoil knockback
    const recoilDir = this.x > sourceX ? 1 : -1;
    this.setVelocityX(recoilDir * 180);
    this.setVelocityY(-160);

    // Cancel charging and attacks
    this.isCharging = false;
    this.isAttacking = false;
    this.isAirSpinning = false;
    this.isDashSlashing = false;
    this.isDashing = false;
    this.body.setAllowGravity(true);
    audioSynth.stopCharge();

    // Play sounds & camera effect
    audioSynth.playHurt();
    this.scene.cameras.main.shake(150, 0.008);
    this.scene.cameras.main.flash(100, 255, 0, 60, 0.2); // flash red tint

    // Flash invulnerable effect
    let flash = false;
    const invulEvent = this.scene.time.addEvent({
      delay: 80,
      callback: () => {
        flash = !flash;
        this.visuals.setAlpha(flash ? 0.3 : 1.0);
      },
      repeat: 18 // lasts ~1.5s
    });

    this.scene.time.delayedCall(1500, () => {
      this.invulnerable = false;
      this.visuals.setAlpha(1.0);
      invulEvent.destroy();
    });
  }

  collectHealth(amount) {
    // Fill shield first if HP is full
    if (this.hp >= this.maxHp) {
      this.shield = Math.min(this.maxShield, this.shield + amount);
    } else {
      this.hp = Math.min(this.maxHp, this.hp + amount);
    }
    audioSynth.playPowerUp();
  }

  preUpdate(time, delta) {
    super.preUpdate(time, delta);

    // Get active gamepad reference using robust getter
    const pad = this.getActivePad();

    // Play animations based on state
    this.updateAnimations();

    // Handle hurt state countdown
    if (this.isHurt) {
      if (time > this.hurtTimer) {
        this.isHurt = false;
      }
      return; // Skip controls while hurt/stunned
    }

    // Handle Attack animations ending
    if (this.isAttacking && time > this.attackTimer) {
      this.isAttacking = false;
      this.isAirSpinning = false;
      this.isDashSlashing = false;
    }

    // Handle Dashing countdown
    if (this.isDashing) {
      // Spawn dash ghost trail every 40ms
      if (time % 40 < 16) {
        this.spawnAfterImage();
      }

      if (time > this.dashTimer) {
        this.isDashing = false;
        this.body.setAllowGravity(true);
        this.setVelocityX(this.body.velocity.x * 0.4); // retain small drag speed
      } else {
        // Keep dash speed constant
        this.setVelocityX((this.facingLeft ? -1 : 1) * this.dashSpeed);
        return; // skip other inputs while dashing
      }
    }

    // Ground reset variables
    if (this.body.blocked.down) {
      this.doubleJumpAvailable = true;
      this.dashAirUsed = false;
    }

    // Check Wall Slide
    this.checkWallSlide();

    // Movement Controls
    this.handleMovement(time);

    // Combat Controls
    this.handleCombat(time);

    // Save gamepad button states for the next frame
    this.prevPadButtons = {};
    if (pad) {
      pad.buttons.forEach((btn, index) => {
        this.prevPadButtons[index] = btn.pressed;
      });
    }
  }

  getActivePad() {
    let pad = null;
    if (this.scene.input.gamepad) {
      pad = this.scene.input.gamepad.getPad(0);
      if (!pad && this.scene.input.gamepad.pad1) {
        pad = this.scene.input.gamepad.pad1;
      }
      if (!pad && this.scene.input.gamepad.gamepads) {
        // Find first connected pad in list
        pad = this.scene.input.gamepad.gamepads.find(p => p && p.connected) || this.scene.input.gamepad.gamepads[0];
      }
    }
    return pad;
  }

  padJustDown(buttonIndex) {
    const pad = this.getActivePad();
    if (!pad || !pad.buttons[buttonIndex]) return false;
    const isPressed = pad.buttons[buttonIndex].pressed;
    const wasPressed = this.prevPadButtons && this.prevPadButtons[buttonIndex];
    return isPressed && !wasPressed;
  }

  checkWallSlide() {
    this.isWallSliding = false;
    
    if (!this.body.blocked.down && (this.body.blocked.left || this.body.blocked.right)) {
      // Sliding down only if moving downwards
      if (this.body.velocity.y > 0) {
        // Must hold towards the wall to cling
        const pad = this.getActivePad();
        const padLeft = pad && ((pad.buttons[14] && pad.buttons[14].pressed) || (pad.leftStick && pad.leftStick.x < -0.25));
        const padRight = pad && ((pad.buttons[15] && pad.buttons[15].pressed) || (pad.leftStick && pad.leftStick.x > 0.25));

        const holdingLeft = (this.cursors.left.isDown || this.wasd.left.isDown || padLeft);
        const holdingRight = (this.cursors.right.isDown || this.wasd.right.isDown || padRight);

        if ((this.body.blocked.left && holdingLeft) || (this.body.blocked.right && holdingRight)) {
          this.isWallSliding = true;
          this.doubleJumpAvailable = true; // resets double jump on wall cling!
          this.dashAirUsed = false;
          
          this.setVelocityY(this.wallSlideSpeed);
          
          // Face opposite of wall
          this.facingLeft = this.body.blocked.right;
          this.lastWallSide = this.body.blocked.left ? 'left' : 'right';
          
          // Spawn wall slide sparks periodically
          if (Math.random() < 0.25 && this.scene.particleManager) {
            this.scene.particleManager.createDashDust(this.x + (this.body.blocked.left ? -12 : 12), this.y, !this.body.blocked.left);
          }
        }
      }
    }
  }

  handleMovement(time) {
    const pad = this.getActivePad();
    const padUp = pad && ((pad.buttons[12] && pad.buttons[12].pressed) || (pad.leftStick && pad.leftStick.y < -0.25));
    const padJumpJustPressed = this.padJustDown(0); // A button

    // Wall Jump
    const wallJumpKeyPressed = this.cursors.up.isDown || 
                               Phaser.Input.Keyboard.JustDown(this.cursors.space) || 
                               Phaser.Input.Keyboard.JustDown(this.wasd.up) || 
                               padUp || 
                               padJumpJustPressed;

    if (wallJumpKeyPressed && this.isWallSliding) {
      const jumpDir = this.lastWallSide === 'left' ? 1 : -1;
      this.setVelocityX(jumpDir * this.moveSpeed * 1.3);
      this.setVelocityY(-this.jumpForce * 0.95);
      
      this.facingLeft = jumpDir < 0;
      this.isWallSliding = false;
      this.doubleJumpAvailable = true;
      audioSynth.playJump();
      return;
    }

    // Ground / Air Jump
    const jumpKeyPressed = Phaser.Input.Keyboard.JustDown(this.cursors.space) || 
                           Phaser.Input.Keyboard.JustDown(this.cursors.up) ||
                           Phaser.Input.Keyboard.JustDown(this.wasd.up) ||
                           padJumpJustPressed;
                           
    if (jumpKeyPressed) {
      if (this.body.blocked.down) {
        this.setVelocityY(-this.jumpForce);
        audioSynth.playJump();
      } else if (this.doubleJumpAvailable) {
        this.setVelocityY(-this.jumpForce * 0.9);
        this.doubleJumpAvailable = false;
        audioSynth.playJump();
         
        // Double jump flip rotation effect
        this.scene.tweens.add({
          targets: this,
          angle: this.facingLeft ? -360 : 360,
          duration: 350,
          onComplete: () => this.setAngle(0)
        });
      }
    }

    // Ground/Air Dash Trigger (B button or shoulder buttons/triggers)
    const padDashJustPressed = this.padJustDown(1) || this.padJustDown(5) || this.padJustDown(4) || this.padJustDown(7) || this.padJustDown(6);
    const dashKeyPressed = Phaser.Input.Keyboard.JustDown(this.keyDash) || 
                           Phaser.Input.Keyboard.JustDown(this.keyDashC) ||
                           padDashJustPressed;
    if (dashKeyPressed) {
      this.startDash(time);
      return;
    }

    // Left/Right Movement
    const padLeft = pad && ((pad.buttons[14] && pad.buttons[14].pressed) || (pad.leftStick && pad.leftStick.x < -0.25));
    const padRight = pad && ((pad.buttons[15] && pad.buttons[15].pressed) || (pad.leftStick && pad.leftStick.x > 0.25));

    let moveDir = 0;
    if (this.cursors.left.isDown || this.wasd.left.isDown || padLeft) {
      moveDir = -1;
      this.facingLeft = true;
    } else if (this.cursors.right.isDown || this.wasd.right.isDown || padRight) {
      moveDir = 1;
      this.facingLeft = false;
    }

    // Don't apply horizontal keyboard controls during heavy combat ground hits
    if (this.isAttacking && this.body.blocked.down && !this.isDashSlashing) {
      this.setVelocityX(0);
    } else if (!this.isWallSliding) {
      // Normal run speeds
      this.setVelocityX(moveDir * this.moveSpeed);
    }
  }

  handleCombat(time) {
    const pad = this.getActivePad();
    const padAttackJustPressed = this.padJustDown(2); // X button
    
    // Z-Saber Slash key
    if (Phaser.Input.Keyboard.JustDown(this.keyAttackZ) || padAttackJustPressed) {
      this.triggerAttack();
    }

    // Cyber Buster charging logic
    const padBusterDown = pad && pad.buttons[3] && pad.buttons[3].pressed; // Y button
    if (this.keyBusterX.isDown || padBusterDown) {
      if (!this.isCharging) {
        this.isCharging = true;
        this.chargeTime = 0;
        audioSynth.startCharge();
      } else {
        this.chargeTime += this.scene.game.loop.delta;
        const progress = Math.min(1.0, this.chargeTime / this.maxChargeTime);
        audioSynth.updateCharge(progress);

        // Spawn charging particles collapsing into the player
        if (Math.random() < 0.25 && this.scene.particleManager) {
          this.scene.particleManager.createChargeParticle(this, progress);
        }
      }
    } else if (this.isCharging) {
      // Released charge shot!
      const progress = Math.min(1.0, this.chargeTime / this.maxChargeTime);
      this.fireBuster(progress);
      
      this.isCharging = false;
      this.chargeTime = 0;
      audioSynth.stopCharge();
    }
  }

  updateAnimations() {
    // Stop Phaser from double-flipping textures because we play explicit left/right animation assets
    this._flipX = false;
    this.updateDisplayOrigin();

    // If hurt/stunned, draw red tint
    if (this.isHurt) {
      this.setTint(0xff0000);
    } else {
      this.clearTint();
    }

    // Apply flash tint when charging buster
    if (this.isCharging) {
      const flashPct = Math.min(1.0, this.chargeTime / this.maxChargeTime);
      const flashColor = Phaser.Display.Color.Interpolate.ColorWithColor(
        Phaser.Display.Color.HexStringToColor('#ffffff'),
        Phaser.Display.Color.HexStringToColor('#ff003c'),
        100,
        Math.floor(flashPct * 100)
      );
      this.setTint(flashColor.color);
    }

    const animKey = this.facingLeft ? 'left' : 'right';

    // If the attack state is finished but the animation is still playing, let it finish before going back to idle/walk
    if (!this.isAttacking && this.anims.isPlaying && this.anims.currentAnim && this.anims.currentAnim.key.startsWith('robot_attack_')) {
      if (this.anims.currentFrame && !this.anims.currentFrame.isLast) {
        return;
      }
    }

    if (this.isAttacking) {
      this.play(`robot_attack_${animKey}`, true);
    } else if (!this.body.blocked.down) {
      // In air: show walk frame as jump
      this.play(`robot_walk_${animKey}`, true);
    } else if (Math.abs(this.body.velocity.x) > 10) {
      // Running
      this.play(`robot_walk_${animKey}`, true);
    } else {
      // Idle
      this.play(`robot_idle_${animKey}`, true);
    }
  }

  spawnAfterImage() {
    const animKey = this.facingLeft ? 'left' : 'right';
    let frameNum = 1;
    if (this.anims.isPlaying && this.anims.currentFrame) {
      // Extract frame index if playing, otherwise default to 1
      const match = this.anims.currentFrame.textureKey.match(/\d+$/);
      if (match) {
        frameNum = parseInt(match[0]);
      }
    }
    
    // Choose correct prefix depending on playing animation state
    let baseKey = `robot_walk_${animKey}_${frameNum}`;
    if (this.isAttacking) {
      baseKey = `robot_attack_${animKey}_${frameNum}`;
    } else if (Math.abs(this.body.velocity.x) <= 10 && this.body.blocked.down) {
      baseKey = `robot_idle_${animKey}_${frameNum}`;
    }
    
    const ghost = this.scene.add.sprite(this.x, this.y, baseKey);
    ghost.setScale(this.scaleX, this.scaleY);
    ghost.setAlpha(0.6);
    ghost.setDepth(this.depth - 1);
    ghost.setTint(0x00f0ff);
    
    this.scene.tweens.add({
      targets: ghost,
      alpha: 0,
      duration: 300,
      onComplete: () => {
        ghost.destroy();
      }
    });
  }

  destroy() {
    if (this.visuals) {
      this.visuals.destroy();
    }
    super.destroy();
  }
}
