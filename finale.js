/**
 * Finale: the year-recap video, then the bouquet.
 */
(function () {
  const F = window.Flora;
  const VIDEO = 'assets/year-recap.mp4';
  const VIDEO_NAME = 'Sejal-2026-recap.mp4';

  class RecapVideo {
    constructor({ audio, onEnd }) {
      this.audio = audio;
      this.video = document.getElementById('recap-video');
      this.frame = document.getElementById('recap-frame');
      this.playBtn = document.getElementById('recap-play');
      this.link = document.getElementById('recap-download');
      this.note = document.getElementById('recap-note');
      this.blob = null;

      this.playBtn.addEventListener('click', () => this.play());
      this.video.addEventListener('play', () => {
        audio.hush();
        this.frame.classList.add('is-started');
      });
      this.video.addEventListener('pause', () => {
        if (!this.video.ended) audio.unhush();
      });
      this.video.addEventListener('ended', () => {
        audio.unhush();
        onEnd();
      });
      // Some hosts cannot stream part of a file, which Safari needs: load it whole instead
      this.video.addEventListener('error', () => {
        if (this.retried) return;
        this.retried = true;
        this.fetchBlob().then((b) => {
          this.video.src = URL.createObjectURL(b);
          if (this.open) this.play();
        }).catch(() => this.say('The video could not load. Check your connection and reload the page.'));
      });
      this.setUpDownload();
    }

    fetchBlob() {
      if (!this.blob) {
        this.blob = fetch(VIDEO).then((r) => {
          if (!r.ok) throw new Error(`Video request failed (${r.status})`);
          return r.blob();
        });
        this.blob.catch(() => (this.blob = null));
      }
      return this.blob;
    }

    /** On an ordinary website the link itself downloads the file. Inside Claude, its own save dialog does. */
    async setUpDownload() {
      if (!window.claude || typeof window.claude.use !== 'function') return;
      let saver = null;
      this.link.addEventListener('click', async (e) => {
        e.preventDefault();
        if (!saver) return;
        this.say('Preparing the video…');
        try {
          await saver.save({ filename: VIDEO_NAME, data: await this.fetchBlob() });
          this.say('Saved.');
        } catch (err) {
          this.say(err && err.code === 'declined' ? '' : 'The video could not be saved. Please try again.');
        }
      });
      this.link.hidden = true;
      saver = await window.claude.use('downloads');
      this.link.hidden = !saver;
    }

    say(text) {
      this.note.textContent = text;
    }

    /** Fetch it early, while the portraits are showing. */
    preload() {
      if (this.video.preload !== 'auto') this.video.preload = 'auto';
    }

    enter() {
      this.open = true;
      this.say('');
      this.video.currentTime = 0;
      setTimeout(() => this.open && this.play(), 900);
    }

    play() {
      const p = this.video.play();
      if (p) p.catch(() => {}); // blocked from starting by itself: the play button stays on show
    }

    leave() {
      this.open = false;
      this.video.pause();
      this.audio.unhush();
    }
  }

  class Bouquet {
    constructor({ fx }) {
      this.fx = fx;
      this.stage = document.getElementById('bouquet-stage');
      this.tilt = document.getElementById('bouquet-tilt');
      this.tag = document.getElementById('bouquet-tag');
      this.hint = document.getElementById('bouquet-hint');
      this.names = window.BOUQUET_ROSES || [];
      this.timers = [];

      this.tilt.addEventListener('click', (e) => this.name(e));
      window.addEventListener('pointermove', (e) => {
        if (!this.open || F.reduced || e.pointerType === 'touch') return;
        const x = e.clientX / window.innerWidth - 0.5;
        const y = e.clientY / window.innerHeight - 0.5;
        this.tilt.style.transform = `rotateY(${(x * 12).toFixed(2)}deg) rotateX(${(-y * 7).toFixed(2)}deg)`;
      }, { passive: true });
    }

    enter() {
      this.open = true;
      this.clear();
      this.tag.classList.remove('is-visible');
      this.stage.classList.remove('is-presented');
      void this.stage.offsetWidth; // restart the entrance
      this.stage.classList.add('is-presented');
      this.timers.push(setTimeout(() => {
        const r = this.stage.getBoundingClientRect();
        this.fx.burstFromBox(r.left + r.width / 2, r.top + r.height * 0.3, true);
        this.fx.shower(7);
      }, F.reduced ? 0 : 1750));
    }

    leave() {
      this.open = false;
      this.clear();
      this.stage.classList.remove('is-presented');
    }

    clear() {
      this.timers.forEach(clearTimeout);
      this.timers = [];
    }

    /** Show the variety of the rose that was tapped. */
    name(e) {
      const box = this.tilt.getBoundingClientRect();
      const x = (e.clientX - box.left) / box.width;
      const y = (e.clientY - box.top) / box.height;
      const ratio = box.height / box.width;
      let best = null;
      this.names.forEach((q) => {
        const d = Math.hypot(q.x - x, (q.y - y) * ratio) / q.r;
        // Nearest to the front wins where two blooms overlap
        const score = d + q.z * 0.12;
        if (d < 1.05 && (!best || score < best.score)) best = { ...q, score };
      });
      if (!best) {
        this.tag.classList.remove('is-visible');
        return;
      }
      this.tag.textContent = best.name;
      this.tag.style.left = `${Math.min(80, Math.max(20, best.x * 100))}%`;
      this.tag.style.top = `${best.y * 100}%`;
      this.tag.classList.add('is-visible');
      this.hint.classList.add('is-done');
      clearTimeout(this.tagTimer);
      this.tagTimer = setTimeout(() => this.tag.classList.remove('is-visible'), 2600);
    }
  }

  window.RecapVideo = RecapVideo;
  window.Bouquet = Bouquet;
})();
