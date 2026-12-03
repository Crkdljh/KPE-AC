'use strict';

const byId = (id) => document.getElementById(id);
const video = byId('video');
const viewer = byId('rollout');
const chart = byId('trace');
const scrub = byId('scrub');
const sceneSelect = byId('scene-select');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const scenes = {
  cabinet: {
    ...window.KPE_ROLLOUT,
    video: 'assets/rollout.mp4',
    poster: 'assets/rollout-poster.webp'
  },
  coffee: {
    ...window.KPE_EXTRAS.coffee,
    instruction: 'Pick the mug from the counter and place it under the coffee machine dispenser.'
  },
  stove: {
    ...window.KPE_EXTRAS.stove,
    instruction: 'Turn on the rear left burner of the stove.'
  }
};

let scene = scenes.cabinet;
let geometry;
let plotNodes;
let currentFrame = -1;
let frameCallback = null;
let pendingFrame = null;
let rate = 1;
let autoplayPending = !reducedMotion.matches;

function frameStep(index) {
  return scene.frameSteps?.[index] ?? Math.min(index * scene.stepStride, scene.steps - 1);
}

function nearestFrame(step) {
  let best = 0;
  for (let i = 1; i < scene.frameCount; i++) {
    if (Math.abs(frameStep(i) - step) < Math.abs(frameStep(best) - step)) best = i;
  }
  return best;
}

function svgNode(tag, attrs, parent = chart, label = '') {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
  if (label) element.textContent = label;
  parent.append(element);
  return element;
}

function drawTrace() {
  const width = chart.clientWidth;
  const height = chart.clientHeight;
  if (!width || !height) return;
  chart.replaceChildren();
  chart.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
  const left = width < 200 ? 17 : 22;
  const right = width - 4;
  const top = 8;
  const bottom = height - 17;
  const last = scene.steps - 1;
  const x = (step) => left + (right - left) * step / last;
  const y = (actions) => bottom - (bottom - top) * actions / 50;
  geometry = {left, right, x, y};

  for (const n of (height < 116 ? [0, 25, 50] : [0, 10, 20, 30, 40, 50])) {
    svgNode('line', {x1:left, x2:right, y1:y(n), y2:y(n), class:'axis-grid'});
    svgNode('text', {x:left - 4, y:y(n) + 3, 'text-anchor':'end'}, chart, String(n));
  }
  const xTicks = width >= 225 ? [0, 100, 200, 300] : [0, Math.round(last / 2)];
  xTicks.push(last);
  for (const n of xTicks) {
    const anchor = n === 0 ? 'start' : n === last ? 'end' : 'middle';
    svgNode('text', {x:x(n), y:height - 2, 'text-anchor':anchor}, chart, String(n));
  }

  function staircase(key) {
    const values = scene.decisions;
    let d = 'M ' + x(0) + ' ' + y(values[0][key]);
    for (const query of values.slice(1)) d += ' H ' + x(query.step) + ' V ' + y(query[key]);
    return d + ' H ' + x(last);
  }

  const candidatePath = staircase('candidate');
  const executedPath = staircase('executed');
  svgNode('path', {d:executedPath + ' V ' + bottom + ' H ' + left + ' Z', fill:'#6496f3', opacity:'.09'});
  svgNode('path', {d:candidatePath, class:'chart-line trace-candidate'});
  svgNode('path', {d:executedPath, class:'chart-line trace-executed'});
  plotNodes = {
    cursor: svgNode('line', {y1:top - 3, y2:bottom, class:'cursor'}),
    candidate: svgNode('circle', {r:3.4, fill:'#15202e', stroke:'#ffb471', 'stroke-width':1.8}),
    executed: svgNode('circle', {r:2.5, fill:'#94bbff', stroke:'#15202e', 'stroke-width':1})
  };
  showFrame(Math.max(0, currentFrame), true);
}

function timecode(seconds) {
  const tenths = Math.floor(seconds * 10 + .0001);
  const whole = Math.floor(tenths / 10);
  return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0') + '.' + (tenths % 10);
}

