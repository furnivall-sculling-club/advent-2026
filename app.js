const calendar = document.querySelector('#calendar');
const londonDate = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London', year: 'numeric', month: 'numeric', day: 'numeric',
});
function calendarDate() {
  const [day, month, year] = londonDate.format().split('/').map(Number);
  return { day, month, year };
}
// Preview links use ?secret=<token>.<Unix expiry in seconds>.
const previewToken = 'xbdgL76PnIFwlcjEXbmyStOe';
const previewLink = new URLSearchParams(location.search).get('secret') ?? '';
const previewMatch = /^([A-Za-z0-9_-]+)\.([0-9]+)$/.exec(previewLink);
const previewExpiresAt = previewMatch?.[1] === previewToken ? Number(previewMatch[2]) * 1000 : 0;
function previewActive() {
  return Number.isSafeInteger(previewExpiresAt) && Date.now() < previewExpiresAt;
}
const doorOrder = [7, 18, 3, 22, 11, 1, 14, 5, 24, 9, 16, 20, 2, 13, 8, 19, 4, 23, 17, 6, 21, 10, 15, 12];
const doorColours = ["myrtle", "mauve", "myrtle", "slate", "gold", "blue", "mauve", "myrtle", "slate", "rose", "slate", "mauve", "gold", "blue", "rose", "slate", "myrtle", "gold", "blue", "mauve", "blue", "rose", "gold", "rose"];
const doorRibbons = ['bottom', 'corner-right', 'corner-left', 'corner-left', 'right', 'corner-right', 'left', 'left', 'top', 'left', 'top', 'left', 'top', 'bottom', 'corner-right', 'right', 'right', 'corner-left', 'right', 'bottom', 'corner-right', 'corner-left', 'top', 'bottom'];
const modal = document.querySelector('#door-dialog');
const modalTitle = document.querySelector('#modal-title');
const modalChallenge = document.querySelector('#modal-challenge');
const modalDownloads = document.querySelector('#modal-downloads');
const modalIcon = modal.querySelector('.modal-icon');
const rowingIcons = [
  // Crossed spoon blades.
  '<path d="m10 5 18 17M30 5 12 22M28 22c1-2 3-2 5 0l4 4-3 3-5-4c-1-1-2-2-1-3ZM12 22c-1-2-3-2-5 0l-4 4 3 3 5-4c1-1 2-2 1-3Z"/>',
  // A single scull seen from above.
  '<path d="M20 2c-4 7-4 19 0 26 4-7 4-19 0-26ZM17 13l-5 2m11-2 5 2m-9-4-9 7m11-7 9 7M10 18l-3-1-4 4 3 3 4-4v-2Zm20 0 3-1 4 4-3 3-4-4v-2Z"/>',
  // A hatchet blade.
  '<path d="m7 24 16-11m0 0 1-4 9-6 5 8-10 6-5-4Zm3-5 5 8M5 23l2 3"/>',
  // A sculler in profile.
  '<circle cx="22" cy="5" r="2.5"/><path d="m20 9-4 8 6 1 4-6 5 6m-11-9 3 4 6 1m-6-1-9 9-5 2m-6-5c11 2 23 2 34 0l-6 4H9Zm8 8h8m4 0h8"/>',
  // A double scull seen from above.
  '<path d="M2 15c9-5 27-5 36 0-9 5-27 5-36 0ZM13 13l-4-6m4 10-4 6m17-10-4-6m4 10-4 6M9 7 6 5l2-3 3 2Zm0 16-3 2 2 3 3-2ZM22 7l-3-2 2-3 3 2Zm0 16-3 2 2 3 3-2Z"/>',
  // Ripples left by a blade.
  '<path d="M6 9c5 0 5-3 9-3s5 3 10 3 5-3 9-3M3 16c5 0 6-3 11-3s6 3 12 3 7-3 11-3M9 23c4 0 5-2 9-2s5 2 10 2"/>'
];
const rowingIcon = day => `<svg viewBox="0 0 40 30" aria-hidden="true">${rowingIcons[(day - 1) % rowingIcons.length]}</svg>`;
let currentYear = calendarDate().year;
let opened = new Set();
let activeDoor = null;
let loadingDoor = false;
let refreshRequest = null;
let closing = false;
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const progressKey = () => `oars-advent-${currentYear}`;
function readSet(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '[]');
    return new Set(Array.isArray(value) ? value.filter(n => Number.isInteger(n) && n >= 1 && n <= 24) : []);
  } catch { return new Set(); }
}
function readProgress() {
  opened = readSet(progressKey());
}
readProgress();
function available(day, date = calendarDate()) {
  return date.month === 12 && date.day >= day;
}
function save() {
  try {
    localStorage.setItem(progressKey(), JSON.stringify([...opened]));
  } catch { toast('Your browser could not save progress. You can still enjoy every door.'); }
}
function toast(message) {
  const el = document.querySelector('#toast');
  el.textContent = message;
  el.classList.add('visible');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('visible'), 3500);
}

