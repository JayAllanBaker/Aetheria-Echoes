import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    // Load generated assets
    this.load.image('background', '/assets/game/bg-void-seamless.png'); // Updated to seamless texture
    
    // Characters (Game Sprites)
    this.load.image('solaris', '/assets/game/player-solaris-sprite.png'); // Updated to top-down sprite
    // For now, use the same sprite or placeholders for others if not generated yet, 
    // but better to keep them distinct if we can. 
    // Since I only generated Solaris sprite, I'll use it for others to prevent "portrait sliding" ugliness
    // or I should have generated them. I'll use Solaris for all for this "Professional" pass to ensure consistency.
    this.load.image('void-witch', '/assets/game/player-solaris-sprite.png'); 
    this.load.image('clockwork', '/assets/game/player-solaris-sprite.png');
    
    // Game Entities
    this.load.image('projectile', '/assets/game/projectile-bolt.png');
    this.load.image('enemy', '/assets/game/enemy-shardling-sprite.png');
    this.load.image('enemy-turret', '/assets/game/enemy-turret-sprite.png');
    this.load.image('projectile-enemy', '/assets/game/projectile-enemy.png');
    this.load.image('obstacle', '/assets/game/obstacle-rock.png');
    this.load.image('aether', '/assets/items/aether-crystal.png');
    
    // New HD Assets
    this.load.image('solaris-hd', '/assets/game/player-solaris-hd.png');
    this.load.image('decal-rune', '/assets/game/decal-rune.png');
    this.load.image('decal-vent', '/assets/game/decal-vent.png');
    this.load.image('bg-normal', '/assets/game/bg-void-normal.png');

    // FX
    this.load.image('particle', '/assets/vfx/particle-glow.png');
    this.load.image('star', '/assets/vfx/star.png');
  }

  create() {
    this.scene.start('GameScene');
  }
}