function showFrame(index, redraw = false) {
  const frame = Math.min(scene.frameCount - 1, Math.max(0, index));
  if (frame === currentFrame && !redraw) return;
  currentFrame = frame;
  const step = frameStep(frame);
  let queryIndex = 0;
  while (queryIndex + 1 < scene.decisions.length && scene.decisions[queryIndex + 1].step <= step) queryIndex++;
  const query = scene.decisions[queryIndex];
  if (geometry && plotNodes) {
    const cursor = geometry.x(step);
    plotNodes.cursor.setAttribute('x1', cursor);
    plotNodes.cursor.setAttribute('x2', cursor);
    for (const key of ['candidate', 'executed']) {
      plotNodes[key].setAttribute('cx', cursor);
      plotNodes[key].setAttribute('cy', geometry.y(query[key]));
    }
  }
  byId('candidate-value').textContent = query.candidate;
  byId('executed-value').textContent = query.executed;
  byId('step-value').textContent = step + ' / ' + (scene.steps - 1);
  byId('query-count').textContent = 'Q ' + String(queryIndex + 1).padStart(2, '0') + '/' + scene.decisions.length;
  scrub.value = frame;
  scrub.style.setProperty('--progress', (100 * frame / (scene.frameCount - 1)) + '%');
  scrub.setAttribute('aria-valuetext', 'Step ' + step + ' of ' + (scene.steps - 1) + '. Candidate ' + query.candidate + ', executed ' + query.executed + ' actions.');
  const duration = scene.frameCount / scene.fps;
  const elapsed = frame === scene.frameCount - 1 ? duration : frame / scene.fps;
  byId('time').textContent = timecode(elapsed) + ' / ' + timecode(duration);
}

function updateFromTime(t) {
  showFrame(Math.floor(t * scene.fps + .0001));
}

function stopFrameLoop() {
  if (frameCallback === null) return;
  if (video.cancelVideoFrameCallback) video.cancelVideoFrameCallback(frameCallback);
  else cancelAnimationFrame(frameCallback);
  frameCallback = null;
}

function startFrameLoop() {
  stopFrameLoop();
  const nextFrame = (now, metadata) => {
    frameCallback = null;
    if (video.paused || video.ended) return;
    if (!video.seeking) updateFromTime(metadata ? metadata.mediaTime : video.currentTime);
    schedule();
  };
  const schedule = () => {
    frameCallback = video.requestVideoFrameCallback ? video.requestVideoFrameCallback(nextFrame) : requestAnimationFrame(nextFrame);
  };
  schedule();
}

function setPlayButton(playing) {
  const label = playing ? 'Pause rollout' : 'Play rollout';
  byId('play').setAttribute('aria-label', label);
  byId('play').title = label;
  byId('play-glyph').setAttribute('href', playing ? '#pause-icon' : '#play-icon');
}

function playClip() {
  pendingFrame = null;
  if (video.ended) video.currentTime = 0;
  video.play().catch((error) => {
    setPlayButton(!video.paused);
    if (error.name === 'NotSupportedError') byId('playback-error').hidden = false;
  });
}

function commitPendingSeek() {
  if (pendingFrame === null || video.readyState < 1) return;
  const time = (pendingFrame + .1) / scene.fps;
  // A freshly selected recording can have metadata before it has a seekable range.
  for (let i = 0; i < video.seekable.length; i++) {
    if (time < video.seekable.start(i) || time > video.seekable.end(i)) continue;
    if (Math.abs(video.currentTime - time) > .05 / scene.fps) video.currentTime = time;
    else if (!video.seeking) pendingFrame = null;
    return;
  }
}

function seekFrame(index) {
  autoplayPending = false;
  video.pause();
  pendingFrame = Math.max(0, Math.min(scene.frameCount - 1, index));
  showFrame(pendingFrame);
  commitPendingSeek();
}

function switchScene(key, autoplay) {
  autoplayPending = false;
  pendingFrame = null;
  stopFrameLoop();
  video.pause();
  scene = scenes[key];
  sceneSelect.value = key;
  currentFrame = -1;
  video.poster = scene.poster;
  video.setAttribute('aria-label', 'RoboCasa ' + scene.task + ', successful episode ' + scene.episode);
  video.src = scene.video;
  video.load();
  video.playbackRate = rate;
  byId('camera-episode').textContent = 'EP. ' + scene.episode;
  byId('scene-tag').textContent = scene.task;
  byId('scene-instruction').textContent = scene.instruction;
  byId('clip-link').href = scene.video;
  byId('playback-error').hidden = true;
  scrub.max = scene.frameCount - 1;
  drawTrace();
  showFrame(0, true);
  if (autoplay) playClip();
}

