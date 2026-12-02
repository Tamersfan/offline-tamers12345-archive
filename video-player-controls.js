(() => {
  'use strict';

  const frameIndexUrl = new URL('video-frame-step.js', document.currentScript.src);

  window.mountWatchPlayer = mountWatchPlayer;

  function mountWatchPlayer(video, { signal, captionNames, selectCaption, speeds }) {
    const player = video?.closest('.player');
    const playerWrap = player?.closest('.player-wrap');
    if (!playerWrap) return;
    const listenerOptions = { signal };

    const icons = {
      play: 'M8 5v14l11-7z',
      pause: 'M6 5h4v14H6zm8 0h4v14h-4z',
      volume: 'M3 9v6h4l5 5V4L7 9zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z',
      mute: 'M3 9v6h4l5 5V4L7 9zm11.7.3 2.6 2.7-2.6 2.7 1.4 1.4 2.6-2.7 2.7 2.7 1.4-1.4-2.7-2.7 2.7-2.7-1.4-1.4-2.7 2.7-2.6-2.7z',
      fullscreen: 'M3 3h6v2H5v4H3zm12 0h6v6h-2V5h-4zM3 15h2v4h4v2H3zm16 0h2v6h-6v-2h4z',
      exit: 'M7 3h2v6H3V7h4zm8 0h2v4h4v2h-6zM3 15h6v6H7v-4H3zm12 0h6v2h-4v4h-2z',
      more: 'M12 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm0 7a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm0 7a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
      captions: 'M3 5h18v14H3zm8 4H6v6h5v-1.5H7.5v-3H11zm7 0h-5v6h5v-1.5h-3.5v-3H18z',
      speed: 'M12 2a10 10 0 0 1 0 20v-2a8 8 0 0 0 0-16zm-2 0v2A8 8 0 0 0 4 11H2a10 10 0 0 1 8-9zM2 13h2a8 8 0 0 0 6 7v2a10 10 0 0 1-8-9zm8-6 6 5-6 5z',
      pip: 'M2 4h20v16H2zm2 2v12h16V6zm7 5h7v5h-7z',
      loop: 'M17 2l4 4-4 4V7H7a2 2 0 0 0-2 2v3H3V9a4 4 0 0 1 4-4h10zM7 22l-4-4 4-4v3h10a2 2 0 0 0 2-2v-3h2v3a4 4 0 0 1-4 4H7z',
      back: 'M20 11H7l5-5-1.4-1.4L3.2 12l7.4 7.4L12 18l-5-5h13z',
    };
    const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill-rule="evenodd" d="${icons[name]}"/></svg>`;
    const bar = document.createElement('div');
    bar.className = 'watch-player-controls';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Video controls');
    bar.innerHTML = `
      <div class="watch-player-seek">
        <div class="watch-player-rail" aria-hidden="true">
          <span class="watch-player-progress"></span>
          <span class="watch-player-loop-range" hidden></span>
        </div>
        <input type="range" min="0" max="0" step="any" value="0" aria-label="Seek" disabled>
      </div>
      <div class="watch-player-row">
        <button class="watch-player-icon" type="button" data-control="play" aria-label="Play">${icon('play')}</button>
        <button class="watch-player-icon" type="button" data-control="mute" aria-label="Mute">${icon('volume')}</button>
        <input class="watch-player-volume" type="range" min="0" max="1" step="0.01" aria-label="Volume">
        <span class="watch-player-time" aria-hidden="true">0:00 / 0:00</span>
        <button class="watch-player-icon" type="button" data-control="fullscreen" aria-label="Fullscreen">${icon('fullscreen')}</button>
        <button class="watch-player-icon" type="button" data-control="options" aria-label="More options" title="More options" aria-controls="watchPlayerOptions" aria-expanded="false">${icon('more')}</button>
      </div>
      <div id="watchPlayerOptions" class="watch-player-menu" role="group" aria-label="Video options" hidden>
        <div class="watch-player-menu-main">
          <button class="watch-player-menu-item" type="button" data-control="captions">${icon('captions')}<span>Captions<small data-value="captions">Off</small></span></button>
          <button class="watch-player-menu-item" type="button" data-control="speed">${icon('speed')}<span>Playback speed</span></button>
          <button class="watch-player-menu-item" type="button" data-control="pip">${icon('pip')}<span>Picture in picture</span></button>
          <button class="watch-player-menu-item" id="watchPlayerLoopButton" type="button" aria-controls="videoLoopControls" aria-expanded="false">${icon('loop')}<span>Loop video</span></button>
        </div>
        <div class="watch-player-menu-sub" hidden></div>
      </div>
      <p class="watch-player-status" role="status" hidden></p>`;
    player.append(bar);
    const skipFeedback = document.createElement('div');
    skipFeedback.className = 'watch-player-skip';
    skipFeedback.setAttribute('aria-hidden', 'true');
    skipFeedback.hidden = true;
    player.append(skipFeedback);

    const find = selector => bar.querySelector(selector);
    const control = name => find(`[data-control="${name}"]`);
    const play = control('play');
    const mute = control('mute');
    const fullscreen = control('fullscreen');
    const options = control('options');
    const captions = control('captions');
    const speed = control('speed');
    const pip = control('pip');
    const loop = find('#watchPlayerLoopButton');
    const menu = find('.watch-player-menu');
    const mainMenu = find('.watch-player-menu-main');
    const subMenu = find('.watch-player-menu-sub');
    const seek = find('.watch-player-seek input');
    const volume = find('.watch-player-volume');
    const time = find('.watch-player-time');
    const rangeMarker = find('.watch-player-loop-range');
    const status = find('.watch-player-status');
    let selectedCaption = '';
    let activeRange = null;
    let submenuTrigger = null;
    let hideTimer;
    let statusTimer;
    let skipTimer;
    let skipTotal = 0;
    let frameIndex = null;
    let frameSource = '';
    let pendingFrameSteps = 0;
    let stepping = false;
    let frameGeneration = 0;

    const finiteDuration = () => Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
    const percent = (value, duration) => duration ? Math.min(100, Math.max(0, value / duration * 100)) : 0;
    function formatTime(value) {
      const seconds = Math.floor(Math.max(0, value));
      const hours = Math.floor(seconds / 3600);
      const minutes = Math.floor(seconds / 60) % 60;
      const remainder = String(seconds % 60).padStart(2, '0');
      return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${remainder}` : `${minutes}:${remainder}`;
    }

    function syncTimeline() {
      const duration = finiteDuration();
      const current = video.currentTime;
      seek.disabled = !duration;
      seek.max = duration;
      seek.value = current;
      const clock = `${formatTime(current)} / ${formatTime(duration)}`;
      time.textContent = clock;
      seek.setAttribute('aria-valuetext', clock);
      bar.style.setProperty('--watch-progress', `${percent(current, duration)}%`);
      rangeMarker.hidden = !activeRange || !duration;
      if (!rangeMarker.hidden) {
        const start = percent(activeRange.start, duration);
        const end = percent(activeRange.end, duration);
        rangeMarker.style.left = `${start}%`;
        rangeMarker.style.width = `${end - start}%`;
        seek.setAttribute('aria-description', `Loop range ${formatTime(activeRange.start)} to ${formatTime(activeRange.end)}`);
      } else {
        seek.removeAttribute('aria-description');
      }
    }

    function showStatus(message) {
      status.textContent = message;
      status.hidden = false;
      showControls();
      clearTimeout(statusTimer);
      statusTimer = setTimeout(() => { status.hidden = true; }, 4000);
    }

    function showControls() {
      bar.classList.remove('watch-player-idle');
      clearTimeout(hideTimer);
      if (!video.paused && menu.hidden) {
        hideTimer = setTimeout(() => {
          if (!video.paused && menu.hidden && !bar.querySelector(':focus-visible')) {
            bar.classList.add('watch-player-idle');
          }
        }, 2600);
      }
    }

    function setIcon(button, name, label) {
      button.innerHTML = icon(name);
      button.setAttribute('aria-label', label);
      button.title = label;
    }

    function syncPlayback() {
      const paused = video.paused || video.ended;
      setIcon(play, paused ? 'play' : 'pause', paused ? 'Play' : 'Pause');
      showControls();
    }

    function syncVolume() {
      const silent = video.muted || video.volume === 0;
      setIcon(mute, silent ? 'mute' : 'volume', silent ? 'Unmute' : 'Mute');
      volume.value = video.muted ? 0 : video.volume;
    }

    function togglePlayback() {
      if (video.paused || video.ended) {
        video.play().catch(() => showStatus('Playback could not start. Try again.'));
      } else {
        video.pause();
      }
    }

    function toggleMute() {
      if (video.volume === 0) {
        video.volume = 1;
        video.muted = false;
      } else {
        video.muted = !video.muted;
      }
    }

    function cancelFrameSteps() {
      pendingFrameSteps = 0;
      frameGeneration++;
    }

    function discardFrameIndex() {
      cancelFrameSteps();
      frameIndex?.then(index => index.dispose()).catch(() => {});
      frameIndex = null;
      frameSource = '';
    }

    function frameIndexFor(source) {
      if (frameSource !== source) {
        frameIndex?.then(index => index.dispose()).catch(() => {});
        frameSource = source;
        frameIndex = null;
      }
      frameIndex ??= import(frameIndexUrl.href).then(module => module.openFrameIndex(source));
      return frameIndex;
    }

    async function stepFrame(direction) {
      if (!finiteDuration() || !video.currentSrc) return;
      video.pause();
      pendingFrameSteps = Math.max(-12, Math.min(12, pendingFrameSteps + direction));
      if (stepping) return;
      stepping = true;
      try {
        while (pendingFrameSteps) {
          const step = Math.sign(pendingFrameSteps);
          pendingFrameSteps -= step;
          const generation = frameGeneration;
          const source = video.currentSrc;
          const time = video.currentTime;
          try {
            const index = await frameIndexFor(source);
            const target = await index.adjacentFrame(time, step, video.duration);
            if (target !== null && generation === frameGeneration && source === video.currentSrc &&
                video.paused && Math.abs(video.currentTime - time) < 0.002) {
              // Seek slightly inside the frame so rounding cannot select its predecessor.
              video.currentTime = Math.max(0, Math.min(video.duration, target + 0.0005));
            }
          } catch {
            if (generation === frameGeneration) {
              discardFrameIndex();
              showStatus('Frame stepping is unavailable for this video.');
            }
          }
        }
      } finally {
        stepping = false;
      }
    }

    function skipBy(delta) {
      const duration = finiteDuration();
      if (!duration) return;
      const target = Math.max(0, Math.min(duration, video.currentTime + delta));
      if (target === video.currentTime) return;
      cancelFrameSteps();
      video.currentTime = target;
      skipTotal = Math.sign(skipTotal) === Math.sign(delta) ? skipTotal + delta : delta;
      skipFeedback.dataset.direction = delta > 0 ? 'forward' : 'backward';
      skipFeedback.textContent = `${skipTotal > 0 ? '+' : '−'}${Math.abs(skipTotal)}`;
      skipFeedback.hidden = false;
      clearTimeout(skipTimer);
      skipTimer = setTimeout(() => {
        skipTotal = 0;
        skipFeedback.hidden = true;
      }, 900);
    }

    function changeVolume(delta) {
      if (video.muted && delta < 0) return;
      const level = video.muted ? 0 : video.volume;
      video.volume = Math.max(0, Math.min(1, Math.round((level + delta) * 100) / 100));
      video.muted = false;
    }

    function syncMenu() {
      find('[data-value="captions"]').textContent = selectedCaption || 'Off';
      captions.disabled = !captionNames.length || video.readyState < HTMLMediaElement.HAVE_METADATA;
      pip.hidden = !canPictureInPicture();
    }

    function showMainMenu(focusTarget) {
      subMenu.hidden = true;
      mainMenu.hidden = false;
      submenuTrigger = null;
      focusTarget?.focus();
    }

    function closeMenu(restoreFocus = false) {
      if (menu.hidden) return;
      menu.hidden = true;
      options.setAttribute('aria-expanded', 'false');
      showMainMenu();
      if (restoreFocus) options.focus();
      showControls();
    }

    function openSubMenu(trigger, title, entries) {
      submenuTrigger = trigger;
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'watch-player-menu-item watch-player-menu-back';
      back.innerHTML = icon('back');
      const heading = document.createElement('span');
      heading.textContent = title;
      back.append(heading);
      back.addEventListener('click', () => showMainMenu(trigger));
      subMenu.replaceChildren(back);
      for (const entry of entries) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'watch-player-menu-item watch-player-menu-choice';
        button.setAttribute('aria-pressed', String(entry.selected));
        button.textContent = entry.label;
        button.addEventListener('click', () => {
          entry.select();
          syncMenu();
          closeMenu(true);
        });
        subMenu.append(button);
      }
      mainMenu.hidden = true;
      subMenu.hidden = false;
      (subMenu.querySelector('[aria-pressed="true"]') || back).focus();
    }

    function openCaptions() {
      const select = language => {
        selectedCaption = language;
        selectCaption(language);
      };
      openSubMenu(captions, 'Captions', [
        { label: 'Off', selected: !selectedCaption, select: () => select('') },
        ...captionNames.map(language => ({
          label: language,
          selected: selectedCaption === language,
          select: () => select(language),
        })),
      ]);
    }

    function openSpeed() {
      openSubMenu(speed, 'Playback speed', speeds.map(rate => ({
        label: rate === 1 ? 'Normal' : `${rate}×`,
        selected: video.playbackRate === rate,
        select: () => { video.defaultPlaybackRate = video.playbackRate = rate; },
      })));
    }

    function canPictureInPicture() {
      return !video.disablePictureInPicture && (
        Boolean(document.pictureInPictureEnabled && video.requestPictureInPicture) ||
        Boolean(video.webkitSupportsPresentationMode?.('picture-in-picture'))
      );
    }

    async function togglePictureInPicture() {
      try {
        if (document.pictureInPictureElement === video) await document.exitPictureInPicture();
        else if (document.pictureInPictureEnabled && video.requestPictureInPicture) await video.requestPictureInPicture();
        else if (video.webkitSupportsPresentationMode?.('picture-in-picture')) {
          video.webkitSetPresentationMode(video.webkitPresentationMode === 'picture-in-picture' ? 'inline' : 'picture-in-picture');
        }
      } catch {
        showStatus('Picture in picture is unavailable for this video.');
      }
    }

    const fullscreenElement = () => document.fullscreenElement || document.webkitFullscreenElement;
    function syncFullscreen() {
      const active = fullscreenElement() === playerWrap;
      setIcon(fullscreen, active ? 'exit' : 'fullscreen', active ? 'Exit fullscreen' : 'Fullscreen');
    }

    async function toggleFullscreen() {
      try {
        if (fullscreenElement()) {
          await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
        } else if (document.fullscreenEnabled && playerWrap.requestFullscreen) {
          await playerWrap.requestFullscreen();
        } else if (document.webkitFullscreenEnabled && playerWrap.webkitRequestFullscreen) {
          await playerWrap.webkitRequestFullscreen();
        } else if (video.webkitEnterFullscreen) {
          video.controls = true;
          try {
            video.webkitEnterFullscreen();
          } catch (error) {
            video.controls = false;
            throw error;
          }
        }
      } catch {
        showStatus('Fullscreen is unavailable for this video.');
      }
    }

    play.addEventListener('click', togglePlayback);
    mute.addEventListener('click', toggleMute);
    volume.addEventListener('input', () => {
      video.volume = Number(volume.value);
      video.muted = false;
    });
    seek.addEventListener('input', () => {
      cancelFrameSteps();
      video.currentTime = Number(seek.value);
    });
    fullscreen.addEventListener('click', toggleFullscreen);
    options.addEventListener('click', () => {
      if (!menu.hidden) {
        closeMenu(true);
        return;
      }
      syncMenu();
      menu.hidden = false;
      options.setAttribute('aria-expanded', 'true');
      mainMenu.querySelector('button:not(:disabled):not([hidden])')?.focus();
      showControls();
    });
    captions.addEventListener('click', openCaptions);
    speed.addEventListener('click', openSpeed);
    pip.addEventListener('click', () => {
      togglePictureInPicture();
      closeMenu(true);
    });
    loop.addEventListener('click', () => closeMenu(true));
    document.addEventListener('pointerdown', event => {
      if (!menu.hidden && !menu.contains(event.target) && !options.contains(event.target)) closeMenu();
    }, listenerOptions);
    player.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !menu.hidden) {
        event.stopPropagation();
        if (submenuTrigger) showMainMenu(submenuTrigger);
        else closeMenu(true);
      }
    }, listenerOptions);
    document.addEventListener('keydown', event => {
      if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey ||
          !video.currentSrc || !player.getClientRects().length || !menu.hidden) return;
      const target = event.target;
      if (target !== seek && target.closest?.('input, textarea, select, [contenteditable], [role="textbox"], [role="slider"]')) return;
      const key = event.key.toLowerCase();
      if (key === ' ' || key === 'k') {
        if (key === ' ' && target.closest?.('button, a[href], summary, [role="button"]')) return;
        if (!event.repeat) togglePlayback();
      } else if (key === 'm') toggleMute();
      else if (key === 'f') toggleFullscreen();
      else if (key === 'arrowleft' || key === 'arrowright') skipBy(key === 'arrowleft' ? -5 : 5);
      else if ((key === 'arrowup' || key === 'arrowdown') && !volume.hidden) changeVolume(key === 'arrowup' ? 0.05 : -0.05);
      else if (key === ',' || key === '<') stepFrame(-1);
      else if (key === '.' || key === '>') stepFrame(1);
      else return;
      event.preventDefault();
      showControls();
    }, listenerOptions);
    player.addEventListener('pointermove', showControls, listenerOptions);
    player.addEventListener('pointerdown', showControls, listenerOptions);
    bar.addEventListener('focusin', showControls);
    video.addEventListener('click', () => {
      if (!video.controls) togglePlayback();
    });
    for (const event of ['play', 'pause', 'ended']) video.addEventListener(event, syncPlayback, listenerOptions);
    video.addEventListener('play', () => {
      if (!video.paused) cancelFrameSteps();
    }, listenerOptions);
    video.addEventListener('emptied', discardFrameIndex, listenerOptions);
    window.addEventListener('pagehide', discardFrameIndex, listenerOptions);
    for (const event of ['durationchange', 'timeupdate', 'seeking', 'emptied']) {
      video.addEventListener(event, syncTimeline, listenerOptions);
    }
    video.addEventListener('volumechange', syncVolume, listenerOptions);
    video.addEventListener('loadedmetadata', syncMenu, listenerOptions);
    video.addEventListener('webkitendfullscreen', () => { video.controls = false; });
    video.addEventListener('tamers-video-loop-change', event => {
      activeRange = event.detail;
      syncTimeline();
    }, listenerOptions);
    document.addEventListener('fullscreenchange', syncFullscreen, listenerOptions);
    document.addEventListener('webkitfullscreenchange', syncFullscreen, listenerOptions);

    volume.hidden = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    fullscreen.hidden = !document.fullscreenEnabled && !document.webkitFullscreenEnabled && !video.webkitEnterFullscreen;
    const resizeObserver = new ResizeObserver(entries => {
      bar.style.setProperty('--watch-player-height', `${entries[0].contentRect.height}px`);
    });
    resizeObserver.observe(player);
    signal.addEventListener('abort', () => {
      resizeObserver.disconnect();
      discardFrameIndex();
      clearTimeout(hideTimer);
      clearTimeout(statusTimer);
      clearTimeout(skipTimer);
      bar.remove();
      skipFeedback.remove();
      player.classList.remove('watch-player-custom');
      player.removeAttribute('tabindex');
      player.removeAttribute('aria-label');
    }, { once: true });
    syncPlayback();
    syncVolume();
    syncTimeline();
    syncFullscreen();
    syncMenu();
    player.tabIndex = 0;
    player.setAttribute('aria-label', 'Video player');
    player.classList.add('watch-player-custom');
    video.controls = false;
    return loop;
  }
})();
