/**
 * App Orchestrator
 * Coordinates the New Year journey for Sejal:
 *   balloon -> letter -> second balloon -> garden, flower heart, portraits -> video -> bouquet
 * Starts once the rose artwork has loaded.
 */
window.Flora.ready.then(function start() {
  const scenes = {
    intro: document.getElementById('scene-intro'),
    letter: document.getElementById('scene-letter'),
    bridge: document.getElementById('scene-bridge'),
    garden: document.getElementById('scene-garden'),
    video: document.getElementById('scene-video'),
    bouquet: document.getElementById('scene-bouquet'),
  };

  const audio = new window.AudioController();
  const ambient = new window.AmbientFX(document.getElementById('ambient-canvas'));
  const fx = new window.CelebrationFX(document.getElementById('fx-canvas'));

  // HUD elements in Scene 4
  const captionEl = document.getElementById('garden-caption');
  const captionIndex = document.getElementById('caption-index');
  const captionTitle = document.getElementById('caption-title');
  const captionSub = document.getElementById('caption-sub');
  const heartLine = document.getElementById('heart-line');
  const flyUpBtn = document.getElementById('fly-up-btn');
  const dockEl = document.getElementById('garden-dock');
  const dockDots = Array.from(document.querySelectorAll('.dock-dot'));
  const toggleAutoBtn = document.getElementById('toggle-auto-btn');
  const toggleStyleBtn = document.getElementById('toggle-style-btn');

  const garden = new window.GardenExperience(document.getElementById('garden-canvas'), {
    onStateChange(state) {
      updateGardenHUD(state);
    },
    onFinish() {
      showVideo();
    },
  });

  const toBouquetBtn = document.getElementById('to-bouquet-btn');
  const recap = new window.RecapVideo({
    audio,
    onEnd: () => toBouquetBtn.classList.add('is-calling'),
  });
  const bouquet = new window.Bouquet({ fx });

  let currentScene = 'intro';
  let popping1 = false;
  let popping2 = false;
  let letterTimers = [];

  function showVideo() {
    if (currentScene === 'video') return;
    toBouquetBtn.classList.remove('is-calling');
    switchScene('video');
    recap.enter();
  }

  function showBouquet() {
    if (currentScene === 'bouquet') return;
    switchScene('bouquet');
    bouquet.enter();
  }

  function switchScene(name) {
    const from = currentScene;
    currentScene = name;
    if (from === 'video') recap.leave();
    if (from === 'bouquet') bouquet.leave();
    Object.entries(scenes).forEach(([key, el]) => {
      const isActive = key === name;
      el.classList.toggle('scene--active', isActive);
      el.setAttribute('aria-hidden', isActive ? 'false' : 'true');
    });

    if (name === 'garden') {
      ambient.setEnabled(false);
    } else {
      ambient.setEnabled(true);
      ambient.setMode(name === 'bridge' || name === 'bouquet' ? 'floral' : 'dawn');
      garden.stop();
      audio.setDarkTheme(true);
    }
    fx.clearAll();
    if (from !== name) fx.sweep();

    if (name === 'letter') {
      scenes.letter.scrollTop = 0;
      revealLetterParagraphs();
    }
  }

  function revealLetterParagraphs() {
    letterTimers.forEach((id) => clearTimeout(id));
    letterTimers = [];
    const paras = Array.from(document.querySelectorAll('#letter-body p'));
    paras.forEach((p) => p.classList.remove('is-visible'));
    paras.forEach((p, idx) => {
      const tid = setTimeout(() => p.classList.add('is-visible'), 60 + idx * 65);
      letterTimers.push(tid);
    });
  }

  function resetBalloonRig(rigId, hintId) {
    const rig = document.getElementById(rigId);
    const hint = document.getElementById(hintId);
    if (rig) {
      rig.classList.remove('is-popped', 'is-opened');
    }
    if (hint) {
      hint.style.opacity = '';
    }
  }

  function popFirstBalloon() {
    if (popping1 || currentScene !== 'intro') return;
    popping1 = true;

    // Unlock and start endless looping background song cleanly on first gesture!
    audio.unlockAndPlay();
    audio.playBalloonPop(false);

    const balloonBtn = document.getElementById('balloon-btn-1');
    const giftBox = document.getElementById('gift-box-1');
    const rig = document.getElementById('balloon-rig-1');
    const hint = document.getElementById('tap-hint-1');

    if (hint) hint.style.opacity = '0';

    const bRect = balloonBtn.getBoundingClientRect();
    fx.burstBalloon(bRect.left + bRect.width / 2, bRect.top + bRect.height * 0.44, { floral: false });
    rig.classList.add('is-popped');

    // Box drops slightly, then springs open releasing warm light & petals!
    setTimeout(() => {
      rig.classList.add('is-opened');
      const gRect = giftBox.getBoundingClientRect();
      fx.burstFromBox(gRect.left + gRect.width / 2, gRect.top + gRect.height * 0.3, false);
    }, 340);

    // Reveal the heartfelt New Year letter
    setTimeout(() => {
      switchScene('letter');
      popping1 = false;
    }, 1180);
  }

  function popSecondBalloon() {
    if (popping2 || currentScene !== 'bridge') return;
    popping2 = true;

    audio.unlockAndPlay();
    audio.playBalloonPop(true);

    const balloonBtn = document.getElementById('balloon-btn-2');
    const giftBox = document.getElementById('gift-box-2');
    const rig = document.getElementById('balloon-rig-2');
    const hint = document.getElementById('tap-hint-2');

    if (hint) hint.style.opacity = '0';

    const bRect = balloonBtn.getBoundingClientRect();
    fx.burstBalloon(bRect.left + bRect.width / 2, bRect.top + bRect.height * 0.44, { floral: true });
    rig.classList.add('is-popped');

    setTimeout(() => {
      rig.classList.add('is-opened');
      const gRect = giftBox.getBoundingClientRect();
      fx.burstFromBox(gRect.left + gRect.width / 2, gRect.top + gRect.height * 0.3, true);
    }, 300);

    // Sweep into the moonlit rose garden
    setTimeout(() => {
      switchScene('garden');
      garden.startGarden();
      popping2 = false;
    }, 1120);
  }

  function markDock(index, state) {
    dockDots.forEach((dot) => {
      const active = Number(dot.dataset.index) === index;
      dot.classList.toggle('is-active', active);
      dot.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    toggleAutoBtn.setAttribute('aria-pressed', state.autoSlideshow ? 'true' : 'false');
    toggleAutoBtn.textContent = state.autoSlideshow ? 'Pause' : 'Play';
    toggleStyleBtn.hidden = index < 0;
    toggleStyleBtn.setAttribute('aria-pressed', state.softGlow ? 'true' : 'false');
    toggleStyleBtn.textContent = state.softGlow ? 'Soft Glow' : 'Pure Flowers';
  }

  /** Step through heart, portraits 1-4, and back to the heart. */
  function step(by) {
    if (garden.phase === 'heart') garden.goToPortrait(by > 0 ? 0 : garden.portraits.length - 1);
    else if (garden.phase === 'portrait') garden.goToPortrait(garden.currentPortraitIdx + by);
  }

  /** Small bouquets pinned to two corners of the letter. */
  function paintBouquet(canvas, seed) {
    const F = window.Flora;
    const g = canvas.getContext('2d');
    const rnd = F.seeded(seed);
    const at = (d, a) => [200 + Math.cos(a) * d, 200 + Math.sin(a) * d];
    for (let i = 0; i < 17; i++) {
      const a = rnd() * F.TAU;
      const [x, y] = at(46 + rnd() * 40, a);
      F.stampLeaf(g, i, x, y, 84 + rnd() * 34, a + Math.PI / 2);
    }
    const tones = ['pearl', 'blush', 'rose', 'blush', 'crimson', 'pearl', 'rose', 'crimson', 'blush', 'rose', 'crimson'];
    tones.forEach((tone, i) => {
      const a = i * 2.4 + seed;
      const [x, y] = at(i < 10 ? 112 - i * 9 : 0, a);
      const v = i === 10 ? F.byTone.crimson[0] : F.pick(F.byTone[tone], rnd());
      F.stampFlower(g, v.plain, x, y, 27 + i * 3.6, rnd() * F.TAU);
    });
  }
  document.querySelectorAll('.bouquet').forEach((c, i) => paintBouquet(c, 3 + i * 8));

  function updateGardenHUD(state) {
    if (state.phase === 'garden') {
      captionEl.classList.add('is-visible');
      heartLine.classList.remove('is-visible');
      captionIndex.textContent = 'A Garden For You';
      captionTitle.textContent = 'Every Bloom & Butterfly';
      captionSub.textContent = 'Wait a moment — watch them rise...';
      flyUpBtn.classList.add('is-visible');
      dockEl.classList.remove('is-visible');
      audio.setDarkTheme(true);
    } else if (state.phase === 'ascent') {
      captionEl.classList.add('is-visible');
      captionIndex.textContent = 'Taking Flight';
      captionTitle.textContent = 'Into the sky';
      captionSub.textContent = 'Shaping something special...';
      flyUpBtn.classList.remove('is-visible');
      dockEl.classList.remove('is-visible');
      audio.setDarkTheme(true);
    } else if (state.phase === 'heart') {
      captionEl.classList.remove('is-visible');
      flyUpBtn.classList.remove('is-visible');
      dockEl.classList.add('is-visible');
      heartLine.style.top = `${state.heartBottom}px`;
      heartLine.classList.add('is-visible');
      audio.setDarkTheme(true);
      markDock(-1, state);
    } else if (state.phase === 'portrait') {
      captionEl.classList.add('is-visible');
      heartLine.classList.remove('is-visible');
      captionIndex.textContent = `${state.portraitIdx + 1} / ${state.totalPortraits} · Sejal`;
      captionTitle.textContent = state.portraitTitle;
      captionSub.textContent = state.portraitSubtitle;
      flyUpBtn.classList.remove('is-visible');
      dockEl.classList.add('is-visible');
      audio.setDarkTheme(true);
      recap.preload();
      markDock(state.portraitIdx, state);
    }
  }

  function backToGarden(portrait) {
    switchScene('garden');
    if (portrait === undefined) garden.startGarden();
    else garden.resume(portrait);
  }

  /* =================================================================
     Wire Up Interactions
     ================================================================= */
  document.getElementById('balloon-btn-1').addEventListener('click', popFirstBalloon);
  document.getElementById('gift-box-1').addEventListener('click', popFirstBalloon);
  document.getElementById('gift-box-1').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      popFirstBalloon();
    }
  });

  document.getElementById('next-after-letter-btn').addEventListener('click', () => {
    audio.unlockAndPlay();
    resetBalloonRig('balloon-rig-2', 'tap-hint-2');
    switchScene('bridge');
  });

  document.getElementById('balloon-btn-2').addEventListener('click', popSecondBalloon);
  document.getElementById('gift-box-2').addEventListener('click', popSecondBalloon);
  document.getElementById('gift-box-2').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      popSecondBalloon();
    }
  });

  // Garden & Portrait Controls
  flyUpBtn.addEventListener('click', () => {
    audio.unlockAndPlay();
    garden.triggerAscent();
  });

  document.getElementById('prev-portrait-btn').addEventListener('click', () => {
    step(-1);
  });

  document.getElementById('next-portrait-btn').addEventListener('click', () => {
    step(1);
  });

  dockDots.forEach((dot) => {
    dot.addEventListener('click', () => {
      const idx = parseInt(dot.dataset.index, 10);
      if (idx < 0) garden.showHeart();
      else if (idx >= garden.portraits.length) showVideo();
      else if (!Number.isNaN(idx) && garden.phase !== 'garden') garden.goToPortrait(idx);
    });
  });

  toggleAutoBtn.addEventListener('click', () => {
    garden.setAutoSlideshow(!garden.autoSlideshow);
  });

  toggleStyleBtn.addEventListener('click', () => {
    garden.setSoftGlow(!garden.softGlow);
  });

  document.getElementById('replay-garden-btn').addEventListener('click', () => {
    garden.startGarden();
  });

  toBouquetBtn.addEventListener('click', showBouquet);
  document.getElementById('again-video-btn').addEventListener('click', showVideo);
  document.getElementById('again-photos-btn').addEventListener('click', () => backToGarden(0));
  document.getElementById('again-garden-btn').addEventListener('click', () => backToGarden());
  document.getElementById('again-letter-btn').addEventListener('click', () => switchScene('letter'));

  document.getElementById('back-letter-btn').addEventListener('click', () => {
    switchScene('letter');
  });

  // Keyboard arrow navigation when viewing portraits
  window.addEventListener('keydown', (e) => {
    if (currentScene === 'garden' && (garden.phase === 'portrait' || garden.phase === 'heart')) {
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === ' ' && !e.target.closest('button')) {
        e.preventDefault();
        garden.setAutoSlideshow(!garden.autoSlideshow);
      }
    }
  });

  audio.setDarkTheme(true);

  // Attempt soft autoplay on load (silently waits for first tap if blocked)
  audio.tryAutoplay();
  // Also unlock audio smoothly on any very first pointerdown anywhere outside music button
  const unlockOnce = (e) => {
    if (e.target && e.target.closest && e.target.closest('#music-toggle')) return;
    audio.unlockAndPlay();
    window.removeEventListener('pointerdown', unlockOnce);
  };
  window.addEventListener('pointerdown', unlockOnce, { passive: true });
  requestAnimationFrame(() => {
    document.body.classList.remove('is-loading');
    setTimeout(() => document.getElementById('loader').remove(), 900);
  });
});
