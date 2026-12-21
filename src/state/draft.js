export const DRAFT_KEY = 'spacebook:draft:v1';
const VERSION = 1;

export const emptyDraft = () => ({
  spaceId: null,
  date: '',
  startHour: 9,
  hours: 1,
  people: 1,
  serviceIds: []
});

function num(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function normalize(raw) {
  const d = emptyDraft();
  if (!raw || typeof raw !== 'object') return d;

  d.spaceId = raw.spaceId == null ? null : num(raw.spaceId, null);
  d.date = typeof raw.date === 'string' ? raw.date : '';
  d.startHour = raw.startHour == null || raw.startHour === '' ? 9 : num(raw.startHour, 9);
  d.hours = raw.hours == null || raw.hours === '' ? 1 : num(raw.hours, 1);
  d.people = raw.people == null || raw.people === '' ? 1 : num(raw.people, 1);
  d.serviceIds = Array.isArray(raw.serviceIds)
    ? raw.serviceIds.filter(x => typeof x === 'string')
    : [];

  return d;
}

export function loadDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || data.version !== VERSION) return null;
    return normalize(data);
  } catch {
    return null;
  }
}

export function saveDraft(draft) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({version: VERSION, ...draft}));
  } catch {
    // storage недоступен — не роняем приложение
  }
}

export function resetDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {}
}

export function updateDraft(patch) {
  const current = loadDraft() || emptyDraft();
  const next = {...current, ...patch};
  saveDraft(next);
  return next;
}