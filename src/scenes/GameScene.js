import Phaser from 'phaser';
import { Player } from '../entities/Player.js';
import { CamazotzMinion } from '../entities/CamazotzMinion.js';
import { OcelotlWarrior } from '../entities/OcelotlWarrior.js';
import { QuetzalcoatlSentry } from '../entities/QuetzalcoatlSentry.js';
import { ParticleManager } from '../utils/ParticleManager.js';
import { audioSynth } from '../utils/AudioSynth.js';

const TILE_SOLID = 0;
const TILE_FILL = 1;
const TILE_PLATFORM = 4;
const TILE_SPIKE = 12;

/**
 * GameScene: Core gameplay scene. Generates the stage, handles physics, collisions, and state flows.
 */
export class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  create() {
    // 1. Level Dimensions
    this.mapCols = 160;
    this.mapRows = 24;
    this.tileWidth = 32;
    this.tileHeight = 32;
    this.levelWidth = this.mapCols * this.tileWidth;   // 5120px
    this.levelHeight = this.mapRows * this.tileHeight; // 768px

    // 2. Setup Camera Boundaries
    this.physics.world.setBounds(0, 0, this.levelWidth, this.levelHeight);
    this.cameras.main.setBounds(0, 0, this.levelWidth, this.levelHeight);
    this.cameras.main.fadeIn(400, 0, 0, 0);

    // 3. Initialize Parallax Backgrounds
    const screenW = this.cameras.main.width;
    const screenH = this.cameras.main.height;

    // Deep apocalyptic sky (static)
    this.bgSky = this.add.image(screenW / 2, screenH / 2, 'bg_sky')
      .setDisplaySize(screenW, screenH)
      .setScrollFactor(0);

    // Far ruins parallax (now natively matching 1024x576)
    this.bgRuinsFar = this.add.tileSprite(0, 0, screenW, screenH, 'bg_ruins_far')
      .setOrigin(0)
      .setScrollFactor(0);

    // Mid jungle parallax (dynamically scaled to fit screen height perfectly)
    const jungleFrame = this.textures.get('bg_jungle_mid').get();
    const jungleScale = screenH / jungleFrame.height;
    this.bgJungleMid = this.add.tileSprite(0, 0, screenW, screenH, 'bg_jungle_mid')
      .setOrigin(0)
      .setScrollFactor(0);
    this.bgJungleMid.setTileScale(jungleScale, jungleScale);

    // 4. Initialize VFX and Audio
    this.particleManager = new ParticleManager(this);
    audioSynth.init();

    // 5. Physics Groups
    this.enemiesGroup = this.physics.add.group({ runChildUpdate: true });
    this.playerProjectiles = this.physics.add.group();
    this.enemyProjectiles = this.physics.add.group();
    this.dropsGroup = this.physics.add.group();
    this.breakablesGroup = this.physics.add.group();
    this.checkpointsGroup = this.physics.add.staticGroup();
    this.movingPlatforms = this.physics.add.group({
      allowGravity: false,
      immovable: true
    });

    // 6. Generate Level Map Tiles
    this.generateProceduralLevel();

    // 7. Instantiate Player Zero
    // Checkpoint respawn variables
    this.checkpointX = 120;
    this.checkpointY = 500;
    this.player = new Player(this, this.checkpointX, this.checkpointY);

    // 8. Place Entities and Interactive Props
    this.populateEntities();

    // 9. Camera Follow Player
    this.cameras.main.startFollow(this.player, true, 0.08, 0.08);

    // 10. Collision Systems
    // Player and Enemies collide with Solid Ground Layer
    this.physics.add.collider(this.player, this.terrainLayer);
    this.physics.add.collider(this.enemiesGroup, this.terrainLayer);
    
    // Physics colliders for drops on ground
    this.physics.add.collider(this.dropsGroup, this.terrainLayer);
    this.physics.add.collider(this.breakablesGroup, this.terrainLayer);