function jiggleDoor(button) {
  if (reducedMotion()) return;
  button.getAnimations().find(animation => animation.id === 'locked-door')?.cancel();
  const jiggle = button.animate({
    transform: ['translateX(0)', 'translateX(-4px)', 'translateX(3px)', 'translateX(-2px)', 'translateX(1px)', 'translateX(0)'],
  }, { duration: 300, easing: 'ease-out' });
  jiggle.id = 'locked-door';
}

function render() {
  const now = calendarDate();
  if (now.year !== currentYear) { currentYear = now.year; readProgress(); }
  const preview = previewActive();
  calendar.replaceChildren();
  for (const day of doorOrder) {
    const unlocked = preview || available(day, now);
    const seen = unlocked && opened.has(day);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'door' + (seen ? ' viewed' : '') + (now.month === 12 && now.day === day ? ' today' : '');
    button.dataset.day = day;
    button.dataset.colour = doorColours[doorOrder.indexOf(day)];
    button.dataset.ribbon = doorRibbons[doorOrder.indexOf(day)];
    button.setAttribute('aria-label', `December ${day}, ${seen ? 'opened' : unlocked ? 'ready to open' : 'locked until December ' + day}`);
    button.setAttribute('aria-disabled', String(!unlocked));
    const trim = seen ? '<span class="opened-mark" aria-hidden="true">✓</span>' : '<span class="ribbon" aria-hidden="true"></span>';
    button.innerHTML = `<span class="door-face">${trim}<span class="door-art" aria-hidden="true">${rowingIcon(day)}</span><span class="number">${day.toString().padStart(2, '0')}</span></span>`;
    button.addEventListener('click', () => openDoor(day, button));
    calendar.append(button);
  }
}
async function fetchChallenge(day) {
  // Use a fresh URL for shared caches as well as bypassing the browser cache.
  const response = await fetch(`./content.json?t=${Date.now()}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Could not load calendar data (${response.status})`);
  const days = await response.json();
  const challenge = days.find(item => item.day === day);
  if (typeof challenge?.title !== 'string' || !challenge.title.trim()) throw new Error(`Missing challenge for day ${day}`);
  return challenge;
}

function renderChallenge({ title, download, additionalDownloads = [] }) {
  modalChallenge.textContent = title;
  const downloads = download ? [download, ...additionalDownloads] : additionalDownloads;
  const links = downloads.map(({ href, label }) => {
    const link = document.createElement('a');
    link.href = href;
    link.textContent = label;
    link.download = '';
    return link;
  });
  modalDownloads.replaceChildren(...links);
}

