import { renderFrame } from './illustrations.js';
const el = (id) => document.getElementById(id);
const slides = [...document.querySelectorAll('main>section')];
const names = slides.map((slide) => slide.dataset.key);
const dlg = document.querySelector('dialog'),
  reduced = matchMedia('(prefers-reduced-motion: reduce)');
let active = '';
document.querySelector('.summary .diagram').innerHTML = renderFrame(22, 'summary');
document.querySelector('.flow').insertAdjacentHTML('afterbegin', renderFrame(22, 'flow'));
document.querySelector('.marketing .print').innerHTML = renderFrame(27, 'marketing');
const comparisons = slides.filter((slide) => slide.classList.contains('compare'));
const nav = el('compare-nav').content.querySelector('nav');
const directory = document.querySelector('.directory ol');
for (const slide of comparisons) {
  const hash = '#' + slide.dataset.key;
  const link = document.createElement('a');
  link.className = 'dot';
  link.href = hash;
  link.title = slide.getAttribute('aria-label');
  link.setAttribute('aria-label', link.title);
  nav.querySelector('.dots').append(link);
  const item = document.createElement('li');
  const entry = document.createElement('a');
  entry.href = hash;
  entry.textContent = link.title;
  item.append(entry);
  directory.append(item);
}
for (const slide of comparisons) {
  const controls = nav.cloneNode(true);
  controls.querySelector('a[href="#' + slide.dataset.key + '"]').setAttribute('aria-current', 'true');
  const shortcut = slide.querySelector(':scope > a');
  if (shortcut) controls.querySelector('.gap').after(shortcut);
  for (const button of controls.querySelectorAll('[data-step]'))
    button.onclick = () => go(Number(button.dataset.step));
  slide.append(controls);
}
// Reuse the fictitious exchange on both sides of the demo, without any live chat or staff requests.
const questions = document.querySelectorAll('#ava-film .ava-question');
document.querySelectorAll('.ava-turn').forEach((turn, index) => {
  const [customer, reply] = turn.querySelectorAll('p');
  customer.textContent = questions[index].textContent;
  reply.textContent = questions[index].nextElementSibling.textContent;
});
const office = el('ava-office');
function showSampleContacts() {
  const [phone, email] = document.querySelectorAll('.ava-contact dd');
  phone.textContent = '+1 (' + office.selectedOptions[0].dataset.area + ') 555-0142';
  email.textContent = office.value + '@example.com';
}
office.addEventListener('change', showSampleContacts);
showSampleContacts();

