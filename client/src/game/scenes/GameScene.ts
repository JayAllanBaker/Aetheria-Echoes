import Phaser from 'phaser';
import { useGameStore } from '../../store/gameStore';

// Custom Bullet Class for consistent behavior
class Bullet extends Phaser.Physics.Arcade.Image {
    constructor(scene: Phaser.Scene, x: number, y: number) {
        super(scene, x, y, 'projectile');
    }

    fire(x: number, y: number, angle: number) {
        if (!this.body) return;
        this.body.reset(x, y);
        this.setActive(true);
        this.setVisible(true);
        this.setScale(0.15);
        this.setBlendMode(Phaser.BlendModes.ADD);
        
        // Shrink hitbox for precision (pass through small gaps)
        this.setBodySize(this.width * 0.4, this.height * 0.4);

        const speed = 700;
        this.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
        this.setRotation(angle + Math.PI/2);
        
        // Consistent Range: Destroy after 0.8 seconds (approx 560px range)
        this.scene.time.delayedCall(800, () => {
            if (this.active) this.destroy();
        });
    }
}

export class GameScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private background!: Phaser.GameObjects.TileSprite;
  private backgroundStars!: Phaser.GameObjects.TileSprite;
  
  private enemies!: Phaser.Physics.Arcade.Group;
  private enemyProjectiles!: Phaser.Physics.Arcade.Group;
  private obstacles!: Phaser.Physics.Arcade.StaticGroup;
  private bullets!: Phaser.Physics.Arcade.Group;
  private damageTexts!: Phaser.GameObjects.Group;
  
  private lastFired = 0;
  private isPaused = false;
  private lastDash = 0;
  private dashCooldown = 2000;
  private lastAbility = 0;
  private abilityCooldown = 5000;

  // Joystick variables
  private joystickBase!: Phaser.GameObjects.Arc;
  private joystickThumb!: Phaser.GameObjects.Arc;
  private joyStickPointerId: number | null = null;
  private joyStickOrigin: Phaser.Math.Vector2 = new Phaser.Math.Vector2();
  private joyStickVector: Phaser.Math.Vector2 = new Phaser.Math.Vector2();

  // FX
  private playerEmitter!: Phaser.GameObjects.Particles.ParticleEmitter;
  private killCount = 0;

  constructor() {
    super('GameScene');
  }

  create() {
    this.isPaused = false;

    // --- Background (Parallax & Lighting) ---
    // Enable Lights for this scene
    this.lights.enable();
    this.lights.setAmbientColor(0x808080); // Dim ambient light

    // Layer 1: Deep Void with Normal Map
    this.background = this.add.tileSprite(0, 0, this.scale.width, this.scale.height, 'bg-normal');
    this.background.setOrigin(0.5, 0.5);
    this.background.setScrollFactor(0); 
    this.background.setAlpha(0.6); 
    this.background.setPipeline('Light2D'); // Apply lighting pipeline

    // Layer 1.5: Floor Decals (Runes/Vents)
    this.spawnDecals();

    // Layer 2: Stars (faster)
    this.backgroundStars = this.add.tileSprite(0, 0, this.scale.width, this.scale.height, 'star');
    this.backgroundStars.setOrigin(0.5, 0.5);
    this.backgroundStars.setScrollFactor(0); 
    this.backgroundStars.setAlpha(0.8);
    this.backgroundStars.setScale(0.5); 
    this.backgroundStars.setBlendMode(Phaser.BlendModes.ADD); // Stars should glow

    // --- Player ---
    const selectedChar = useGameStore.getState().selectedCharacter;
    // Use HD sprite if Solaris, otherwise fallback (or map others to HD later)
    const playerKey = selectedChar === 'solaris' ? 'solaris-hd' : selectedChar;
    
    this.player = this.physics.add.sprite(this.scale.width / 2, this.scale.height / 2, playerKey);
    this.player.setScale(0.12); 
    // TIGHTER PLAYER HITBOX (60% of visual size)
    this.player.setBodySize(this.player.width * 0.6, this.player.height * 0.6);
    this.player.setOffset(this.player.width * 0.2, this.player.height * 0.2);

    this.player.setCollideWorldBounds(true);
    this.player.setDrag(1000);
    this.player.setMaxVelocity(400);
    this.player.setPipeline('Light2D'); // Player reacts to light

    // FX: Player Light (The "Torch")
    const playerLight = this.lights.addLight(0, 0, 300).setColor(0x00ffff).setIntensity(2);
    // Track player with light in update()

    // --- Obstacles (Tactical Cover) ---
    this.obstacles = this.physics.add.staticGroup();
    for (let i = 0; i < 5; i++) {
        this.spawnObstacle();
    }

    // --- FX: Player Trail ---
    const particles = this.add.particles(0, 0, 'particle', {
        speed: 100,
        scale: { start: 0.1, end: 0 },
        blendMode: 'ADD',
        lifespan: 400,
        follow: this.player
    });
    this.playerEmitter = particles;

    // --- Post-Processing (Bloom) ---
    // Requires Phaser 3.60+
    if (this.cameras.main.postFX) {
        this.cameras.main.postFX.addBloom(0xffffff, 1, 1, 1.2, 1.0);
    }

    // --- Input ---
    if (this.input.keyboard) {
        this.cursors = this.input.keyboard.createCursorKeys();
        this.input.keyboard.on('keydown-SPACE', () => this.dash());
        this.input.keyboard.on('keydown-E', () => this.triggerAbility());
    }
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        // Right click for ability
        if (pointer.rightButtonDown()) {
            this.triggerAbility();
        }
    });
    // Disable context menu on right click
    this.input.mouse?.disableContextMenu();

    // --- Groups ---
    this.enemies = this.physics.add.group({
        bounceX: 0.5, 
        bounceY: 0.5, 
        collideWorldBounds: true 
    });
    
    // Updated Bullet Group using Custom Class
    this.bullets = this.physics.add.group({
      classType: Bullet,
      maxSize: 50,
      runChildUpdate: true
    });

    this.enemyProjectiles = this.physics.add.group({
        classType: Phaser.Physics.Arcade.Image,
        maxSize: 50,
        runChildUpdate: true
    });

    this.damageTexts = this.add.group({
        classType: Phaser.GameObjects.Text
    });

    // --- Camera ---
    this.cameras.main.startFollow(this.player, true, 0.09, 0.09); 
    this.cameras.main.setZoom(1.2); 

    // --- Spawner ---
    this.time.addEvent({
      delay: 1000, 
      callback: this.spawnEnemy,
      callbackScope: this,
      loop: true
    });
    
    this.time.addEvent({
        delay: 3000,
        callback: this.spawnObstacle, // Slowly add more obstacles over time
        callbackScope: this,
        loop: true
    });

    // --- Collisions ---
    this.physics.add.collider(this.player, this.obstacles);
    this.physics.add.collider(this.enemies, this.obstacles);
    this.physics.add.collider(this.bullets, this.obstacles, (bullet) => {
        // Destroy bullet on wall hit
        bullet.destroy();
        // FX: Spark
        const b = bullet as Phaser.Physics.Arcade.Image;
        const spark = this.add.particles(b.x, b.y, 'particle', {
            speed: 100,
            scale: { start: 0.1, end: 0 },
            blendMode: 'ADD',
            lifespan: 100,
            quantity: 5
        });
        this.time.delayedCall(100, () => spark.destroy());
    });
    this.physics.add.collider(this.enemyProjectiles, this.obstacles, (proj) => proj.destroy());

    this.physics.add.overlap(this.bullets, this.enemies, this.hitEnemy, undefined, this);
    this.physics.add.collider(this.player, this.enemies, this.hitPlayerCollision, undefined, this);
    this.physics.add.overlap(this.player, this.enemyProjectiles, this.hitPlayerProjectile, undefined, this);
    this.physics.add.collider(this.enemies, this.enemies); 

    // --- Joystick ---
    this.setupJoystick();
    
    // Impact Haptics
    if (navigator.vibrate) navigator.vibrate(20);

    // --- Event Listeners ---
    useGameStore.subscribe((state) => {
        if (state.currentScreen === 'upgrade' && !this.isPaused) {
            this.scene.pause();
            this.isPaused = true;
        } else if (state.currentScreen === 'game' && this.isPaused) {
            this.scene.resume();
            this.isPaused = false;
        }
    });

    window.addEventListener('game-action-dash', () => this.dash());
    window.addEventListener('game-action-ability', () => this.triggerAbility());
  }
  
  spawnDecals() {
      // Scatter random decals for flavor
      for (let i = 0; i < 10; i++) {
          const x = Phaser.Math.Between(0, this.scale.width);
          const y = Phaser.Math.Between(0, this.scale.height);
          const key = Math.random() > 0.5 ? 'decal-rune' : 'decal-vent';
          
          const decal = this.add.image(x, y, key);
          decal.setScrollFactor(0.9); // Slight parallax
          decal.setScale(0.5);
          decal.setAlpha(0.4);
          decal.setAngle(Phaser.Math.Between(0, 360));
          decal.setPipeline('Light2D'); // Reacts to light
      }
  }


  setupJoystick() {
    this.joystickBase = this.add.circle(0, 0, 60, 0xffffff, 0.1).setScrollFactor(0).setVisible(false).setDepth(100);
    this.joystickBase.setStrokeStyle(2, 0x00ffff, 0.5); 
    
    this.joystickThumb = this.add.circle(0, 0, 30, 0x00ffff, 0.5).setScrollFactor(0).setVisible(false).setDepth(101);
    this.joystickThumb.setBlendMode(Phaser.BlendModes.ADD); 

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        if (pointer.y > this.scale.height * 0.3 && !pointer.rightButtonDown()) { 
            this.joyStickPointerId = pointer.id;
            this.joyStickOrigin.set(pointer.x, pointer.y);
            this.joystickBase.setPosition(pointer.x, pointer.y).setVisible(true);
            this.joystickThumb.setPosition(pointer.x, pointer.y).setVisible(true);
            this.joyStickVector.set(0, 0);
        }
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
        if (this.joyStickPointerId === pointer.id) {
            const maxDistance = 60;
            const vector = new Phaser.Math.Vector2(pointer.x - this.joyStickOrigin.x, pointer.y - this.joyStickOrigin.y);
            
            if (vector.length() > maxDistance) {
                vector.normalize().scale(maxDistance);
            }
            
            this.joystickThumb.setPosition(this.joyStickOrigin.x + vector.x, this.joyStickOrigin.y + vector.y);
            this.joyStickVector.set(vector.x / maxDistance, vector.y / maxDistance);
        }
    });

    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
        if (this.joyStickPointerId === pointer.id) {
            this.joyStickPointerId = null;
            this.joystickBase.setVisible(false);
            this.joystickThumb.setVisible(false);
            this.joyStickVector.set(0, 0);
        }
    });
  }

  update(time: number, delta: number) {
    if (!this.player || !this.player.active) return;

    // Movement Logic
    const acceleration = 1200; 
    this.player.setAcceleration(0);

    let moveX = 0;
    let moveY = 0;

    if (this.cursors?.left.isDown) moveX = -1;
    else if (this.cursors?.right.isDown) moveX = 1;

    if (this.cursors?.up.isDown) moveY = -1;
    else if (this.cursors?.down.isDown) moveY = 1;

    if (this.joyStickPointerId !== null) {
        moveX = this.joyStickVector.x;
        moveY = this.joyStickVector.y;
    }

    if (moveX !== 0 || moveY !== 0) {
        const vec = new Phaser.Math.Vector2(moveX, moveY).normalize().scale(acceleration);
        this.player.setAcceleration(vec.x, vec.y);
        
        // Rotate player towards mouse if available, or movement direction
        const pointer = this.input.activePointer;
        if (pointer && (pointer.x !== 0 || pointer.y !== 0) && !this.sys.game.device.os.android && !this.sys.game.device.os.iOS) {
             const angle = Phaser.Math.Angle.Between(this.player.x, this.player.y, pointer.worldX, pointer.worldY);
             this.player.setRotation(angle + Math.PI/2);
        } else {
             const angle = Phaser.Math.Angle.Between(0, 0, moveX, moveY);
             this.player.setRotation(angle + Math.PI/2);
        }

    } else {
        this.player.setAcceleration(0);
    }

    // Auto-fire
    if (time > this.lastFired) {
      this.fireBullet();
      this.lastFired = time + 200; 
    }

    // Enemy AI Update
    this.enemies.getChildren().forEach((enemy: any) => {
        if (enemy.active) {
            const dist = Phaser.Math.Distance.Between(enemy.x, enemy.y, this.player.x, this.player.y);
            
            if (enemy.getData('type') === 'ranged') {
                // Ranged AI: Stop at distance and fire
                if (dist > 300) {
                    this.physics.moveToObject(enemy, this.player, 80);
                } else {
                    enemy.setVelocity(0); // Stop to shoot
                }

                // Fire logic
                if (time > (enemy.getData('lastFired') || 0)) {
                    this.fireEnemyProjectile(enemy);
                    enemy.setData('lastFired', time + 2000); // 2s cooldown
                }
            } else {
                // Melee AI: Chase
                this.physics.moveToObject(enemy, this.player, 100);
            }
            
            // Rotate towards player
            const angle = Phaser.Math.Angle.Between(enemy.x, enemy.y, this.player.x, this.player.y);
            enemy.setRotation(angle + Math.PI/2);
        }
    });

    // Parallax Background
    this.background.tilePositionX = this.cameras.main.scrollX * 0.3;
    this.background.tilePositionY = this.cameras.main.scrollY * 0.3;
    
    this.backgroundStars.tilePositionX = this.cameras.main.scrollX * 0.5;
    this.backgroundStars.tilePositionY = this.cameras.main.scrollY * 0.5;

    // Track Player Light
    if (this.lights.lights.length > 0) {
        const pLight = this.lights.lights[0]; 
        pLight.setPosition(this.player.x, this.player.y);
    }
  }

  spawnObstacle() {
      // Spawn away from player
      let x = Phaser.Math.Between(0, this.scale.width);
      let y = Phaser.Math.Between(0, this.scale.height);
      
      // Expand bounds as player moves (simple infinite feel)
      const cam = this.cameras.main;
      if (Math.random() > 0.5) {
          x = Phaser.Math.Between(cam.scrollX - 500, cam.scrollX + cam.width + 500);
          y = Phaser.Math.Between(cam.scrollY - 500, cam.scrollY + cam.height + 500);
      }

      if (Phaser.Math.Distance.Between(x, y, this.player.x, this.player.y) < 400) return;

      const obs = this.obstacles.create(x, y, 'obstacle');
      obs.setScale(Phaser.Math.FloatBetween(0.5, 1.0));
      // TIGHTER OBSTACLE HITBOX (70% of visual size, centered)
      obs.setBodySize(obs.width * 0.7, obs.height * 0.7);
      obs.setOffset(obs.width * 0.15, obs.height * 0.15);
      
      obs.refreshBody(); // Static body update
      obs.setPipeline('Light2D'); // Obstacles cast shadows? (If setup) or just react to light
  }

  spawnEnemy() {
    const cam = this.cameras.main;
    // Spawn outside camera view
    let x = cam.scrollX + Phaser.Math.Between(-200, cam.width + 200);
    let y = cam.scrollY + Phaser.Math.Between(-200, cam.height + 200);
    
    // Ensure outside view
    if (x > cam.scrollX && x < cam.scrollX + cam.width) x += cam.width;
    if (y > cam.scrollY && y < cam.scrollY + cam.height) y += cam.height;

    const isRanged = Math.random() > 0.7; // 30% chance for ranged
    const key = isRanged ? 'enemy-turret' : 'enemy';
    
    const enemy = this.enemies.create(x, y, key);
    enemy.setScale(0.15); 
    enemy.setBodySize(enemy.width * 0.6, enemy.height * 0.6);
    enemy.setBounce(0.5); 
    enemy.setData('type', isRanged ? 'ranged' : 'melee');
    
    // Health
    enemy.health = isRanged ? 30 : 50;
  }

  fireEnemyProjectile(enemy: Phaser.GameObjects.Sprite) {
      const proj = this.enemyProjectiles.get(enemy.x, enemy.y, 'projectile-enemy');
      if (proj) {
          proj.setActive(true);
          proj.setVisible(true);
          proj.setScale(0.15);
          
          const angle = Phaser.Math.Angle.Between(enemy.x, enemy.y, this.player.x, this.player.y);
          proj.setRotation(angle + Math.PI/2);
          
          const speed = 400;
          proj.body.velocity.x = Math.cos(angle) * speed;
          proj.body.velocity.y = Math.sin(angle) * speed;
          
          // Auto destroy after time
          this.time.delayedCall(3000, () => {
              if (proj.active) proj.destroy();
          });
      }
  }

  fireBullet() {
    // Find nearest enemy to aim at
    const nearest = this.physics.closest(this.player, this.enemies.getChildren()) as Phaser.GameObjects.Sprite;
    let targetX = this.player.x;
    let targetY = this.player.y - 100; // Default up

    // If mouse is active, aim at mouse (Tactical Control!)
    const pointer = this.input.activePointer;
    if (pointer && (pointer.x !== 0 || pointer.y !== 0) && !this.sys.game.device.os.android && !this.sys.game.device.os.iOS) {
        targetX = pointer.worldX;
        targetY = pointer.worldY;
    } else if (nearest) {
        // Auto-aim fallback for mobile or lazy players
        targetX = nearest.x;
        targetY = nearest.y;
    }

    const angle = Phaser.Math.Angle.Between(this.player.x, this.player.y, targetX, targetY);

    // Use Custom Bullet Class
    const bullet = this.bullets.get(this.player.x, this.player.y) as Bullet;
    if (bullet) {
      bullet.fire(this.player.x, this.player.y, angle);
    }
  }

  dash() {
    const time = this.time.now;
    if (time > this.lastDash + this.dashCooldown) {
        const body = this.player.body as Phaser.Physics.Arcade.Body;
        if (body.velocity.length() > 0) {
            const dashSpeed = 1200; 
            const velocity = body.velocity.clone().normalize().scale(dashSpeed);
            this.player.setVelocity(velocity.x, velocity.y);
            
            this.cameras.main.shake(100, 0.01);
            
            // FX: Ghost Trail
            this.time.addEvent({
                delay: 20,
                repeat: 5,
                callback: () => {
                   const ghost = this.add.sprite(this.player.x, this.player.y, this.player.texture.key);
                   ghost.setScale(this.player.scaleX);
                   ghost.setAlpha(0.5);
                   ghost.setTint(0x00ffff); 
                   ghost.setRotation(this.player.rotation);
                   this.tweens.add({
                       targets: ghost,
                       alpha: 0,
                       duration: 300,
                       onComplete: () => ghost.destroy()
                   });
                }
            });
            
            this.lastDash = time;
        }
    }
  }

  triggerAbility() {
      const time = this.time.now;
      if (time > this.lastAbility + this.abilityCooldown) {
          // Ability: Nova Burst (AOE)
          const burst = this.add.circle(this.player.x, this.player.y, 10, 0x00ffff, 0.5);
          burst.setBlendMode(Phaser.BlendModes.ADD);
          
          this.tweens.add({
              targets: burst,
              scale: 20, // Huge expansion
              alpha: 0,
              duration: 500,
              onComplete: () => burst.destroy()
          });

          // Damage all nearby enemies
          const enemies = this.enemies.getChildren();
          enemies.forEach((enemy: any) => {
              if (Phaser.Math.Distance.Between(this.player.x, this.player.y, enemy.x, enemy.y) < 200) {
                  this.hitEnemy(null, enemy, 50); // High damage
              }
          });
          
          // Clear projectiles
          const projs = this.enemyProjectiles.getChildren();
          projs.forEach((p: any) => {
              if (Phaser.Math.Distance.Between(this.player.x, this.player.y, p.x, p.y) < 200) {
                  p.destroy();
              }
          });

          this.cameras.main.flash(200, 0, 255, 255);
          this.lastAbility = time;
      }
  }

  hitEnemy(bullet: any, enemy: any, damage = 20) {
    if (bullet) {
        bullet.setActive(false);
        bullet.setVisible(false);
        bullet.destroy();
    }
    
    // FX: Hit Flash
    enemy.setTint(0xff0000);
    this.time.delayedCall(50, () => {
        if (enemy.active) enemy.clearTint();
    });

    // FX: Floating Damage Text
    this.showDamageText(enemy.x, enemy.y, damage.toString());

    if (!enemy.health) enemy.health = 40;
    enemy.health -= damage;

    if (enemy.health <= 0) {
        // FX: Death Explosion
        const explosion = this.add.particles(enemy.x, enemy.y, 'particle', {
            speed: { min: 50, max: 200 },
            scale: { start: 0.2, end: 0 },
            blendMode: 'ADD',
            lifespan: 300,
            quantity: 10
        });
        this.time.delayedCall(300, () => explosion.destroy());

        enemy.destroy();
        this.killCount++;
        useGameStore.getState().addXp(20);
        useGameStore.getState().addCurrency('aether', 5);
        
        this.cameras.main.shake(50, 0.005);
    }
  }

  showDamageText(x: number, y: number, damage: string) {
      const text = this.add.text(x, y - 20, damage, {
          fontFamily: 'Orbitron',
          fontSize: '24px',
          color: '#ffffff',
          stroke: '#ff0000',
          strokeThickness: 2
      }).setOrigin(0.5, 0.5);

      this.tweens.add({
          targets: text,
          y: y - 60,
          alpha: 0,
          scale: 1.5,
          duration: 600,
          ease: 'Power2',
          onComplete: () => text.destroy()
      });
  }

  hitPlayerCollision(player: any, enemy: any) {
      // Just push back, don't instant kill
      const angle = Phaser.Math.Angle.Between(enemy.x, enemy.y, player.x, player.y);
      player.setVelocity(Math.cos(angle) * 500, Math.sin(angle) * 500);
      enemy.setVelocity(Math.cos(angle + Math.PI) * 200, Math.sin(angle + Math.PI) * 200);
      
      this.cameras.main.shake(100, 0.01);
      // Health logic could go here
  }

  hitPlayerProjectile(player: any, projectile: any) {
      projectile.destroy();
      this.cameras.main.shake(200, 0.02);
      this.cameras.main.flash(100, 255, 0, 0); 

      // For now, prototype logic: 3 hits = game over? 
      // Or just screen shake to show danger. 
      // Let's implement real death:
      if (!player.health) player.health = 100;
      player.health -= 20;
      
      if (player.health <= 0) {
        this.scene.pause();
        const state = useGameStore.getState();
        const timeSurvived = Math.floor((this.time.now) / 1000);
        const enemiesKilled = this.killCount || 0;
        state.saveRun({
          characterUsed: state.selectedCharacter,
          timeSurvived,
          enemiesKilled,
          levelReached: state.level,
          aetherEarned: enemiesKilled * 5 + timeSurvived,
          shardsEarned: Math.floor(enemiesKilled / 10),
        });
        state.setScreen('results');
      }
  }
}
