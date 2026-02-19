import Phaser from 'phaser';
import { useGameStore } from '../../store/gameStore';

export class GameScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private background!: Phaser.GameObjects.TileSprite;
  private backgroundStars!: Phaser.GameObjects.TileSprite;
  private enemies!: Phaser.Physics.Arcade.Group;
  private bullets!: Phaser.Physics.Arcade.Group;
  private damageTexts!: Phaser.GameObjects.Group;
  
  private lastFired = 0;
  private isPaused = false;
  private lastDash = 0;
  private dashCooldown = 2000;
  
  // Joystick variables
  private joystickBase!: Phaser.GameObjects.Arc;
  private joystickThumb!: Phaser.GameObjects.Arc;
  private joyStickPointerId: number | null = null;
  private joyStickOrigin: Phaser.Math.Vector2 = new Phaser.Math.Vector2();
  private joyStickVector: Phaser.Math.Vector2 = new Phaser.Math.Vector2();

  // FX
  private playerEmitter!: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor() {
    super('GameScene');
  }

  create() {
    this.isPaused = false;

    // --- Background (Parallax) ---
    // Layer 1: Deep Void (slowest)
    this.background = this.add.tileSprite(0, 0, this.scale.width, this.scale.height, 'background');
    this.background.setOrigin(0.5, 0.5);
    this.background.setScrollFactor(0); 
    this.background.setAlpha(0.4); 

    // Layer 2: Stars (faster)
    this.backgroundStars = this.add.tileSprite(0, 0, this.scale.width, this.scale.height, 'star');
    this.backgroundStars.setOrigin(0.5, 0.5);
    this.backgroundStars.setScrollFactor(0); 
    this.backgroundStars.setAlpha(0.6);
    this.backgroundStars.setScale(0.5); // Smaller stars

    // --- Player ---
    const selectedChar = useGameStore.getState().selectedCharacter;
    this.player = this.physics.add.sprite(this.scale.width / 2, this.scale.height / 2, selectedChar);
    this.player.setScale(0.12); 
    this.player.setBodySize(this.player.width * 0.5, this.player.height * 0.5);
    this.player.setCollideWorldBounds(true);
    
    // Add "Weight" to movement (Acceleration/Drag)
    this.player.setDrag(1000);
    this.player.setMaxVelocity(400);

    // --- FX: Player Trail ---
    const particles = this.add.particles(0, 0, 'particle', {
        speed: 100,
        scale: { start: 0.1, end: 0 },
        blendMode: 'ADD',
        lifespan: 400,
        follow: this.player
    });
    this.playerEmitter = particles;

    // --- Input ---
    if (this.input.keyboard) {
        this.cursors = this.input.keyboard.createCursorKeys();
        this.input.keyboard.on('keydown-SPACE', () => this.dash());
    }

    // --- Groups ---
    this.enemies = this.physics.add.group({
        bounceX: 0.5, 
        bounceY: 0.5, 
        collideWorldBounds: true 
    });
    
    this.bullets = this.physics.add.group({
      classType: Phaser.Physics.Arcade.Image,
      maxSize: 50,
      runChildUpdate: true
    });

    this.damageTexts = this.add.group({
        classType: Phaser.GameObjects.Text
    });

    // --- Camera ---
    this.cameras.main.startFollow(this.player, true, 0.09, 0.09); // Smooth follow (Lerp)
    this.cameras.main.setZoom(1.2); // Closer, more cinematic view

    // --- Spawner ---
    this.time.addEvent({
      delay: 800, // Faster spawns
      callback: this.spawnEnemy,
      callbackScope: this,
      loop: true
    });

    // --- Collisions ---
    this.physics.add.overlap(this.bullets, this.enemies, this.hitEnemy, undefined, this);
    this.physics.add.collider(this.player, this.enemies, this.hitPlayer, undefined, this);
    this.physics.add.collider(this.enemies, this.enemies); // Enemies push each other slightly

    // --- Joystick ---
    this.setupJoystick();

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
  }

  setupJoystick() {
    this.joystickBase = this.add.circle(0, 0, 60, 0xffffff, 0.1).setScrollFactor(0).setVisible(false).setDepth(100);
    this.joystickBase.setStrokeStyle(2, 0x00ffff, 0.5); // Add ring
    
    this.joystickThumb = this.add.circle(0, 0, 30, 0x00ffff, 0.5).setScrollFactor(0).setVisible(false).setDepth(101);
    this.joystickThumb.setBlendMode(Phaser.BlendModes.ADD); // Glow effect

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        if (pointer.y > this.scale.height * 0.3) { 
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
    if (!this.player) return;

    // Movement Logic with Acceleration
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
        
        // Rotate player towards movement
        const angle = Phaser.Math.Angle.Between(0, 0, moveX, moveY);
        // Lerp rotation for smoothness (optional, simpler to just set)
        // this.player.setRotation(angle + Math.PI/2); // If sprite is facing up
    } else {
        this.player.setAcceleration(0);
    }

    // Auto-fire
    if (time > this.lastFired) {
      this.fireBullet();
      this.lastFired = time + 200; // Faster fire rate
    }

    // Parallax Background
    this.background.tilePositionX = this.cameras.main.scrollX * 0.3;
    this.background.tilePositionY = this.cameras.main.scrollY * 0.3;
    
    this.backgroundStars.tilePositionX = this.cameras.main.scrollX * 0.5;
    this.backgroundStars.tilePositionY = this.cameras.main.scrollY * 0.5;
  }

  dash() {
    const time = this.time.now;
    if (time > this.lastDash + this.dashCooldown) {
        const body = this.player.body as Phaser.Physics.Arcade.Body;
        if (body.velocity.length() > 0) {
            const dashSpeed = 1200; // Higher dash speed
            const velocity = body.velocity.clone().normalize().scale(dashSpeed);
            this.player.setVelocity(velocity.x, velocity.y);
            
            // FX: Screen Shake & Flash
            this.cameras.main.shake(100, 0.01);
            this.cameras.main.flash(50, 255, 255, 255); // Brief white flash

            // FX: Ghost Trail
            this.time.addEvent({
                delay: 20,
                repeat: 5,
                callback: () => {
                   const ghost = this.add.sprite(this.player.x, this.player.y, this.player.texture.key);
                   ghost.setScale(this.player.scaleX);
                   ghost.setAlpha(0.5);
                   ghost.setTint(0x00ffff); // Cyan tint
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

  spawnEnemy() {
    const x = Phaser.Math.Between(0, this.scale.width);
    const y = Phaser.Math.Between(0, this.scale.height);
    
    if (Phaser.Math.Distance.Between(x, y, this.player.x, this.player.y) < 300) return; // Don't spawn too close

    const enemy = this.enemies.create(x, y, 'enemy');
    enemy.setScale(0.15); 
    enemy.setBodySize(enemy.width * 0.6, enemy.height * 0.6);
    enemy.setBounce(0.5); // Bounce off each other slightly
    
    this.physics.moveToObject(enemy, this.player, 120); // Slightly faster enemies
  }

  fireBullet() {
    // Find nearest enemy to aim at
    const nearest = this.physics.closest(this.player, this.enemies.getChildren()) as Phaser.GameObjects.Sprite;
    let targetX = this.player.x;
    let targetY = this.player.y - 100; // Default up

    if (nearest) {
        targetX = nearest.x;
        targetY = nearest.y;
    }

    // Calculate angle
    const angle = Phaser.Math.Angle.Between(this.player.x, this.player.y, targetX, targetY);

    const bullet = this.bullets.get(this.player.x, this.player.y, 'projectile');
    if (bullet) {
      bullet.setActive(true);
      bullet.setVisible(true);
      bullet.setScale(0.15); 
      bullet.setRotation(angle + Math.PI/2); // Rotate sprite to face direction
      bullet.setBlendMode(Phaser.BlendModes.ADD); 
      
      const speed = 700;
      bullet.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);

      // FX: Muzzle Flash (Small particle burst)
      // (Simplified for now, just a tiny screen shake or flash could be annoying if frequent)
    }
  }

  hitEnemy(bullet: any, enemy: any) {
    bullet.setActive(false);
    bullet.setVisible(false);
    bullet.destroy();
    
    // FX: Hit Flash
    enemy.setTint(0xff0000);
    this.time.delayedCall(50, () => {
        if (enemy.active) enemy.clearTint();
    });

    // FX: Floating Damage Text
    this.showDamageText(enemy.x, enemy.y, '20');

    // Health Logic (Simplified: 2 hits to kill)
    if (!enemy.health) enemy.health = 40;
    enemy.health -= 20;

    if (enemy.health <= 0) {
        // FX: Death Explosion
        const explosion = this.add.particles(enemy.x, enemy.y, 'particle', {
            speed: { min: 50, max: 200 },
            scale: { start: 0.2, end: 0 },
            blendMode: 'ADD',
            lifespan: 300,
            quantity: 10
        });
        // Auto destroy emitter
        this.time.delayedCall(300, () => explosion.destroy());

        enemy.destroy();
        useGameStore.getState().addXp(20);
        useGameStore.getState().addCurrency('aether', 5);
        
        // Small screen shake on kill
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

  hitPlayer(player: any, enemy: any) {
    this.cameras.main.shake(200, 0.02); // Strong shake
    this.cameras.main.flash(100, 255, 0, 0); // Red flash

    this.scene.pause();
    useGameStore.getState().setScreen('results');
  }
}
