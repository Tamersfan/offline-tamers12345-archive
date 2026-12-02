(() => {
  'use strict';

  window.mountVideoLoop = mountVideoLoop;

  function mountVideoLoop(video, loopButton, signal) {
    const playerWrap = video.closest('.player-wrap');
    if (!playerWrap || !loopButton) return;
    const listenerOptions = { signal };

    const units = [
      { name: 'hours', seconds: 3600 },
      { name: 'minutes', seconds: 60 },
      { name: 'seconds', seconds: 1 },
    ];
    const controls = document.createElement('section');
    controls.id = 'videoLoopControls';
    controls.className = 'video-loop-controls';
    controls.hidden = true;
    controls.setAttribute('aria-label', 'Video loop controls');
    const timeGroup = label => `
      <div class="video-loop-time" role="group" aria-label="${label}">
        <span aria-hidden="true">${label}:</span>
        ${units.map(unit => `
          <span class="video-loop-unit" ${unit.seconds > 1 ? 'hidden' : ''}>
            <input type="number" inputmode="numeric" min="0" step="1"
              ${unit.seconds < 3600 ? 'max="59"' : ''}
              value="0" disabled aria-label="${label} ${unit.name}" aria-describedby="videoLoopStatus">
          </span>`).join('')}
      </div>`;
    controls.innerHTML = `
      <div class="video-loop-row">
        ${timeGroup('Start')}
        ${timeGroup('End')}
        <label class="video-loop-toggle">
          <input type="checkbox" role="switch" aria-label="Loop video" aria-describedby="videoLoopStatus">
        </label>
      </div>
      <p id="videoLoopStatus" role="status" hidden></p>`;
    playerWrap.append(controls);

    const [startGroup, endGroup] = controls.querySelectorAll('.video-loop-time');
    const startFields = [...startGroup.querySelectorAll('input')];
    const endFields = [...endGroup.querySelectorAll('input')];
    const enabled = controls.querySelector('input[type="checkbox"]');
    const status = controls.querySelector('#videoLoopStatus');
    let section = null;
    let previewing = false;
    let durationLimit = null;

    loopButton.addEventListener('click', () => {
      controls.hidden = !controls.hidden;
      loopButton.setAttribute('aria-expanded', String(!controls.hidden));
      refreshLoop();
      keepWithinSection();
      if (!controls.hidden) enabled.focus();
    });

    function readTime(fields) {
      return fields.reduce((total, field, index) => {
        if (field.parentElement.hidden) return total;
        return field.validity.valid ? total + field.valueAsNumber * units[index].seconds : NaN;
      }, 0);
    }

    function updateDuration() {
      const duration = video.duration;
      if (Number.isFinite(duration) && duration > 0) {
        const followsEnd = durationLimit === null || readTime(endFields) === durationLimit;
        durationLimit = Math.floor(duration);
        units.forEach(({ seconds }, index) => {
          for (const field of [startFields[index], endFields[index]]) {
            field.parentElement.hidden = seconds > 1 && duration < seconds;
            field.disabled = false;
          }
          if (followsEnd) {
            const value = Math.floor(durationLimit / seconds);
            endFields[index].value = seconds === 3600 ? value : value % 60;
          }
        });
      }
      refreshLoop();
    }

    function refreshLoop() {
      const duration = video.duration;
      const start = readTime(startFields);
      const endTime = readTime(endFields);
      const followsEnd = durationLimit === null || endTime === durationLimit;
      const end = followsEnd ? duration : endTime;
      let message = '';

      section = null;
      video.loop = false;
      startGroup.removeAttribute('aria-invalid');
      endGroup.removeAttribute('aria-invalid');

      if (!controls.hidden && enabled.checked) {
        if (!Number.isFinite(start)) {
          startGroup.setAttribute('aria-invalid', 'true');
          message = 'Enter a valid start timestamp.';
        } else if (!Number.isFinite(endTime)) {
          endGroup.setAttribute('aria-invalid', 'true');
          message = 'Enter a valid end timestamp.';
        } else if (start === 0 && followsEnd) {
          video.loop = !previewing;
        } else if (!Number.isFinite(duration) || duration <= 0) {
          message = 'Wait for the video to load to loop a section.';
        } else if (start >= duration) {
          startGroup.setAttribute('aria-invalid', 'true');
          message = 'Start must be before the end of the video.';
        } else if (end <= start || end > duration) {
          endGroup.setAttribute('aria-invalid', 'true');
          message = 'End must be after Start and within the video.';
        } else if (!previewing) {
          section = { start, end };
        }
      }

      status.textContent = message;
      status.hidden = !message;
      const activeRange = section || (video.loop && Number.isFinite(duration) && duration > 0 ? { start: 0, end: duration } : null);
      video.dispatchEvent(new CustomEvent('tamers-video-loop-change', { detail: activeRange }));
    }

    function keepWithinSection() {
      if (!section || video.paused || video.ended || video.seeking) return;
      if (video.currentTime < section.start - 0.02 || video.currentTime >= section.end) {
        video.currentTime = section.start;
      }
    }

    controls.addEventListener('change', () => {
      refreshLoop();
      keepWithinSection();
    });
    for (const input of [...startFields, ...endFields]) {
      input.addEventListener('keydown', event => {
        if (event.key === 'Enter') input.blur();
      });
    }
    video.addEventListener('durationchange', updateDuration, listenerOptions);
    video.addEventListener('play', keepWithinSection, listenerOptions);
    video.addEventListener('seeked', keepWithinSection, listenerOptions);
    video.addEventListener('timeupdate', keepWithinSection, listenerOptions);
    video.addEventListener('ended', event => {
      if (!section) return;
      event.stopImmediatePropagation();
      video.currentTime = section.start;
      video.play().catch(() => {});
    }, { signal, capture: true });
    video.addEventListener('tamers-clip-preview-change', event => {
      previewing = event.detail;
      refreshLoop();
    }, listenerOptions);
    signal.addEventListener('abort', () => {
      video.loop = false;
      controls.remove();
    }, { once: true });
    updateDuration();
  }
})();