    // Player and Enemies collide with Moving Platforms
    this.physics.add.collider(this.player, this.movingPlatforms);
    this.physics.add.collider(this.enemiesGroup, this.movingPlatforms);

    // Player collects Cyber Drops
    this.physics.add.overlap(this.player, this.dropsGroup, this.handleCollectDrop, null, this);

    // Player Projectiles hit solid terrain
    this.physics.add.collider(this.playerProjectiles, this.terrainLayer, (proj) => {
      this.particleManager.createEnergyBombEffect(proj.x, proj.y);
      proj.setActive(false);
      proj.setVisible(false);
      proj.body.setVelocity(0, 0);
    });

    // Player Projectiles hit enemies
    this.physics.add.overlap(this.playerProjectiles, this.enemiesGroup, this.handlePlayerShootHit, null, this);

    // Enemy projectiles hit player
    this.physics.add.overlap(this.player, this.enemyProjectiles, this.handleEnemyShootHit, null, this);

    // Enemy projectiles hit terrain
    this.physics.add.collider(this.enemyProjectiles, this.terrainLayer, (proj) => {
      proj.setActive(false);
      proj.setVisible(false);
      proj.body.setVelocity(0, 0);
    });

    // Player touches checkpoints
    this.physics.add.overlap(this.player, this.checkpointsGroup, this.handleActivateCheckpoint, null, this);

    // Player overlap with hazard spikes (only triggers if the tile is actually TILE_SPIKE)
    this.physics.add.overlap(this.player, this.spikesLayer, this.handleHitSpikes, (player, tile) => {
      return tile && tile.index === TILE_SPIKE;
    }, this);

    // Player touches exit portal
    this.physics.add.overlap(this.player, this.exitPortal, this.handleVictoryTrigger, null, this);

    // Enemy contact damage
    this.physics.add.overlap(this.player, this.enemiesGroup, (p, enemy) => {
      if (!enemy.isDead) {
        this.player.takeDamage(enemy.damageValue, enemy.x, enemy.constructor.name);
      }
    }, null, this);

