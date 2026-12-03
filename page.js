'use strict';

const byId = (id) => document.getElementById(id);

for (const film of document.querySelectorAll('.robo-film')) {
  const video = film.querySelector('video');
  const picker = film.querySelector('select');
  const instruction = film.querySelector('.robo-instruction');
  const trace = byId(film.dataset.trace);
  const chart = trace.querySelector('svg');
  const cursor = chart.querySelector('.trace-cursor');
  const candidatePoint = chart.querySelector('.trace-candidate-point');
  const selectedPoint = chart.querySelector('.trace-selected-point');
  const candidateValue = trace.querySelector('.candidate-stat strong');
  const selectedValue = trace.querySelector('.selected-stat strong');
  const stepValue = trace.querySelector('.step-stat strong');
  let queries = [];
  let steps, fps, stride;
  let lastStep = -1;
  let lastQuery = -1;

  function x(step) {
    return 23 + 198 * step / Math.max(1, steps - 1);
  }

  function y(horizon) {
    return 81 - 72 * horizon / 50;
  }

  function tracePath(key) {
    let path = 'M23 ' + y(queries[0][key]);
    for (const query of queries.slice(1)) {
      path += ' H' + x(query.step).toFixed(2) + ' V' + y(query[key]).toFixed(2);
    }
    return path + ' H221';
  }

  function followVideo(time) {
    if (!queries.length) return;
    const frame = Math.floor(time * fps + 0.000001);
    const step = Math.min(frame * stride, steps - 1);
    if (step === lastStep) return;
    lastStep = step;
    stepValue.textContent = step;
    const position = x(step);
    cursor.setAttribute('x1', position);
    cursor.setAttribute('x2', position);
    candidatePoint.setAttribute('cx', position);
    selectedPoint.setAttribute('cx', position);
    let index = 0;
    while (index + 1 < queries.length && queries[index + 1].step <= step) index++;
    if (index !== lastQuery) {
      candidateValue.textContent = queries[index].candidate;
      selectedValue.textContent = queries[index].selected;
      candidatePoint.setAttribute('cy', y(queries[index].candidate));
      selectedPoint.setAttribute('cy', y(queries[index].selected));
      lastQuery = index;
    }
  }

  function selectRollout() {
    const task = picker.selectedOptions[0];
    const data = task.dataset;
    instruction.textContent = data.instruction;
    if (video.getAttribute('src') !== task.value) {
      video.pause();
      video.poster = data.poster;
      video.src = task.value;
      video.querySelector('a').href = task.value;
      video.load();
    }
    steps = Number(data.steps);
    fps = Number(data.fps);
    stride = Number(data.stride);
    queries = data.decisions ? data.decisions.split(' ').map(triple => {
      const [step, candidate, selected] = triple.split(':').map(Number);
      return {step, candidate, selected};
    }) : [];
    trace.hidden = !queries.length;
    lastStep = lastQuery = -1;
    if (!queries.length) return;
    chart.querySelector('.trace-candidate').setAttribute('d', tracePath('candidate'));
    chart.querySelector('.trace-selected').setAttribute('d', tracePath('selected'));
    chart.querySelector('.trace-mid').textContent = Math.round((steps - 1) / 2);
    chart.querySelector('.trace-end').textContent = steps - 1;
    trace.querySelector('.step-limit').textContent = steps - 1;
    chart.setAttribute('aria-label', 'Candidate and selected horizons for ' + task.textContent + ' across ' + steps + ' environment steps');
    followVideo(0);
  }

  picker.addEventListener('change', selectRollout);
  video.addEventListener('seeked', () => followVideo(video.currentTime));
  video.addEventListener('playing', () => trace.classList.add('is-playing'));
  video.addEventListener('pause', () => trace.classList.remove('is-playing'));
  video.addEventListener('emptied', () => trace.classList.remove('is-playing'));
  if (video.requestVideoFrameCallback) {
    const onFrame = (_, frame) => {
      followVideo(frame.mediaTime);
      video.requestVideoFrameCallback(onFrame);
    };
    video.requestVideoFrameCallback(onFrame);
  } else {
    video.addEventListener('timeupdate', () => followVideo(video.currentTime));
  }
  selectRollout();
  picker.closest('label').hidden = false;
}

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
  element.addEventListener('loadedmetadata', () => {
    if (element.currentSrc !== copy.url) return;
    if (time > 0) element.currentTime = time;
    if (playing && !document.hidden && element.getBoundingClientRect().bottom > 0 &&
        element.getBoundingClientRect().top < innerHeight) element.play().catch(() => {});
  }, {once:true});
  element.src = copy.url;
  element.load();
}
const media = [...document.querySelectorAll('video')];
for (const item of media) {
  item.addEventListener('canplay', () => ensureSeekable(item));
  item.addEventListener('play', () => {
    if (item.readyState >= 2) ensureSeekable(item);
    for (const other of media) if (other !== item && !other.paused) other.pause();
  });
}
const galleryVisibility = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.isIntersecting) continue;
    if (entry.target instanceof HTMLVideoElement) entry.target.pause();
    else for (const item of entry.target.querySelectorAll('video')) item.pause();
  }
});
for (const item of document.querySelectorAll('.gallery-film video, .suite-film video, .robo-gallery')) galleryVisibility.observe(item);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    for (const item of media) item.pause();
  }
});

const modelPicker = byId('libero-backbone');
function updateBackbone() {
  const selected = modelPicker.querySelector('input:checked').value;
  for (const panel of document.querySelectorAll('[data-backbone]')) {
    panel.hidden = panel.dataset.backbone !== selected;
  }
}
modelPicker.addEventListener('change', updateBackbone);
modelPicker.hidden = false;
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