function player(key, prefix, length, marks, stills = marks) {
  const find = (id) => el(prefix + id);
  const scene = find('film'),
    slider = find('seek'),
    label = find('clock'),
    action = find('play');
  const slide = scene.closest('section');
  const chapters = [...slide.querySelectorAll('[data-chapter]')];
  const heading = slide.querySelector('h1');
  const panels = scene.querySelectorAll('[data-panel]');
  const tools = scene.querySelectorAll('[data-tool]');
  let position = 0,
    frame = 0,
    start = 0,
    last = -1,
    chapter = -1;
  function paint(t, preview) {
    position = Math.min(length, Math.max(0, t));
    if (!panels.length) scene.innerHTML = renderFrame(position, key);
    slider.value = position;
    label.value = String(Math.floor(position)).padStart(2, '0') + ' / ' + length + ' s';
    const next = marks.filter((x) => x <= position).length - 1;
    if (chapter !== next || preview) {
      // Optional tool previews are temporary. Resume the regular sequence on play or seek.
      chapter = preview ? -1 : next;
      if (panels.length) {
        const current = preview || panels[next].dataset.panel;
        panels.forEach((panel) => (panel.hidden = panel.dataset.panel !== current));
        tools.forEach((button) => {
          button.setAttribute('aria-pressed', String(button.dataset.tool === current));
        });
      } else {
        heading.textContent = scene.firstElementChild.getAttribute('aria-label');
      }
      chapters.forEach((c, i) => c.setAttribute('aria-current', String(i === next)));
    }
    action.textContent = frame ? '暂停' : position >= length ? '重播' : '播放';
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    action.textContent = position >= length ? '重播' : '播放';
  }
  function tick(now) {
    if (!frame) return;
    const t = (now - start) / 1000;
    if (t >= length) {
      stop();
      paint(length);
      return;
    }
    if (now - last >= 30) {
      paint(t);
      last = now;
    }
    frame = requestAnimationFrame(tick);
  }
  function playFrom(t) {
    stop();
    last = -1;
    start = performance.now() - t * 1000;
    frame = requestAnimationFrame(tick);
    paint(t);
  }
  function toggle() {
    if (frame) stop();
    else playFrom(position >= length ? 0 : position);
  }
  function enter(prior) {
    if (key === 'intro' && ['summary', 'overview'].includes(prior) && position > 0) paint(position);
    else if (reduced.matches) {
      stop();
      paint(panels.length ? 0 : length);
    } else playFrom(0);
  }
  action.onclick = toggle;
  find('restart').onclick = () => playFrom(0);
  slider.oninput = () => {
    stop();
    paint(+slider.value);
  };
  slider.onpointerdown = stop;
  slider.onpointerup = () => slider.blur();
  function selectChapter(i) {
    if (panels.length || key === 'intro' || reduced.matches) {
      stop();
      paint(stills[i]);
    } else playFrom(marks[i]);
  }
  chapters.forEach((button, i) => (button.onclick = () => selectChapter(i)));
  tools.forEach((button) => {
    button.onclick = () => {
      stop();
      const tool = button.dataset.tool;
      paint(marks[tool === 'checklist' ? 1 : 0], tool);
    };
  });
  scene.querySelectorAll('[data-cue]').forEach((button) => {
    button.onclick = () => selectChapter(Number(button.dataset.cue));
  });
  if (panels.length) scene.addEventListener('focusin', stop);
  return { enter, leave: stop, toggle };
}
const players = {
  intro: player('intro', '', 22, [0, 7, 14.25], [3.64, 13.29, 21.7]),
  ava: player('ava', 'ava-', 24, [0, 7, 13, 18]),
  'ava-dashboard': player('ava-dashboard', 'review-', 18, [0, 5, 13]),
  marketing: player('marketing', 'm-', 27, [0, 6, 10.5, 18], [5.38, 9.86, 17.52, 27]),
};

// Even hidden lazy images can trigger cache revalidation on a return visit.
function loadScreenshots(container) {
  for (const image of container.querySelectorAll('img[data-src]')) {
    image.src = image.dataset.src;
    image.removeAttribute('data-src');
  }
}
addEventListener('beforeprint', () => loadScreenshots(document));

function sync() {
  const hash = location.hash.slice(1),
    key = names.includes(hash) ? hash : 'intro',
    prior = active;
  if (dlg.open) dlg.close();
  players[prior]?.leave();
  active = key;
  loadScreenshots(slides[names.indexOf(key)]);
  slides.forEach((s, i) => (s.hidden = names[i] !== key));
  window.scrollTo(0, 0);
  players[key]?.enter(prior);
}
function go(delta) {
  const seq = ['intro', ...names.slice(2)],
    i = active === 'summary' ? 0 : seq.indexOf(active);
  location.hash = active === 'summary' && delta < 0 ? 'intro' : seq[(i + delta + seq.length) % seq.length];
}
addEventListener('hashchange', sync);
document.querySelectorAll('.pic').forEach(
  (b) =>
    (b.onclick = () => {
      const image = b.querySelector('img');
      dlg.firstElementChild.src = image.src;
      dlg.firstElementChild.alt = image.alt;
      dlg.showModal();
    }),
);
dlg.onclick = () => dlg.close();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) players[active]?.leave();
});
document.onkeydown = (e) => {
  if (dlg.open || e.altKey || e.ctrlKey || e.metaKey || e.target.matches('input, select')) return;
  if (e.key === 'ArrowRight' || e.key === 'PageDown') {
    e.preventDefault();
    go(1);
  }
  if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
    e.preventDefault();
    go(-1);
  }
  if (e.key === 'Home') {
    e.preventDefault();
    location.hash = 'intro';
  }
  if (e.code === 'Space' && players[active] && !e.target.closest('button,a')) {
    e.preventDefault();
    players[active].toggle();
  }
};
sync();