video.controls = false;
video.loop = true;
byId('play').addEventListener('click', () => {
  autoplayPending = false;
  if (video.paused) playClip();
  else video.pause();
});
video.addEventListener('playing', () => { setPlayButton(true); startFrameLoop(); });
video.addEventListener('pause', () => { setPlayButton(false); stopFrameLoop(); });
video.addEventListener('ended', () => { setPlayButton(false); showFrame(scene.frameCount - 1); });
video.addEventListener('error', () => { byId('playback-error').hidden = false; });
video.addEventListener('seeked', () => {
  commitPendingSeek();
  if (pendingFrame === null) updateFromTime(video.currentTime);
});
video.addEventListener('loadedmetadata', () => { video.playbackRate = rate; commitPendingSeek(); });
for (const event of ['progress', 'loadeddata', 'canplay', 'canplaythrough']) {
  video.addEventListener(event, commitPendingSeek);
}
sceneSelect.addEventListener('change', () => switchScene(sceneSelect.value, !video.paused));
scrub.addEventListener('input', () => seekFrame(Number(scrub.value)));

chart.addEventListener('click', (event) => {
  const bounds = chart.getBoundingClientRect();
  const ratio = (event.clientX - bounds.left - geometry.left) / (geometry.right - geometry.left);
  seekFrame(nearestFrame(Math.round(Math.max(0, Math.min(1, ratio)) * (scene.steps - 1))));
});

const playbackRates = [.5, 1, 2];
byId('speed').addEventListener('click', () => {
  rate = playbackRates[(playbackRates.indexOf(rate) + 1) % playbackRates.length];
  video.playbackRate = rate;
  byId('speed').textContent = rate + '×';
  byId('speed').setAttribute('aria-label', 'Playback speed, ' + rate + ' times. Change playback speed.');
});

function expandState() {
  return document.fullscreenElement === viewer || viewer.classList.contains('expanded');
}
function updateExpandButton() {
  const label = expandState() ? 'Exit expanded rollout player' : 'Expand rollout player';
  byId('expand').setAttribute('aria-label', label);
  byId('expand').title = label;
  byId('expand-glyph').setAttribute('href', expandState() ? '#collapse-icon' : '#expand-icon');
}
function toggleOverlay(expanded) {
  viewer.classList.toggle('expanded', expanded);
  document.body.classList.toggle('has-expanded-player', expanded);
  updateExpandButton();
  byId('expand').focus({preventScroll:true});
}
byId('expand').addEventListener('click', async () => {
  if (document.fullscreenElement === viewer) { await document.exitFullscreen(); return; }
  if (viewer.classList.contains('expanded')) { toggleOverlay(false); return; }
  if (viewer.requestFullscreen) {
    try { await viewer.requestFullscreen(); return; } catch { /* Use the in-page player where fullscreen is unavailable. */ }
  }
  toggleOverlay(true);
});
document.addEventListener('fullscreenchange', updateExpandButton);
document.addEventListener('keydown', event => {
  if (!viewer.classList.contains('expanded')) return;
  if (event.key === 'Escape') toggleOverlay(false);
  if (event.key !== 'Tab') return;
  if (event.shiftKey && document.activeElement === sceneSelect) {
    event.preventDefault(); byId('expand').focus();
  } else if (!event.shiftKey && document.activeElement === byId('expand')) {
    event.preventDefault(); sceneSelect.focus();
  }
});

new ResizeObserver(drawTrace).observe(chart.parentElement);
new IntersectionObserver(([entry]) => {
  if (entry.isIntersecting && autoplayPending && !document.hidden) {
    autoplayPending = false;
    playClip();
  } else if (!entry.isIntersecting && !expandState()) video.pause();
}, {threshold:0.15}).observe(viewer);
document.addEventListener('visibilitychange', () => { if (document.hidden) video.pause(); });
reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) { autoplayPending = false; video.pause(); }
});
showFrame(0, true);
drawTrace();

byId('inspect-decision').addEventListener('click', () => {
  if (scene !== scenes.cabinet) switchScene('cabinet', false);
  seekFrame(nearestFrame(126));
  byId('play').focus({preventScroll:true});
});

const copyButton = byId('copy-bib');
let resetCopy;
copyButton.addEventListener('click', async () => {
  const citation = byId('bibtex').textContent.trim();
  let copied = false;
  try {
    await navigator.clipboard.writeText(citation);
    copied = true;
  } catch {
    const range = document.createRange();
    range.selectNodeContents(byId('bibtex'));
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    try { copied = document.execCommand('copy'); } catch { /* Leave the citation selected for manual copy. */ }
    if (copied) selection.removeAllRanges();
  }
  const message = copied ? 'Copied' : 'Citation selected';
  copyButton.querySelector('span').textContent = message;
  byId('copy-status').textContent = copied ? 'Citation copied to clipboard.' : 'Use your device’s copy command to copy the selected citation.';
  clearTimeout(resetCopy);
  resetCopy = setTimeout(() => { copyButton.querySelector('span').textContent = 'Copy citation'; }, 2400);
});