async function openDoor(day, button) {
  if (activeDoor !== null || loadingDoor || modal.open) return;
  if (!previewActive() && !available(day)) {
    jiggleDoor(button);
    toast(`This door opens on ${day} December.`);
    return;
  }
  loadingDoor = true;
  button.setAttribute('aria-busy', 'true');
  let challenge;
  try {
    challenge = await fetchChallenge(day);
  } catch {
    toast('Could not load this challenge. Try opening the door again.');
    return;
  } finally {
    loadingDoor = false;
    button.removeAttribute('aria-busy');
  }
  refreshCalendarDate();
  if (!previewActive() && !available(day)) return;
  button = calendar.querySelector(`[data-day="${day}"]`);
  activeDoor = day;
  modalTitle.textContent = `Day ${day}:`;
  renderChallenge(challenge);
  modalIcon.innerHTML = rowingIcon(day);
  if (!previewActive()) {
    opened.add(day);
    save();
  }
  modal.showModal();
  const ribbon = button.querySelector('.ribbon');
  if (reducedMotion()) {
    ribbon?.remove();
    return;
  }

  // Start the paper inside the door using the dialog's actual resting position.
  const origin = button.getBoundingClientRect();
  const target = modal.getBoundingClientRect();
  modal.style.setProperty('--note-x', `${origin.left + origin.width * .56 - target.left - target.width / 2}px`);
  modal.style.setProperty('--note-y', `${origin.top + origin.height / 2 - target.top - target.height / 2}px`);
  modal.style.setProperty('--note-scale-x', Math.min(1, origin.width * .68 / target.width));
  modal.style.setProperty('--note-scale-y', Math.min(1, origin.height * .7 / target.height));
  if (ribbon) {
    const release = document.createElement('span');
    release.className = 'ribbon-release';
    release.setAttribute('aria-hidden', 'true');
    release.innerHTML = '<span class="ribbon-flight"><span class="ribbon-side"></span><span class="ribbon-side ribbon-back"><span class="ribbon-mirror"></span></span></span>';
    release.querySelector('.ribbon-side').append(ribbon);
    release.querySelector('.ribbon-mirror').append(ribbon.cloneNode());
    button.append(release);
    button.classList.add('unwrapping');
    modal.classList.add('unwrapping');
  }
  button.classList.add('open');
  modal.classList.add('revealing');
}
function closeDoor() {
  if (!modal.open || closing) return;
  if (reducedMotion()) { modal.close(); return; }
  closing = true;
  modal.classList.add('closing');
  const animation = modal.getAnimations().find(a => a.animationName === 'note-dismiss');
  if (animation) animation.finished.catch(() => {}).then(() => modal.close());
  else modal.close();
}
modal.addEventListener('cancel', event => { event.preventDefault(); closeDoor(); });
modal.addEventListener('close', () => {
  closing = false;
  refreshRequest = null;
  modal.classList.remove('revealing', 'closing', 'unwrapping');
  render();
  calendar.querySelector(`[data-day="${activeDoor}"]`)?.focus({ preventScroll: true });
  activeDoor = null;
});
modal.querySelector('.close').onclick = closeDoor;
modal.addEventListener('click', event => { if (event.target === modal) closeDoor(); });
document.querySelector('#back').onclick = closeDoor;
window.addEventListener('storage', event => {
  if (event.key === null || event.key === progressKey()) {
    readProgress(); if (!modal.open) render();
  }
});
let renderedDate = londonDate.format();
let renderedPreview = previewActive();
async function refreshCalendarDate() {
  const date = londonDate.format();
  const preview = previewActive();
  if (date === renderedDate && preview === renderedPreview) return;
  renderedDate = date;
  renderedPreview = preview;
  if (!modal.open) {
    render();
    return;
  }
  if (!preview && !available(activeDoor)) {
    closeDoor();
    return;
  }
  renderChallenge({ title: 'Refreshing challenge…' });
  const request = fetchChallenge(activeDoor);
  refreshRequest = request;
  let challenge;
  try {
    challenge = await request;
  } catch {
    challenge = { title: 'Could not refresh this challenge. Close the door and try again.' };
  }
  if (modal.open && refreshRequest === request) renderChallenge(challenge);
}
setInterval(refreshCalendarDate, 10000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refreshCalendarDate();
});
window.addEventListener('pageshow', refreshCalendarDate);
render();
