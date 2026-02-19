import Phaser from 'phaser';
import { useGameStore } from '../../store/gameStore';

export class GameScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private background!: Phaser.GameObjects.TileSprite;
  private enemies!: Phaser.Physics.Arcade.Group;
  private bullets!: Phaser.Physics.Arcade.Group;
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

  constructor() {
    super('GameScene');
  }

  create() {
    this.isPaused = false;

    // Background (Tiled)
    this.background = this.add.tileSprite(0, 0, this.scale.width, this.scale.height, 'background');
    this.background.setOrigin(0.5, 0.5);
    this.background.setScrollFactor(0); 
    this.background.setAlpha(0.6); // Dim the background slightly so sprites pop 

    // Player
    const selectedChar = useGameStore.getState().selectedCharacter;
    this.player = this.physics.add.sprite(this.scale.width / 2, this.scale.height / 2, selectedChar);
    this.player.setScale(0.12); // Adjusted for high-res sprite (approx 1024px -> 120px)
    this.player.setBodySize(this.player.width * 0.6, this.player.height * 0.6); // tighter hitbox
    this.player.setCollideWorldBounds(true);
    
    // Input
    if (this.input.keyboard) {
        this.cursors = this.input.keyboard.createCursorKeys();
        
        // Dash Key
        this.input.keyboard.on('keydown-SPACE', () => {
            this.dash();
        });
    }

    // Enemies & Bullets
    this.enemies = this.physics.add.group();
    this.bullets = this.physics.add.group({
      classType: Phaser.Physics.Arcade.Image,
      maxSize: 30,
      runChildUpdate: true
    });

    // Camera
    this.cameras.main.startFollow(this.player);
    this.cameras.main.setZoom(1);

    // Spawner
    this.time.addEvent({
      delay: 1000,
      callback: this.spawnEnemy,
      callbackScope: this,
      loop: true
    });

    // Collisions
    this.physics.add.collider(this.bullets, this.enemies, this.hitEnemy, undefined, this);
    this.physics.add.collider(this.player, this.enemies, this.hitPlayer, undefined, this);

    // Setup Virtual Joystick
    this.setupJoystick();

    // Listen for state changes (Pause/Resume)
    useGameStore.subscribe((state) => {
        if (state.currentScreen === 'upgrade' && !this.isPaused) {
            this.scene.pause();
            this.isPaused = true;
        } else if (state.currentScreen === 'game' && this.isPaused) {
            this.scene.resume();
            this.isPaused = false;
        }
    });

    // Listen for custom events (UI Buttons)
    window.addEventListener('game-action-dash', () => this.dash());
  }

  setupJoystick() {
    this.joystickBase = this.add.circle(0, 0, 50, 0xffffff, 0.2).setScrollFactor(0).setVisible(false).setDepth(100);
    this.joystickThumb = this.add.circle(0, 0, 25, 0xffffff, 0.5).setScrollFactor(0).setVisible(false).setDepth(101);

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
            const maxDistance = 50;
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

    // Movement
    const speed = 300;
    this.player.setVelocity(0);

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

    this.player.setVelocity(moveX * speed, moveY * speed);

    // Auto-fire
    if (time > this.lastFired) {
      this.fireBullet();
      this.lastFired = time + 300; 
    }

    // Background Scroll
    this.background.tilePositionX = this.cameras.main.scrollX * 0.5;
    this.background.tilePositionY = this.cameras.main.scrollY * 0.5;
  }

  dash() {
    const time = this.time.now;
    if (time > this.lastDash + this.dashCooldown) {
        // Simple dash implementation: push player in current velocity direction
        const body = this.player.body as Phaser.Physics.Arcade.Body;
        if (body.velocity.length() > 0) {
            const dashSpeed = 800;
            const velocity = body.velocity.clone().normalize().scale(dashSpeed);
            this.player.setVelocity(velocity.x, velocity.y);
            
            // Invulnerability or VFX could go here
            this.tweens.add({
                targets: this.player,
                alpha: 0.5,
                duration: 100,
                yoyo: true,
                repeat: 1
            });
            
            this.lastDash = time;
        }
    }
  }

  spawnEnemy() {
    const x = Phaser.Math.Between(0, this.scale.width);
    const y = Phaser.Math.Between(0, this.scale.height);
    
    if (Phaser.Math.Distance.Between(x, y, this.player.x, this.player.y) < 200) return;

    const enemy = this.enemies.create(x, y, 'enemy');
    enemy.setScale(0.15); 
    enemy.setBodySize(enemy.width * 0.7, enemy.height * 0.7);
    this.physics.moveToObject(enemy, this.player, 100);
  }

  fireBullet() {
    const bullet = this.bullets.get(this.player.x, this.player.y, 'projectile');
    if (bullet) {
      bullet.setActive(true);
      bullet.setVisible(true);
      bullet.setScale(0.15); 
      bullet.setBlendMode(Phaser.BlendModes.ADD); // Make it glow
      
      const nearest = this.physics.closest(this.player, this.enemies.getChildren()) as Phaser.GameObjects.Sprite;
      
      if (nearest) {
        this.physics.moveToObject(bullet, nearest, 600);
      } else {
        bullet.setVelocityY(-600);
      }
    }
  }

  hitEnemy(bullet: any, enemy: any) {
    bullet.setActive(false);
    bullet.setVisible(false);
    bullet.destroy();
    
    enemy.destroy();
    
    useGameStore.getState().addXp(20);
    useGameStore.getState().addCurrency('aether', 5);
  }

  hitPlayer(player: any, enemy: any) {
    this.scene.pause();
    useGameStore.getState().setScreen('results');
  }
}
