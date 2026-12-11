(function () {
  const sceneEl = document.getElementById('arScene');
  const carTarget = document.getElementById('carTarget');
  const xrayPlane = document.getElementById('xrayPlane');
  const hudPlane = document.getElementById('hudPlane');
  const assetChassis = document.getElementById('assetChassis');

  const liveCanvas = document.getElementById('xrayLiveCanvas');
  const ctx = liveCanvas.getContext('2d');

  const bootOverlay = document.getElementById('bootOverlay');
  const bootStatus = document.getElementById('bootStatus');
  const btnBootFallback = document.getElementById('btnBootFallback');

  const statusPill = document.getElementById('statusPill');
  const statusText = document.getElementById('statusText');
  const scanReticle = document.getElementById('scanReticle');

  const btnAutoScan = document.getElementById('btnAutoScan');
  const btnToggleHud3d = document.getElementById('btnToggleHud3d');
  const btnOpenFallback = document.getElementById('btnOpenFallback');
  const slXrayReveal = document.getElementById('slXrayReveal');
  const valScanRange = document.getElementById('valScanRange');
  const slXrayOpacity = document.getElementById('slXrayOpacity');
  const valOpacity = document.getElementById('valOpacity');

  const fallbackOverlay = document.getElementById('fallbackOverlay');
  const btnCloseFallback = document.getElementById('btnCloseFallback');
  const fallbackStage = document.getElementById('fallbackStage');
  const fbHudImg = document.getElementById('fbHudImg');
  const slFallbackSplit = document.getElementById('slFallbackSplit');
  const valFbSplit = document.getElementById('valFbSplit');
  const btnFbHudToggle = document.getElementById('btnFbHudToggle');

  const state = {
    locked: false,
    autoScan: true,
    showHud3d: true,
    showFbHud: true,
    reveal: 1,
    opacity: 0.94,
    scanDir: 1,
    scanPos: 0.05,
    pulsePhase: 0,
    lastTime: 0,
    planeRatio: 0.469
  };

  function syncAspectRatio() {
    if (!assetChassis || !assetChassis.naturalWidth || !assetChassis.naturalHeight) return;
    const ratio = assetChassis.naturalHeight / assetChassis.naturalWidth;
    state.planeRatio = ratio;
    const cw = 1024;
    const ch = Math.max(256, Math.round(cw * ratio));
    if (liveCanvas.width !== cw || liveCanvas.height !== ch) {
      liveCanvas.width = cw;
      liveCanvas.height = ch;
    }
    const hStr = ratio.toFixed(3);
    xrayPlane.setAttribute('height', hStr);
    hudPlane.setAttribute('height', hStr);
    drawLiveFrame(performance.now());
  }

  function markTextureDirty() {
    const mesh = xrayPlane.getObject3D('mesh');
    if (mesh && mesh.material && mesh.material.map) {
      mesh.material.map.needsUpdate = true;
    }
  }

  function drawLiveFrame(now) {
    const W = liveCanvas.width;
    const H = liveCanvas.height;
    const dt = state.lastTime ? Math.min(0.05, (now - state.lastTime) / 1000) : 0.016;
    state.lastTime = now;
    state.pulsePhase += dt * 3.2;

    if (state.autoScan && state.locked) {
      state.scanPos += state.scanDir * dt * 0.42;
      if (state.scanPos >= 1) {
        state.scanPos = 1;
        state.scanDir = -1;
      } else if (state.scanPos <= 0.04) {
        state.scanPos = 0.04;
        state.scanDir = 1;
      }
      state.reveal = state.scanPos;
      const pct = Math.round(state.reveal * 100);
      slXrayReveal.value = String(pct);
      valScanRange.textContent = `${pct}%`;
    }

    ctx.clearRect(0, 0, W, H);

    const cutX = Math.max(0, Math.min(W, Math.round(W * state.reveal)));

    if (cutX > 0 && assetChassis.complete && assetChassis.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, cutX, H);
      ctx.clip();
      ctx.drawImage(assetChassis, 0, 0, W, H);

      const scanlineAlpha = 0.05 + 0.03 * Math.sin(state.pulsePhase);
      ctx.fillStyle = `rgba(103, 232, 249, ${scanlineAlpha.toFixed(3)})`;
      for (let y = 0; y < H; y += 8) {
        ctx.fillRect(0, y, cutX, 2);
      }

      const glowWidth = Math.min(120, cutX);
      const trailGrad = ctx.createLinearGradient(cutX - glowWidth, 0, cutX, 0);
      trailGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      trailGrad.addColorStop(1, 'rgba(103, 232, 249, 0.34)');
      ctx.fillStyle = trailGrad;
      ctx.fillRect(cutX - glowWidth, 0, glowWidth, H);
      ctx.restore();
    }

    if (cutX > 2 && cutX < W - 2) {
      ctx.save();
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 18;
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cutX, 0);
      ctx.lineTo(cutX, H);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cutX - 1, 0, 2, H);
      ctx.restore();
    }

    markTextureDirty();
  }

  function animate(now) {
    if (state.locked) {
      drawLiveFrame(now);
    }
    requestAnimationFrame(animate);
  }

  function setFallbackSplit(pct) {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    document.documentElement.style.setProperty('--fb-split', `${clamped}%`);
    slFallbackSplit.value = String(clamped);
    valFbSplit.textContent = `${clamped}%`;
  }

  function openFallback() {
    fallbackOverlay.classList.remove('is-hidden');
  }

  function closeFallback() {
    fallbackOverlay.classList.add('is-hidden');
  }

  sceneEl.addEventListener('arReady', () => {
    bootOverlay.classList.add('is-ready');
    statusPill.classList.remove('is-error');
    statusText.textContent = 'دوربین را روی خودروی نشریه بگیرید...';
    syncAspectRatio();
  });

  sceneEl.addEventListener('arError', () => {
    bootStatus.textContent = 'دسترسی به دوربین ممکن نشد. از حالت لمسی بدون دوربین استفاده کنید.';
    statusPill.classList.add('is-error');
    statusText.textContent = 'خطا در دسترسی به دوربین';
  });

  carTarget.addEventListener('targetFound', () => {
    state.locked = true;
    state.scanPos = 0.06;
    state.scanDir = 1;
    state.lastTime = performance.now();
    statusPill.classList.add('is-locked');
    statusText.textContent = 'پلتفرم قدیمی شناسایی شد ✓';
    scanReticle.classList.add('is-locked');
    if (navigator.vibrate) {
      try { navigator.vibrate(45); } catch (_) {}
    }
    drawLiveFrame(performance.now());
  });

  carTarget.addEventListener('targetLost', () => {
    state.locked = false;
    statusPill.classList.remove('is-locked');
    statusText.textContent = 'دوربین را روی خودروی نشریه بگیرید...';
    scanReticle.classList.remove('is-locked');
  });

  btnAutoScan.addEventListener('click', () => {
    state.autoScan = !state.autoScan;
    btnAutoScan.classList.toggle('is-active', state.autoScan);
    btnAutoScan.textContent = state.autoScan ? 'اسکن لیزری: روشن' : 'اسکن لیزری: دستی';
  });

  btnToggleHud3d.addEventListener('click', () => {
    state.showHud3d = !state.showHud3d;
    btnToggleHud3d.classList.toggle('is-active', state.showHud3d);
    btnToggleHud3d.textContent = state.showHud3d ? 'برچسب 3D: روشن' : 'برچسب 3D: مخفی';
    hudPlane.setAttribute('visible', state.showHud3d);
  });

  slXrayReveal.addEventListener('input', (e) => {
    const pct = Number(e.target.value);
    state.autoScan = false;
    btnAutoScan.classList.remove('is-active');
    btnAutoScan.textContent = 'اسکن لیزری: دستی';
    state.reveal = pct / 100;
    state.scanPos = state.reveal;
    valScanRange.textContent = `${pct}%`;
    drawLiveFrame(performance.now());
  });

  slXrayOpacity.addEventListener('input', (e) => {
    const pct = Number(e.target.value);
    state.opacity = pct / 100;
    valOpacity.textContent = `${pct}%`;
    xrayPlane.setAttribute('material', 'opacity', state.opacity);
  });

  btnOpenFallback.addEventListener('click', openFallback);
  btnBootFallback.addEventListener('click', openFallback);
  btnCloseFallback.addEventListener('click', closeFallback);

  slFallbackSplit.addEventListener('input', (e) => {
    setFallbackSplit(Number(e.target.value));
  });

  btnFbHudToggle.addEventListener('click', () => {
    state.showFbHud = !state.showFbHud;
    btnFbHudToggle.classList.toggle('is-active', state.showFbHud);
    btnFbHudToggle.textContent = state.showFbHud ? 'نمایش برچسب‌های فنی: روشن' : 'نمایش برچسب‌های فنی: مخفی';
    fbHudImg.classList.toggle('is-hidden', !state.showFbHud);
  });

  let fbDragging = false;
  function updateFallbackFromPointer(e) {
    const rect = fallbackStage.getBoundingClientRect();
    if (!rect.width) return;
    const pct = ((e.clientX - rect.left) / rect.width) * 100;
    setFallbackSplit(pct);
  }

  fallbackStage.addEventListener('pointerdown', (e) => {
    fbDragging = true;
    fallbackStage.setPointerCapture(e.pointerId);
    updateFallbackFromPointer(e);
  });

  fallbackStage.addEventListener('pointermove', (e) => {
    if (!fbDragging) return;
    updateFallbackFromPointer(e);
  });

  fallbackStage.addEventListener('pointerup', () => {
    fbDragging = false;
  });

  if (assetChassis.complete && assetChassis.naturalWidth > 0) {
    syncAspectRatio();
  } else {
    assetChassis.addEventListener('load', syncAspectRatio);
  }

  setFallbackSplit(55);
  requestAnimationFrame(animate);
})();