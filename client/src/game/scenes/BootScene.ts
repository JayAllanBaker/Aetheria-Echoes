import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    // Load generated assets
    this.load.image('background', '/assets/backgrounds/void-ruins.png');
    this.load.image('solaris', '/assets/characters/solaris-knight.png');
    this.load.image('void-witch', '/assets/characters/void-witch.png');
    this.load.image('clockwork', '/assets/characters/clockwork-ranger.png');
    
    // Game Entities
    this.load.image('projectile', '/assets/vfx/projectile-plasma.png');
    this.load.image('enemy', '/assets/enemies/shardling.png');
    this.load.image('aether', '/assets/items/aether-crystal.png');
  }

  create() {
    this.scene.start('GameScene');
  }
}
