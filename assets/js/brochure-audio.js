(() => {
  'use strict';
  const audio = document.getElementById('brochure-recording');
  const player = document.querySelector('.brochure-audio-player');
  if (!audio || !player) return;
  const labels = JSON.parse(player.dataset.labels);
  const play = player.querySelector('.brochure-play');
  const icon = play.querySelector('svg');
  const playIcon = icon.innerHTML;
  const pauseIcon = '<path d="M7 5h3v14H7zM14 5h3v14h-3z" fill="currentColor" stroke="none" />';
  const seek = player.querySelector('.brochure-seek');
  const volume = player.querySelector('.brochure-volume-range');
  const speed = player.querySelector('select');
  const mute = player.querySelector('.brochure-mute');
  const volumeIcon = mute.querySelector('svg');
  const unmutedIcon = volumeIcon.innerHTML;
  const elapsed = player.querySelector('.brochure-audio-time');
  const duration = player.querySelector('.brochure-audio-duration');
  const feedback = document.getElementById('brochure-audio-feedback');
  const current = document.querySelector('.brochure-current-track');
  const chapters = [...document.querySelectorAll('.brochure-audio-chapters button[data-src]')];
  const main = { src: audio.querySelector('source').src, title: labels.full, duration: Number(audio.dataset.duration) };
  let track = main;
  let controller;
  let localSource;
  let loading = false;
  let previewing = false;
  let rememberedVolume = audio.volume || 1;
  const time = seconds => {
    const value = Math.max(0, Math.round(seconds || 0));
    return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
  };
  const fill = input => {
    const percent = 100 * (Number(input.value) - Number(input.min)) / (Number(input.max) - Number(input.min));
    input.style.setProperty('--range-fill', `${Math.max(0, Math.min(100, percent))}%`);
  };
  const update = () => {
    if (previewing) return;
    const length = localSource && Number.isFinite(audio.duration) ? audio.duration : track.duration;
    const position = localSource ? audio.currentTime : 0;
    elapsed.textContent = time(position);
    duration.textContent = time(length);
    seek.max = length;
    seek.disabled = loading || !localSource || !!audio.error;
    seek.value = position;
    fill(seek);
    seek.setAttribute('aria-valuetext', `${time(position)} ${labels.of} ${time(length)}`);
  };
  const playbackState = () => {
    const playing = !audio.paused && !audio.ended;
    play.disabled = loading;
    play.setAttribute('aria-label', playing ? `${labels.pause}: ${track.title}` : track === main ? labels.play_full : `${labels.play}: ${track.title}`);
    icon.innerHTML = playing ? pauseIcon : playIcon;
    chapters.forEach(button => {
      const selected = track.button === button;
      button.closest('li').classList.toggle('is-current', selected);
      button.setAttribute('aria-label', `${selected && playing ? labels.pause : labels.play} ${labels.chapter} ${button.dataset.title}`);
      button.querySelector('svg').innerHTML = selected && playing ? pauseIcon : playIcon;
    });
  };
  const error = () => {
    if (loading) return;
    feedback.textContent = labels.error;
    feedback.hidden = false;
    playbackState();
  };
  // Only the selected recording is buffered. Abort obsolete loads when a
  // reader switches tracks; all playback uses one audio element.
  const start = async () => {
    if (loading) return;
    const request = new AbortController();
    controller = request;
    const { signal } = request;
    try {
      if (!localSource || audio.error) {
        loading = true;
        playbackState();
        update();
        feedback.textContent = labels.loading;
        feedback.hidden = false;
        const response = await fetch(track.src, { signal });
        if (!response.ok) throw new Error('Audio request failed');
        const bytes = await response.arrayBuffer();
        signal.throwIfAborted();
        if (localSource) URL.revokeObjectURL(localSource);
        localSource = URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' }));
        await new Promise((resolve, reject) => {
          const cleanup = () => {
            clearTimeout(timer);
            audio.removeEventListener('loadedmetadata', ready);
            audio.removeEventListener('error', failed);
            signal.removeEventListener('abort', aborted);
          };
          const ready = () => { cleanup(); resolve(); };
          const failed = () => { cleanup(); reject(new Error('Audio could not be loaded')); };
          const aborted = () => { cleanup(); reject(new DOMException('Cancelled', 'AbortError')); };
          const timer = setTimeout(failed, 30000);
          audio.addEventListener('loadedmetadata', ready);
          audio.addEventListener('error', failed);
          signal.addEventListener('abort', aborted, { once: true });
          audio.src = localSource;
          audio.load();
        });
      }
      signal.throwIfAborted();
      audio.playbackRate = Number(speed.value);
      if (audio.ended) audio.currentTime = 0;
      await audio.play();
      signal.throwIfAborted();
      feedback.hidden = true;
    } catch (exception) {
      if (!signal.aborted) {
        loading = false;
        if (exception.name !== 'AbortError') {
          if (localSource) URL.revokeObjectURL(localSource);
          localSource = null;
          error();
        }
      }
    } finally {
      if (controller === request) { loading = false; update(); playbackState(); }
    }
  };
  const select = next => {
    controller?.abort();
    audio.pause();
    audio.removeAttribute('src');
    // Remove the native fallback source after enhancement so reset never
    // starts a competing request for the full publication.
    audio.querySelector('source')?.remove();
    audio.load();
    if (localSource) URL.revokeObjectURL(localSource);
    localSource = null;
    loading = false;
    previewing = false;
    track = next;
    current.querySelector('span').textContent = `${labels.now} ${track.title}`;
    current.querySelector('button').hidden = track === main;
    feedback.hidden = true;
    update();
    playbackState();
    start();
  };
  play.addEventListener('click', () => { if (!audio.paused) audio.pause(); else start(); });
  chapters.forEach(button => {
    button.disabled = false;
    button.addEventListener('click', () => {
      if (track.button === button) { if (!audio.paused) audio.pause(); else start(); }
      else select({ ...button.dataset, duration: Number(button.dataset.duration), button });
    });
  });
  current.hidden = false;
  current.querySelector('button').addEventListener('click', () => select(main));
  seek.addEventListener('input', () => {
    previewing = true;
    elapsed.textContent = time(Number(seek.value));
    seek.setAttribute('aria-valuetext', `${time(Number(seek.value))} ${labels.of} ${duration.textContent}`);
    fill(seek);
  });
  seek.addEventListener('change', () => {
    previewing = false;
    try { audio.currentTime = Number(seek.value); } catch { error(); }
    update();
  });
  seek.addEventListener('pointercancel', () => { previewing = false; update(); });
  volume.addEventListener('input', () => { audio.volume = Number(volume.value) / 100; audio.muted = audio.volume === 0; });
  speed.addEventListener('change', () => { audio.playbackRate = Number(speed.value); });
  const syncVolume = () => {
    const muted = audio.muted || audio.volume === 0;
    if (audio.volume > 0) rememberedVolume = audio.volume;
    volume.value = muted ? 0 : audio.volume * 100;
    fill(volume);
    mute.setAttribute('aria-pressed', String(muted));
    mute.setAttribute('aria-label', muted ? labels.unmute : labels.mute);
    volumeIcon.innerHTML = muted
      ? '<path d="M3 9h4l5-5v16l-5-5H3Z" fill="currentColor" stroke="none" /><path d="m3 3 18 18" />'
      : unmutedIcon;
  };
  mute.addEventListener('click', () => {
    if (audio.muted || audio.volume === 0) {
      audio.volume = rememberedVolume;
      audio.muted = false;
    } else audio.muted = true;
    syncVolume();
  });
  audio.addEventListener('volumechange', syncVolume);

  for (const event of ['loadedmetadata', 'durationchange', 'timeupdate', 'ended']) audio.addEventListener(event, update);
  for (const event of ['play', 'pause', 'ended']) audio.addEventListener(event, playbackState);
  audio.addEventListener('error', error);
  audio.addEventListener('playing', () => { feedback.hidden = true; });
  // A single playing recording at a time, including future chapter players.
  document.addEventListener('play', event => {
    if (!(event.target instanceof HTMLMediaElement)) return;
    document.querySelectorAll('audio').forEach(other => { if (other !== event.target) other.pause(); });
  }, true);
  audio.controls = false;
  audio.hidden = true;
  player.hidden = false;
  update();
  syncVolume();
  playbackState();
})();