const navigation = Array.from(document.querySelectorAll('.nav-link'));
function updateNavigation() {
  const offset = document.querySelector('.masthead').offsetHeight + 100;
  let active = 'abstract';
  for (const link of navigation) {
    if (document.querySelector(link.hash).getBoundingClientRect().top <= offset) active = link.hash.slice(1);
  }
  if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 3) active = 'citation';
  for (const link of navigation) {
    const current = link.hash === '#' + active;
    link.classList.toggle('current', current);
    if (current) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  }
}
let navFrame = false;
window.addEventListener('scroll', () => {
  if (navFrame) return;
  navFrame = true;
  requestAnimationFrame(() => { updateNavigation(); navFrame = false; });
}, {passive:true});
updateNavigation();

const featured = byId('hero-video');
const cameraButtons = [...document.querySelectorAll('[data-camera]')];
let camera = 'front';
let requestedMoment = null;
let featuredAutoplay = !reducedMotion.matches;
let featureVisible = false;

// Keep the chosen camera on the same recorded frame, even during a second switch.
function restoreFeaturedMoment() {
  const request = requestedMoment;
  if (!request || featured.readyState < 1) return;
  const cameraFile = new URL('assets/so101/banana-' + camera + '.mp4', document.baseURI).href;
  if (featured.currentSrc !== cameraFile && featured.currentSrc !== localMediaCopies.get(cameraFile)?.url) return;
  const requestedTime = Math.min(request.time, featured.duration - 1 / 15);
  if (requestedTime > 0 && !canSeekTo(featured, requestedTime)) {
    if (featured.readyState >= 2) ensureSeekable(featured);
    return;
  }
  if (Math.abs(featured.currentTime - requestedTime) > 1 / 60) {
    featured.currentTime = requestedTime;
    return;
  }
  if (featured.seeking || featured.readyState < 2) return;
  requestedMoment = null;
  if (request.playing && featureVisible && !document.hidden) featured.play().catch(() => {});
}
for (const eventName of ['loadedmetadata','loadeddata','progress','canplay','canplaythrough','seeked']) {
  featured.addEventListener(eventName, restoreFeaturedMoment);
}
for (const button of cameraButtons) {
  button.addEventListener('click', () => {
    const name = button.dataset.camera;
    if (name === camera) return;
    const time = requestedMoment?.time ?? featured.currentTime;
    const playing = requestedMoment?.playing ?? !featured.paused;
    featuredAutoplay = false;
    featured.pause();
    camera = name;
    requestedMoment = {time, playing};
    featured.poster = 'assets/so101/banana-' + camera + '.webp';
    featured.setAttribute('aria-label', 'SO-101 places the banana in the tray, ' + camera + ' camera');
    for (const option of cameraButtons) option.setAttribute('aria-pressed', String(option === button));
    const url = new URL('assets/so101/banana-' + camera + '.mp4', document.baseURI).href;
    featured.src = localMediaCopies.get(url)?.url || url;
    featured.load();
  });
}
document.querySelector('.camera-toggle').hidden = false;

new IntersectionObserver(([entry]) => {
  featureVisible = entry.isIntersecting;
  if (featureVisible && featuredAutoplay && !document.hidden) {
    featuredAutoplay = false;
    featured.play().catch(() => {});
  } else if (!featureVisible) {
    featured.pause();
    if (requestedMoment) requestedMoment.playing = false;
  }
}, {threshold:.22}).observe(featured);
reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) { featuredAutoplay = false; featured.pause(); }
});
// Some static file servers return an MP4 without byte-range support. A local
// object URL gives these small recordings a seekable timeline in that case.
const localMediaCopies = new Map();
function canSeekTo(element, time) {
  for (let i = 0; i < element.seekable.length; i++) {
    if (element.seekable.start(i) <= time && time <= element.seekable.end(i)) return true;
  }
  return false;
}

