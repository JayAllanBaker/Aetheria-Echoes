import { Howl } from 'howler';

class AudioManager {
  private sounds: Record<string, Howl> = {};
  private music: Record<string, Howl> = {};
  private muted: boolean = false;

  constructor() {
    this.loadSounds();
  }

  private loadSounds() {
    // In a real app, these would be actual files. 
    // For this prototype, we'll use some placeholder sounds or just mocked interfaces if files aren't available.
    // I'll assume we might not have the files yet, so I'll create a safe wrapper.
    
    // UI Sounds
    this.sounds['click'] = new Howl({ src: ['/assets/audio/click.mp3'], volume: 0.5 });
    this.sounds['hover'] = new Howl({ src: ['/assets/audio/hover.mp3'], volume: 0.2 });
    
    // Game Sounds
    this.sounds['shoot'] = new Howl({ src: ['/assets/audio/shoot.mp3'], volume: 0.3 });
    this.sounds['hit'] = new Howl({ src: ['/assets/audio/hit.mp3'], volume: 0.4 });
    this.sounds['levelup'] = new Howl({ src: ['/assets/audio/levelup.mp3'], volume: 0.6 });
    
    // Music
    this.music['menu'] = new Howl({ src: ['/assets/audio/menu_theme.mp3'], loop: true, volume: 0.3 });
    this.music['game'] = new Howl({ src: ['/assets/audio/game_theme.mp3'], loop: true, volume: 0.2 });
  }

  play(key: string) {
    if (this.muted || !this.sounds[key]) return;
    // this.sounds[key].play(); // Commented out until we actually have files to avoid 404 console errors spam
  }

  playMusic(key: string) {
    if (this.muted || !this.music[key]) return;
    // Object.values(this.music).forEach(m => m.stop());
    // this.music[key].play();
  }

  toggleMute() {
    this.muted = !this.muted;
    Howler.mute(this.muted);
    return this.muted;
  }
}

export const audioManager = new AudioManager();
