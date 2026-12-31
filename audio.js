/**
 * AudioController
 * Plays assets/For_newyear.mp3 in an endless smooth loop with graceful
 * browser autoplay handling, plus gentle Web Audio synthesized balloon-pop
 * and chime effects.
 */
(function () {
  class AudioController {
    constructor() {
      this.audio = document.getElementById('bg-music');
      this.toggleBtn = document.getElementById('music-toggle');
      this.labelEl = document.getElementById('music-label');
      this.ctx = null;
      this.isPlaying = false;
      this.userPaused = false;
      this.targetVolume = 0.72;
      this.fadeTimer = null;

      if (this.audio) {
        this.audio.loop = true;
        this.audio.volume = 0;
        this.audio.addEventListener('play', () => this.syncUI(true));
        this.audio.addEventListener('pause', () => this.syncUI(false));
        this.audio.addEventListener('ended', () => {
          // Redundant safety loop
          if (!this.userPaused) {
            this.audio.currentTime = 0;
            this.audio.play().catch(() => {});
          }
        });
      }

      if (this.toggleBtn) {
        this.toggleBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.toggle();
        });
      }
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    tryAutoplay() {
      if (!this.audio || this.userPaused) return;
      const promise = this.audio.play();
      if (promise && typeof promise.then === 'function') {
        promise
          .then(() => {
            this.fadeTo(this.targetVolume, 1100);
            this.syncUI(true);
          })
          .catch(() => {
            // Autoplay blocked until first interaction; pill gently prompts
            this.syncUI(false, 'Tap to play song');
          });
      }
    }

    unlockAndPlay() {
      this.ensureContext();
      if (!this.audio || this.userPaused) return;
      if (this.audio.paused) {
        const promise = this.audio.play();
        if (promise && typeof promise.then === 'function') {
          promise
            .then(() => {
              this.fadeTo(this.targetVolume, 1200);
              this.syncUI(true);
            })
            .catch(() => {});
        }
      } else if (this.audio.volume < this.targetVolume - 0.05) {
        this.fadeTo(this.targetVolume, 800);
      }
    }

    toggle() {
      this.ensureContext();
      if (!this.audio) return;
      if (this.audio.paused) {
        this.hushed = false;
        this.userPaused = false;
        this.audio
          .play()
          .then(() => {
            this.fadeTo(this.targetVolume, 600);
            this.syncUI(true);
          })
          .catch(() => {});
      } else {
        this.userPaused = true;
        this.clearFade();
        this.audio.pause();
        this.syncUI(false, 'Song paused');
      }
    }

    clearFade() {
      if (this.fadeTimer) {
        cancelAnimationFrame(this.fadeTimer);
        this.fadeTimer = null;
      }
    }

    fadeTo(target, durationMs = 900) {
      if (!this.audio) return;
      this.clearFade();
      const startVol = this.audio.volume;
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - start) / durationMs);
        const eased = 1 - Math.pow(1 - t, 3);
        this.audio.volume = Math.max(0, Math.min(1, startVol + (target - startVol) * eased));
        if (t < 1) {
          this.fadeTimer = requestAnimationFrame(step);
        } else {
          this.fadeTimer = null;
        }
      };
      this.fadeTimer = requestAnimationFrame(step);
    }

    syncUI(playing, customLabel) {
      this.isPlaying = playing;
      if (!this.toggleBtn) return;
      this.toggleBtn.classList.toggle('is-playing', playing);
      this.toggleBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
      if (this.labelEl) {
        this.labelEl.textContent = customLabel || (playing ? 'Playing on loop' : 'Play song');
      }
    }

    /** Step aside while the video plays with its own sound. */
    hush() {
      if (!this.audio || this.audio.paused) return;
      this.hushed = true;
      this.clearFade();
      this.fadeTo(0, 500);
      clearTimeout(this.hushTimer);
      this.hushTimer = setTimeout(() => {
        if (this.hushed) this.audio.pause();
      }, 520);
    }

    unhush() {
      if (!this.hushed) return;
      this.hushed = false;
      clearTimeout(this.hushTimer);
      this.unlockAndPlay();
    }

    setDarkTheme(isDark) {
      if (this.toggleBtn) {
        this.toggleBtn.classList.toggle('is-dark-bg', Boolean(isDark));
      }
    }

    /** Soft crisp balloon pop + gentle sparkle chime */
    playBalloonPop(floral = false) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      // 1. Short crisp noise snap
      const bufferSize = Math.floor(ctx.sampleRate * 0.09);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        const env = Math.pow(1 - i / bufferSize, 2.6);
        data[i] = (Math.random() * 2 - 1) * env * 0.55;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(floral ? 1150 : 920, now);
      filter.frequency.exponentialRampToValueAtTime(280, now + 0.09);
      filter.Q.value = 1.4;

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.32, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noise.start(now);

      // 2. Soft hollow thump
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(floral ? 240 : 195, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.13);
      const thumpGain = ctx.createGain();
      thumpGain.gain.setValueAtTime(0.24, now);
      thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(thumpGain);
      thumpGain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);

      // 3. Delicate fairy-chime arpeggio as gift opens
      const notes = floral ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25, 880];
      notes.forEach((freq, i) => {
        const t = now + 0.08 + i * 0.075;
        const chime = ctx.createOscillator();
        chime.type = 'triangle';
        chime.frequency.setValueAtTime(freq, t);
        const cg = ctx.createGain();
        cg.gain.setValueAtTime(0.001, t);
        cg.gain.linearRampToValueAtTime(0.065, t + 0.025);
        cg.gain.exponentialRampToValueAtTime(0.0008, t + 0.72);
        chime.connect(cg);
        cg.connect(ctx.destination);
        chime.start(t);
        chime.stop(t + 0.76);
      });
    }
  }

  window.AudioController = AudioController;
})();
