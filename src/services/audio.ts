import {
  AudioPlayer,
  createAudioPlayer,
  setAudioModeAsync,
} from 'expo-audio';
import { UserPreferences } from '@/types/progress';

export type SoundEffectKey =
  | 'click'
  | 'draw'
  | 'collision'
  | 'targetEnter'
  | 'levelComplete'
  | 'levelFail'
  | 'starReward';

export type PentatonicNoteKey =
  | 'c4'
  | 'd4'
  | 'g4'
  | 'a4'
  | 'd5'
  | 'e5'
  | 'g5'
  | 'a5'
  | 'c6'
  | 'd6';

const SFX_SOURCES: Record<SoundEffectKey, number> = {
  click: require('../../assets/audio/click.wav'),
  draw: require('../../assets/audio/draw.wav'),
  collision: require('../../assets/audio/collision.wav'),
  targetEnter: require('../../assets/audio/target_enter.wav'),
  levelComplete: require('../../assets/audio/level_complete.wav'),
  levelFail: require('../../assets/audio/level_fail.wav'),
  starReward: require('../../assets/audio/star_reward.wav'),
};

const PENTATONIC_SOURCES: Record<PentatonicNoteKey, number> = {
  c4: require('../../assets/audio/ink_c4.wav'),
  d4: require('../../assets/audio/ink_d4.wav'),
  g4: require('../../assets/audio/ink_g4.wav'),
  a4: require('../../assets/audio/ink_a4.wav'),
  d5: require('../../assets/audio/ink_d5.wav'),
  e5: require('../../assets/audio/ink_e5.wav'),
  g5: require('../../assets/audio/ink_g5.wav'),
  a5: require('../../assets/audio/ink_a5.wav'),
  c6: require('../../assets/audio/ink_c6.wav'),
  d6: require('../../assets/audio/ink_d6.wav'),
};

/** Top-to-bottom 5-band C Major Pentatonic pitch pairs per spec Section 4.3 */
const PENTATONIC_BANDS: [PentatonicNoteKey, PentatonicNoteKey][] = [
  ['c6', 'd6'], // Top 20%
  ['g5', 'a5'], // Upper-Mid
  ['d5', 'e5'], // Center
  ['g4', 'a4'], // Lower-Mid
  ['c4', 'd4'], // Bottom 20%
];

const BGM_SOURCE: number = require('../../assets/audio/bgm_loop.wav');

const COLLISION_COOLDOWN_MS = 110;
const MIN_COLLISION_SPEED = 1.2;

class DrawDashAudioManager {
  private initialized = false;
  private sfxPlayers: Partial<Record<SoundEffectKey, AudioPlayer>> = {};
  private pentatonicPools: Partial<Record<PentatonicNoteKey, [AudioPlayer, AudioPlayer]>> = {};
  private pentatonicVoiceToggle: Partial<Record<PentatonicNoteKey, 0 | 1>> = {};
  private pentatonicStepIndex = 0;
  private bgmPlayer: AudioPlayer | null = null;
  private soundEnabled = true;
  private musicalInkEnabled = true;
  private musicEnabled = true;
  private appActive = true;
  private lastCollisionAt = 0;

  async init(prefs: UserPreferences): Promise<void> {
    this.soundEnabled = prefs.soundEnabled;
    this.musicalInkEnabled = prefs.musicalInkEnabled;
    this.musicEnabled = prefs.musicEnabled;

    if (this.initialized) {
      this.syncMusicPlayback();
      return;
    }

    try {
      await setAudioModeAsync({
        playsInSilentMode: false,
        shouldPlayInBackground: false,
        interruptionMode: 'duckOthers',
      });

      (Object.keys(SFX_SOURCES) as SoundEffectKey[]).forEach((key) => {
        const player = createAudioPlayer(SFX_SOURCES[key]);
        player.volume = key === 'collision' ? 0.55 : 0.7;
        this.sfxPlayers[key] = player;
      });

      // Pre-decode dual voices per pentatonic note for smooth non-clipping melodic arpeggios
      (Object.keys(PENTATONIC_SOURCES) as PentatonicNoteKey[]).forEach((note) => {
        const p0 = createAudioPlayer(PENTATONIC_SOURCES[note]);
        const p1 = createAudioPlayer(PENTATONIC_SOURCES[note]);
        p0.volume = 0.42;
        p1.volume = 0.42;
        this.pentatonicPools[note] = [p0, p1];
        this.pentatonicVoiceToggle[note] = 0;
      });

      const bgm = createAudioPlayer(BGM_SOURCE);
      bgm.loop = true;
      bgm.volume = 0.24;
      this.bgmPlayer = bgm;
      this.initialized = true;
      this.syncMusicPlayback();
    } catch {
      // Gracefully degrade if audio subsystem is unavailable (e.g. headless/web restrictions)
    }
  }