async function ensureSeekable(element) {
  const source = element.currentSrc;
  if (!/^https?:/.test(source) || !element.duration || canSeekTo(element, Math.min(.25, element.duration))) return;
  let copy = localMediaCopies.get(source);
  if (!copy) {
    copy = {};
    copy.ready = fetch(source).then(async response => {
      if (!response.ok) throw Error('Recording unavailable');
      copy.url = URL.createObjectURL(await response.blob());
    });
    localMediaCopies.set(source, copy);
  }
  try { await copy.ready; } catch { localMediaCopies.delete(source); return; }
  if (element.currentSrc !== source || (element.src && element.src !== source)) return;
  const time = element.currentTime;
  const playing = !element.paused;
  if (element === featured) {
    if (!source.endsWith('/banana-' + camera + '.mp4')) return;
    requestedMoment ??= {time, playing};
  } else {
    element.addEventListener('loadedmetadata', () => {
      if (element.currentSrc !== copy.url) return;
      if (element === video && pendingFrame !== null) commitPendingSeek();
      else if (time > 0) element.currentTime = time;
      if (playing && !document.hidden && element.getBoundingClientRect().bottom > 0 &&
          element.getBoundingClientRect().top < innerHeight) element.play().catch(() => {});
    }, {once:true});
  }
  element.src = copy.url;
  element.load();
}
const media = [...document.querySelectorAll('video')];
for (const item of media) {
  item.addEventListener('canplay', () => {
    if (item !== featured || requestedMoment || !item.paused) ensureSeekable(item);
  });
  item.addEventListener('play', () => {
    if (item.readyState >= 2) ensureSeekable(item);
    for (const other of media) if (other !== item && !other.paused) other.pause();
  });
}
const galleryVisibility = new IntersectionObserver(entries => {
  for (const entry of entries) if (!entry.isIntersecting) entry.target.pause();
});
for (const item of document.querySelectorAll('.gallery-film video, .suite-film video')) galleryVisibility.observe(item);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (requestedMoment) requestedMoment.playing = false;
    for (const item of media) item.pause();
  }
});

const modelPicker = byId('libero-backbone');
function updateBackbone() {
  for (const panel of document.querySelectorAll('[data-backbone]')) {
    panel.hidden = panel.dataset.backbone !== modelPicker.value;
  }
}
modelPicker.addEventListener('change', updateBackbone);
modelPicker.closest('label').hidden = false;
updateBackbone();

for (const film of document.querySelectorAll('.suite-film')) {
  const video = film.querySelector('video');
  const picker = film.querySelector('select');
  const caption = film.querySelector('figcaption p');
  const badge = film.querySelector('.suite-horizon');
  const number = badge.querySelector('strong');
  let horizons = [];
  let active = false;

  function selectTask() {
    const task = picker.selectedOptions[0];
    active = false;
    badge.hidden = true;
    horizons = task.dataset.horizons.split(',').map(Number);
    film.querySelector('.task-display').textContent = 'Task ' + task.dataset.id;
    caption.textContent = task.textContent;
    if (video.getAttribute('src') !== task.value) {
      video.pause();
      video.poster = task.dataset.poster;
      video.src = task.value;
      video.querySelector('a').href = task.value;
      video.load();
    }
  }

  function showHorizon(time) {
    if (!active) return;
    // Frame zero precedes the first action. Each subsequent frame spans one 20 Hz control step.
    let step = Math.floor(time * 20 + 1e-6);
    let index = 0;
    while (index < horizons.length - 1 && step >= horizons[index]) {
      step -= horizons[index++];
    }
    number.textContent = horizons[index];
    badge.hidden = false;
  }

  video.addEventListener('playing', () => {
    active = true;
    showHorizon(video.currentTime);
  });
  video.addEventListener('seeked', () => showHorizon(video.currentTime));
  if (video.requestVideoFrameCallback) {
    const onFrame = (_, frame) => {
      showHorizon(frame.mediaTime);
      video.requestVideoFrameCallback(onFrame);
    };
    video.requestVideoFrameCallback(onFrame);
  } else {
    video.addEventListener('timeupdate', () => showHorizon(video.currentTime));
  }
  picker.addEventListener('change', selectTask);
  selectTask();
  picker.closest('label').hidden = false;
}

const figureDialog = byId('figure-dialog');
const figureLink = document.querySelector('.figure-open');
const zoomButton = byId('zoom-figure');
function zoomFigure(zoomed) {
  figureDialog.classList.toggle('zoomed', zoomed);
  zoomButton.setAttribute('aria-pressed', String(zoomed));
  zoomButton.textContent = zoomed ? 'Fit figure' : 'Zoom in';
  figureDialog.querySelector('.zoom-viewport').scrollTo(0,0);
}
figureLink.addEventListener('click', event => {
  if (!figureDialog.showModal || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  zoomFigure(false);
  figureDialog.showModal();
  byId('close-figure').focus();
});
zoomButton.addEventListener('click', () => zoomFigure(!figureDialog.classList.contains('zoomed')));
figureDialog.querySelector('img').addEventListener('click', () => zoomButton.click());
byId('close-figure').addEventListener('click', () => figureDialog.close());
figureDialog.addEventListener('click', event => {
  if (event.target !== figureDialog) return;
  const r = figureDialog.getBoundingClientRect();
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) figureDialog.close();
});
figureDialog.addEventListener('close', () => {
  zoomFigure(false);
  figureLink.focus({preventScroll:true});
});
