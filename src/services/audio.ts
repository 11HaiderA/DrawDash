import {
  AudioPlayer,
  createAudioPlayer,
  setAudioModeAsync,
} from 'expo-audio';
import { UserPreferences } from '@/types/progress';
import {
  PENTATONIC_NOTE_KEYS,
  PentatonicNoteKey,
  noteForKey,
} from './pentatonic';

export type { PentatonicNoteKey } from './pentatonic';

export type SoundEffectKey =
  | 'click'
  | 'draw'
  | 'collision'
  | 'targetEnter'
  | 'levelComplete'
  | 'levelFail'
  | 'starReward';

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

const BGM_SOURCE: number = require('../../assets/audio/bgm_loop.wav');

const COLLISION_COOLDOWN_MS = 110;
const MIN_COLLISION_SPEED = 1.2;
/** Minimum gap between chimes so fast arpeggios still read as individual notes. */
const MIN_NOTE_GAP_MS = 34;

/**
 * Four independent mixer buses (Spec 5.1):
 *  - Master SFX  (`soundEnabled`)
 *  - Musical Ink (`musicalInkEnabled`)
 *  - Ambiance    (`musicEnabled`)
 *  - Haptics are handled by HapticService.
 * Silent-mode compliance comes from `setAudioModeAsync({ playsInSilentMode: false })`:
 * the OS mute switch / silent ringer wins, we never override it.
 */
class DrawDashAudioManager {
  private initialized = false;
  private sfxPlayers: Partial<Record<SoundEffectKey, AudioPlayer>> = {};
  private pentatonicPools: Partial<Record<PentatonicNoteKey, [AudioPlayer, AudioPlayer]>> = {};
  private pentatonicVoiceToggle: Partial<Record<PentatonicNoteKey, 0 | 1>> = {};
  private bgmPlayer: AudioPlayer | null = null;
  private soundEnabled = true;
  private musicalInkEnabled = true;
  private musicEnabled = true;
  private appActive = true;
  private lastCollisionAt = 0;
  private lastNoteAt = 0;
  private bgmDuck: number | null = null;
  private slowMotion = false;
  private initPromise: Promise<void> | null = null;

  async init(prefs: UserPreferences): Promise<void> {
    this.applyPreferences(prefs);

    if (this.initialized) {
      this.syncMusicPlayback();
      return;
    }
    if (this.initPromise) {
      await this.initPromise;
      return;
    }

    this.initPromise = (async () => {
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

        // Pre-decode dual voices per pentatonic note for smooth non-clipping
        // melodic arpeggios (Spec 7: pre-decoded pools, < 25 ms touch-to-sound).
        PENTATONIC_NOTE_KEYS.forEach((note) => {
          const p0 = createAudioPlayer(PENTATONIC_SOURCES[note]);
          const p1 = createAudioPlayer(PENTATONIC_SOURCES[note]);
          p0.volume = 0.46;
          p1.volume = 0.46;
          this.pentatonicPools[note] = [p0, p1];
          this.pentatonicVoiceToggle[note] = 0;
        });

        const bgm = createAudioPlayer(BGM_SOURCE);
        bgm.loop = true;
        bgm.volume = 0.22;
        this.bgmPlayer = bgm;
        this.initialized = true;
        this.syncMusicPlayback();
      } catch {
        // Gracefully degrade if audio subsystem is unavailable (headless/web restrictions)
      } finally {
        this.initPromise = null;
      }
    })();

    await this.initPromise;
  }

  private applyPreferences(prefs: UserPreferences): void {
    this.soundEnabled = prefs.soundEnabled;
    this.musicalInkEnabled = prefs.musicalInkEnabled;
    this.musicEnabled = prefs.musicEnabled;
  }

  syncPreferences(prefs: UserPreferences): void {
    this.applyPreferences(prefs);
    this.syncMusicPlayback();
  }

  setAppActive(active: boolean): void {
    this.appActive = active;
    if (!active && this.bgmPlayer?.playing) {
      try {
        this.bgmPlayer.pause();
      } catch {
        /* ignore */
      }
    }
    this.syncMusicPlayback();
  }

  /** Golden Finish: duck the BGM ~35% while the world is in bullet-time. */
  setSlowMotion(active: boolean): void {
    if (this.slowMotion === active) return;
    this.slowMotion = active;
    this.syncBgmLoudness();
  }

  private syncBgmLoudness(): void {
    if (!this.bgmPlayer) return;
    const target = this.slowMotion ? 0.11 : 0.22;
    if (this.bgmDuck === target) return;
    this.bgmDuck = target;
    try {
      this.bgmPlayer.volume = target;
    } catch {
      /* ignore */
    }
  }

  private syncMusicPlayback(): void {
    if (!this.bgmPlayer) return;
    try {
      if (this.musicEnabled && this.appActive) {
        if (!this.bgmPlayer.playing) {
          this.bgmPlayer.play();
        }
        this.syncBgmLoudness();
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

  private playNote(noteKey: PentatonicNoteKey): void {
    const now = Date.now();
    if (now - this.lastNoteAt < MIN_NOTE_GAP_MS) return;
    this.lastNoteAt = now;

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

  /**
   * Plays a warm kalimba/marimba C-Major pentatonic note mapped to vertical canvas Y.
   * Governed strictly by the independent Musical Ink bus (`musicalInkEnabled`).
   */
  playPentatonicNote(logicalY: number, playfieldHeight: number = 700): void {
    if (!this.musicalInkEnabled || !this.appActive) return;
    this.playNote(noteForKey(logicalY, this.lastCollisionAt + this.lastNoteAt, playfieldHeight));
  }

  /** Deterministic variant used by the drawing gesture (distance-paced). */
  playNoteKey(noteKey: PentatonicNoteKey): void {
    if (!this.musicalInkEnabled || !this.appActive) return;
    this.playNote(noteKey);
  }

  playClick(): void {
    this.playSfx('click', 0.55);
  }

  playDraw(): void {
    this.playSfx('draw', 0.38);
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

  /** Golden Finish climax stinger, played the instant slow-mo engages. */
  playSlowMotionCue(): void {
    this.playSfx('targetEnter', 0.42);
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