  syncPreferences(prefs: UserPreferences): void {
    this.soundEnabled = prefs.soundEnabled;
    this.musicalInkEnabled = prefs.musicalInkEnabled;
    this.musicEnabled = prefs.musicEnabled;
    this.syncMusicPlayback();
  }

  setAppActive(active: boolean): void {
    this.appActive = active;
    this.syncMusicPlayback();
  }

  private syncMusicPlayback(): void {
    if (!this.bgmPlayer) return;
    try {
      if (this.musicEnabled && this.appActive) {
        if (!this.bgmPlayer.playing) {
          this.bgmPlayer.play();
        }
      } else if (this.bgmPlayer.playing) {
        this.bgmPlayer.pause();
      }
    } catch {
      // Ignore playback state errors
    }
  }

  private playSfx(key: SoundEffectKey, volume?: number): void {
    if (!this.soundEnabled || !this.appActive) return;
    const player = this.sfxPlayers[key];
    if (!player) return;

    try {
      if (typeof volume === 'number') {
        player.volume = Math.max(0.05, Math.min(1, volume));
      }
      void player.seekTo(0).then(() => {
        player.play();
      });
    } catch {
      // Ignore transient playback errors
    }
  }

  /**
   * Plays a warm kalimba/marimba C-Major pentatonic note mapped to vertical canvas Y.
   * Governed strictly by the independent Musical Ink bus (`musicalInkEnabled`).
   */
  playPentatonicNote(logicalY: number, playfieldHeight = 700): void {
    if (!this.musicalInkEnabled || !this.appActive) return;
    const clampedRatio = Math.max(0, Math.min(0.9999, logicalY / Math.max(1, playfieldHeight)));
    const bandIndex = Math.min(
      PENTATONIC_BANDS.length - 1,
      Math.floor(clampedRatio * PENTATONIC_BANDS.length)
    );
    const pair = PENTATONIC_BANDS[bandIndex];
    // Split upper vs lower half within band or alternate cleanly for smooth horizontal glides
    const intraBand = clampedRatio * PENTATONIC_BANDS.length - bandIndex;
    const noteKey =
      intraBand < 0.35 ? pair[1] : intraBand > 0.65 ? pair[0] : pair[this.pentatonicStepIndex % 2];
    this.pentatonicStepIndex = (this.pentatonicStepIndex + 1) % 2;

    const pool = this.pentatonicPools[noteKey];
    if (!pool) return;
    const voiceIdx = this.pentatonicVoiceToggle[noteKey] ?? 0;
    const player = pool[voiceIdx];
    this.pentatonicVoiceToggle[noteKey] = voiceIdx === 0 ? 1 : 0;

    try {
      void player.seekTo(0).then(() => {
        player.play();
      });
    } catch {
      // Ignore transient playback errors
    }
  }

  playClick(): void {
    this.playSfx('click', 0.55);
  }

  playDraw(): void {
    this.playSfx('draw', 0.42);
  }

  playCollision(impactSpeed: number): void {
    if (impactSpeed < MIN_COLLISION_SPEED) return;
    const now = Date.now();
    if (now - this.lastCollisionAt < COLLISION_COOLDOWN_MS) return;
    this.lastCollisionAt = now;
    const scaledVolume = Math.min(0.7, 0.2 + impactSpeed * 0.06);
    this.playSfx('collision', scaledVolume);
  }

  playTargetEnter(): void {
    this.playSfx('targetEnter', 0.65);
  }

  playLevelComplete(): void {
    this.playSfx('levelComplete', 0.78);
  }

  playLevelFail(): void {
    this.playSfx('levelFail', 0.65);
  }

  playStarReward(): void {
    this.playSfx('starReward', 0.65);
  }

  dispose(): void {
    try {
      this.bgmPlayer?.remove();
      this.bgmPlayer = null;
      (Object.values(this.sfxPlayers) as (AudioPlayer | undefined)[]).forEach(
        (player) => player?.remove()
      );
      this.sfxPlayers = {};
      (Object.values(this.pentatonicPools) as ([AudioPlayer, AudioPlayer] | undefined)[]).forEach(
        (pool) => {
          pool?.[0].remove();
          pool?.[1].remove();
        }
      );
      this.pentatonicPools = {};
      this.initialized = false;
    } catch {
      // Ignore cleanup errors
    }
  }
}

export const AudioService = new DrawDashAudioManager();