    // 11. Boot overlay HUD
    this.scene.launch('HUDScene');
    this.hud = this.scene.get('HUDScene');
  }

  /**
   * Procedural Level Generation
   */
  generateProceduralLevel() {
    // Make blank tilemap
    this.map = this.make.tilemap({
      tileWidth: this.tileWidth,
      tileHeight: this.tileHeight,
      width: this.mapCols,
      height: this.mapRows
    });

    // Add generated texture as tileset
    const tileset = this.map.addTilesetImage('tileset_img', 'tileset_img', 32, 32);

    // Create blank layers
    this.terrainLayer = this.map.createBlankLayer('terrain', tileset);
    this.spikesLayer = this.map.createBlankLayer('spikes', tileset);

    // Assemble level layouts column-by-column
    for (let x = 0; x < this.mapCols; x++) {
      // 1. Default ground floor (row 21 to 23)
      let groundHeight = 20; // y index where solid starts

      // Create pits (empty space with spikes at bottom)
      const isPit1 = x >= 30 && x <= 36;
      const isPit2 = x >= 65 && x <= 72;
      const isPit3 = x >= 100 && x <= 118; // Massive cyber blood river pit

      if (isPit1 || isPit2 || isPit3) {
        // Lay spikes at the bottom floor
        for (let y = 22; y < 24; y++) {
          this.spikesLayer.putTileAt(TILE_SPIKE, x, y);
        }
      } else {
        // Normal solid ground (Surface gets TILE_SOLID, deeper rows get TILE_FILL)
        for (let y = groundHeight; y < 24; y++) {
          if (y === groundHeight) {
            this.terrainLayer.putTileAt(TILE_SOLID, x, y);
          } else {
            this.terrainLayer.putTileAt(TILE_FILL, x, y);
          }
        }
      }

      // 2. Structures, Walls, and Ledges
      // Wall climbing challenge 1 (vertical barrier: top surface gets TILE_SOLID, rest gets TILE_FILL)
      if (x === 48) {
        for (let y = 10; y < 20; y++) {
          if (y === 10) {
            this.terrainLayer.putTileAt(TILE_SOLID, x, y);
          } else {
            this.terrainLayer.putTileAt(TILE_FILL, x, y);
          }
        }
      }

      // Cliff wall challenge 2 (top edge gets TILE_SOLID, rest gets TILE_FILL)
      if (x === 86) {
        for (let y = 6; y < 20; y++) {
          if (y === 6) {
            this.terrainLayer.putTileAt(TILE_SOLID, x, y);
          } else {
            this.terrainLayer.putTileAt(TILE_FILL, x, y);
          }
        }
      }

      // Platforms along the way
      // Platform 1 (above first pit)
      if (x >= 31 && x <= 35 && x % 2 === 1) {
        this.terrainLayer.putTileAt(TILE_PLATFORM, x, 14);
      }

      // High platform ledge at wall 1
      if (x >= 43 && x <= 47) {
        this.terrainLayer.putTileAt(TILE_PLATFORM, x, 11);
      }

      // Tunnel corridor after wall 1
      if (x >= 52 && x <= 64) {
        // Ceiling
        this.terrainLayer.putTileAt(TILE_SOLID, x, 13);
      }

      // Ledges above second pit
      if (x >= 66 && x <= 71) {
        if (x === 67 || x === 70) {
          this.terrainLayer.putTileAt(TILE_PLATFORM, x, 15);
        }
      }

      // Upper platform section
      if (x >= 76 && x <= 85) {
        this.terrainLayer.putTileAt(TILE_PLATFORM, x, 12);
        // Breakable containers on top
        if (x === 80 || x === 83) {
          // Placeholder for placing breakable clay urns
        }
      }

      // Cliff wall 2 ledges
      if (x >= 87 && x <= 95) {
        this.terrainLayer.putTileAt(TILE_PLATFORM, x, 9);
      }
      
      // Boss arena gates at the end (top edge gets TILE_SOLID, rest gets TILE_FILL)
      if (x === 145) {
        for (let y = 10; y < 20; y++) {
          if (y === 10) {
            this.terrainLayer.putTileAt(TILE_SOLID, x, y);
          } else {
            this.terrainLayer.putTileAt(TILE_FILL, x, y);
          }
        }
      }
    }

    // Set collisions
    this.terrainLayer.setCollisionByExclusion([-1]);
    this.spikesLayer.setCollisionByExclusion([-1]);
  }

  /**
   * Spawn entities, props, moving platforms
   */
  populateEntities() {
    const TILE_URN = 'urn';

    // 1. Moving platforms across the third massive pit (columns 100-118)
    const plat1 = this.movingPlatforms.create(3250, 480, 'tileset_img');
    plat1.setCrop(128, 128, 96, 32); // crop to make it look like a sleek platform
    plat1.setSize(96, 24);
    plat1.body.setFriction(1, 0);
    plat1.direction = 1;
    plat1.startX = 3250;
    plat1.range = 160;

    const plat2 = this.movingPlatforms.create(3680, 520, 'tileset_img');
    plat2.setCrop(128, 128, 96, 32);
    plat2.setSize(96, 24);
    plat2.body.setFriction(1, 0);
    plat2.direction = -1;
    plat2.startY = 520;
    plat2.rangeY = 120; // Moves vertically!

    // 2. Spawn Checkpoint Totems
    this.checkpointsGroup.create(2000, 608, 'totem_deactive'); // Checkpoint 1
    this.checkpointsGroup.create(4300, 608, 'totem_deactive'); // Checkpoint 2

    // 3. Spawn Breakable Urns (clay pots)
    const urnCoords = [
      { x: 800, y: 600 },
      { x: 1480, y: 380 },
      { x: 2600, y: 350 },
      { x: 3000, y: 550 },
      { x: 4200, y: 250 },
      { x: 4500, y: 600 }
    ];
    urnCoords.forEach((coord) => {
      const urn = this.breakablesGroup.create(coord.x, coord.y, 'urn');
      urn.body.setGravityY(400);
      urn.body.setBounceY(0.1);
      urn.body.setCollideWorldBounds(true);
      
      // Add custom breaking method to urn sprite
      urn.breakUrn = () => {
        audioSynth.playExplosion();
        this.particleManager.createDemonicExplosion(urn.x, urn.y, 0.6);
        
        // Spawn capsule drop inside
        const hpDrop = this.dropsGroup.create(urn.x, urn.y - 8, 'cyber_drop');
        hpDrop.body.setGravityY(400);
        hpDrop.body.setBounceY(0.4);
        hpDrop.body.setCollideWorldBounds(true);
        hpDrop.setTint(0x00f0ff);
        
        urn.destroy();
      };
    });

    // 4. Place Exit Portal Ring at the very end
    this.exitPortal = this.physics.add.sprite(5000, 600, 'portal');
    this.exitPortal.body.setAllowGravity(false);
    this.exitPortal.setSize(24, 60);

    // Spin the portal swirls
    this.tweens.add({
      targets: this.exitPortal,
      angle: 360,
      duration: 3500,
      repeat: -1
    });

    // 5. Populate Demons
    // Camazotz flying demons
    const batSpawns = [
      { x: 1100, y: 400 },
      { x: 1550, y: 350 },
      { x: 2200, y: 420 },
      { x: 2450, y: 320 },
      { x: 3350, y: 350 },
      { x: 3550, y: 320 }
    ];
    batSpawns.forEach((pos) => {
      const bat = new CamazotzMinion(this, pos.x, pos.y);
      this.enemiesGroup.add(bat);
    });

    // Ocelotl jaguar demons
    const jaguarSpawns = [
      { x: 750, y: 600 },
      { x: 1300, y: 600 },
      { x: 1800, y: 300 },
      { x: 2800, y: 600 },
      { x: 4100, y: 600 },
      { x: 4700, y: 600 }
    ];
    jaguarSpawns.forEach((pos) => {
      const jag = new OcelotlWarrior(this, pos.x, pos.y);
      this.enemiesGroup.add(jag);
    });

    // Quetzalcoatl sentry shield golems
    const sentrySpawns = [
      { x: 1650, y: 550 },
      { x: 2700, y: 550 },
      { x: 4400, y: 550 },
      { x: 4850, y: 550 } // mini-boss defender gate guard
    ];
    sentrySpawns.forEach((pos) => {
      const sentry = new QuetzalcoatlSentry(this, pos.x, pos.y);
      this.enemiesGroup.add(sentry);
    });
  }

  /**
   * Handle overlap collections (HP cylinders)
   */
  handleCollectDrop(player, drop) {
    drop.destroy();
    // Restores 15 hp or shields
    player.collectHealth(15);
  }

  handlePlayerShootHit(bullet, enemy) {
    if (!bullet.active || enemy.isDead) return;

    // Bullet stats
    const dmg = bullet.damageValue || 8;
    enemy.takeDamage(dmg, bullet.x);

    // Spawn energy bomb impact visual
    this.particleManager.createEnergyBombEffect(bullet.x, bullet.y);

    // Disable bullets that are not highly charged/piercing
    if (!bullet.isCharged) {
      bullet.setActive(false);
      bullet.setVisible(false);
      bullet.body.setVelocity(0, 0);
    }
  }

  /**
   * Enemy fireballs/shockwaves hit Player
   */
  handleEnemyShootHit(player, bullet) {
    if (!bullet.active) return;
    
    const projectileType = bullet.texture.key === 'demon_fireball' ? 'Camazotz Fireball' : 'Sentry Shockwave';
    player.takeDamage(10, bullet.x, projectileType);
    
    // Destroy fireball
    bullet.setActive(false);
    bullet.setVisible(false);
    bullet.body.setVelocity(0, 0);
  }

  /**
   * Activate Checkpoint totems
   */
  handleActivateCheckpoint(player, totem) {
    if (totem.texture.key === 'totem_deactive') {
      totem.setTexture('totem_active');
      
      // Update check coords
      this.checkpointX = totem.x;
      this.checkpointY = totem.y - 16;
      
      audioSynth.playPowerUp();
      
      // Flash totem white briefly
      totem.setTintFill(0xffffff);
      this.time.delayedCall(150, () => totem.clearTint());

      // Splash particles
      this.particleManager.createHitSparks(totem.x, totem.y - 16, true);
    }
  }

  /**
   * Hazard spikes collision: sends player to check coords
   */
  handleHitSpikes(player, spikeTile) {
    if (player.invulnerable) return;
    if (!spikeTile || spikeTile.index !== TILE_SPIKE) return;

    player.takeDamage(20, player.x, 'Hazard Spikes');
    
    // Stun and respawn at checkpoint after brief delay
    this.time.delayedCall(400, () => {
      if (player.hp > 0) {
        player.setPosition(this.checkpointX, this.checkpointY);
        player.setVelocity(0, 0);
        
        // Brief camera flash on respawn
        this.cameras.main.flash(200, 0, 240, 255);
      }
    });
  }

  /**
   * Level Complete Gate Overlap
   */
  handleVictoryTrigger(player, portal) {
    // Disable inputs
    player.setVelocity(0, 0);
    player.body.setEnable(false);
    player.invulnerable = true;

    audioSynth.playPowerUp();
    this.cameras.main.flash(400, 255, 255, 255);
    
    // Clean HUD
    this.scene.stop('HUDScene');

    this.tweens.add({
      targets: player,
      alpha: 0,
      scaleX: 0.1,
      scaleY: 0.1,
      angle: 720,
      duration: 1000,
      onComplete: () => {
        this.scene.start('GameOverScene', {
          victory: true,
          score: this.hud.score,
          essence: this.hud.essence
        });
      }
    });
  }

  update(time, delta) {
    // 1. Parallax background updates based on Camera Scroll
    const camX = this.cameras.main.scrollX;
    if (this.bgRuinsFar) {
      this.bgRuinsFar.tilePositionX = camX * 0.18;
    }
    if (this.bgJungleMid) {
      this.bgJungleMid.tilePositionX = camX * 0.45;
    }

    // 2. Check game over triggers
    if (this.player && this.player.hp <= 0 && !this.player.isDead) {
      this.handleDefeatSequence();
    }

    // 3. Process Kinematic Moving Platforms Horizontal & Vertical
    this.movingPlatforms.getChildren().forEach((plat) => {
      if (plat.startX) {
        // Horizontal slider
        if (plat.direction === 1 && plat.x >= plat.startX + plat.range) {
          plat.direction = -1;
        } else if (plat.direction === -1 && plat.x <= plat.startX) {
          plat.direction = 1;
        }
        plat.body.setVelocityX(plat.direction * 80);
      } else if (plat.startY) {
        // Vertical slider
        if (plat.direction === 1 && plat.y >= plat.startY + plat.rangeY) {
          plat.direction = -1;
        } else if (plat.direction === -1 && plat.y <= plat.startY) {
          plat.direction = 1;
        }
        plat.body.setVelocityY(plat.direction * 60);
      }
    });
  }

  handleDefeatSequence() {
    this.player.isDead = true;
    this.player.setVelocity(0, 0);
    this.player.body.setEnable(false);

    audioSynth.playExplosion();
    this.particleManager.createDemonicExplosion(this.player.x, this.player.y, 1.8);
    this.cameras.main.shake(400, 0.015);

    // Stop HUD scene
    this.scene.stop('HUDScene');

    this.time.delayedCall(1200, () => {
      this.cameras.main.fadeOut(600, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        this.scene.start('GameOverScene', {
          victory: false,
          score: this.hud.score,
          essence: this.hud.essence
        });
      });
    });
  }
}
