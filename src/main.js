import {startRouter, navigate, matchRoute} from './router.js';
import {
  home,
  catalog,
  detail,
  booking,
  step1,
  step2,
  step3,
  step4,
  confirmation,
  history,
  notFound,
  card
} from './views/templates.js';
import {api} from './services/api.js';
import {calculatePrice} from './domain/pricing.js';
import {validateStep} from './domain/validation.js';
import {loadDraft, saveDraft, resetDraft, emptyDraft} from './state/draft.js';

const app = document.querySelector('#app');

let spacesCache = null;
let servicesCache = null;
let tariffsCache = null;
let metaCache = null;

let lastConflict = null;
let bookingRequestInFlight = false;
let renderSeq = 0;

const typeLabels = {
  desk: 'Рабочее место',
  meeting: 'Переговорная',
  office: 'Кабинет',
  hall: 'Конференц-зал'
};

function plural(n, one, few, many) {
  const n10 = n % 10;
  const n100 = n % 100;
  if (n10 === 1 && n100 !== 11) return one;
  if (n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20)) return few;
  return many;
}

function setTitle(t) {
  document.title = `${t} | SpaceBook`;
}

function focusApp() {
  app.focus({preventScroll: true});
}

function showNotFound(message = 'Страница не найдена') {
  setTitle('404');
  app.innerHTML = notFound;
  const h = app.querySelector('h1');
  if (h) h.textContent = `404 — ${message}`;
  focusApp();
}

async function getSpaces() {
  if (!spacesCache) spacesCache = await api.spaces();
  return spacesCache;
}
async function getServices() {
  if (!servicesCache) servicesCache = await api.services();
  return servicesCache;
}
async function getTariffs() {
  if (!tariffsCache) tariffsCache = await api.tariffs();
  return tariffsCache;
}
async function getMeta() {
  if (!metaCache) metaCache = await api.meta();
  return metaCache;
}

function firstIncompleteStep(draft, room, meta) {
  for (let s = 1; s <= 3; s++) {
    if (!validateStep(s, draft, room, meta).valid) return s;
  }
  return 4;
}

function clearFormError() {
  const el = document.querySelector('#form-error');
  if (el) el.textContent = '';
  document.querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
}

function showFormError(msg) {
  const el = document.querySelector('#form-error');
  if (el) el.textContent = msg || '';
}

function showErrors(errors) {
  clearFormError();
  let first = '';
  for (const [field, msg] of Object.entries(errors)) {
    if (!first) first = msg;
    let input = document.querySelector(`[name="${field}"]`);
    if (!input && field === 'spaceId') input = document.querySelector('#space-select');
    if (input) input.setAttribute('aria-invalid', 'true');
  }
  showFormError(first || 'Проверьте данные');
}

function updateSummary(room, draft, services, tariffs, step) {
  const summary = document.querySelector('#summary');
  const totalEl = document.querySelector('#total');
  if (!summary || !totalEl) return;

  summary.textContent = '';

  const pName = document.createElement('p');
  pName.textContent = room.name;
  pName.style.fontWeight = '600';
  summary.append(pName);

  const pRate = document.createElement('p');
  pRate.className = 'muted';
  pRate.textContent = `${room.hourlyRate} ₽ / час`;
  summary.append(pRate);

  const price = calculatePrice(room, draft, services, tariffs);

  if (price.total === null) {
    totalEl.textContent = '— ₽';
    return;
  }

  if (step >= 3) {
    const lines = [
      ['Аренда', `${Math.round(price.rent)} ₽`],
      ['Услуги', `${price.extras} ₽`],
      ['Скидка', `${Math.round(price.discount)} ₽`]
    ];
    for (const [k, v] of lines) {
      const p = document.createElement('p');
      p.className = 'summary-line';
      p.textContent = `${k}: ${v}`;
      summary.append(p);
    }
  }

  totalEl.textContent = `${price.total} ₽`;
}

function intervalText(intervals) {
  return intervals.map(b => `${b.startHour}:00–${b.startHour + b.hours}:00`).join(', ');
}

function suggestFree(intervals, tariffs, hours) {
  const occupied = intervals
    .map(b => ({s: b.startHour, e: b.startHour + b.hours}))
    .sort((a, b) => a.s - b.s);

  for (let start = tariffs.openHour; start + hours <= tariffs.closeHour; start++) {
    const end = start + hours;
    if (!occupied.some(o => start < o.e && o.s < end)) return start;
  }
  return null;
}

function showNetworkError(e) {
  setTitle('Ошибка');
  app.innerHTML = `
    <section class="panel stack">
      <h1>Ошибка загрузки</h1>
      <p id="net-error" class="error"></p>
      <div><button id="retry-net" class="secondary">Повторить</button></div>
    </section>
  `;
  document.querySelector('#net-error').textContent = e?.message || 'Сетевая ошибка';
  document.querySelector('#retry-net').addEventListener('click', () => renderPath(location.pathname));
  focusApp();
}

function renderHome() {
  setTitle('Главная');
  app.innerHTML = home;
  focusApp();
}

async function renderCatalog(id) {
  setTitle('Каталог');
  app.innerHTML = catalog;

  const status = document.querySelector('#catalog-status');
  const list = document.querySelector('#space-list');
  const count = document.querySelector('#catalog-count');

  try {
    const spaces = await getSpaces();
    if (id !== renderSeq) return;

    count.textContent = `${spaces.length} помещений • актуальные тарифы`;
    list.textContent = '';

    for (const s of spaces) {
      const el = card();
      el.querySelector('h2').textContent = s.name;
      el.querySelector('.muted').textContent = `До ${s.capacity} чел.`;
      el.querySelector('.price').textContent = `${s.hourlyRate} ₽/час`;

      const a = el.querySelector('a');
      a.href = `/spaces/${s.id}`;
      a.textContent = 'Подробнее';

      list.append(el);
    }
  } catch (e) {
    if (id !== renderSeq) return;
    status.className = 'error';
    status.textContent = `Не удалось загрузить каталог: ${e.message}`;
  }
  focusApp();
}

async function renderDetail(spaceId, id) {
  setTitle('Помещение');
  app.innerHTML = detail;

  try {
    const [room, services] = await Promise.all([api.space(spaceId), getServices()]);
    if (id !== renderSeq) return;

    document.querySelector('#space-name').textContent = room.name;
    document.querySelector('#space-thumb').textContent = typeLabels[room.type] || 'Помещение';
    document.querySelector('#space-meta').textContent =
      `До ${room.capacity} ${plural(room.capacity, 'участника', 'участников', 'участников')} • Wi-Fi • розетки`;

    const serviceNames = (room.services || [])
      .map(sid => {
        const s = services.find(x => x.id === sid);
        return s ? s.name.toLowerCase() : sid;
      })
      .join(', ');

    document.querySelector('#space-description').textContent = serviceNames
      ? `Доступны: ${serviceNames}`
      : (room.description || '');

    document.querySelector('#space-rate').textContent = `${room.hourlyRate} ₽ / час`;
    document.querySelector('#start-booking').href = `/booking/${room.id}/1`;

    setTitle(room.name);
  } catch (e) {
    if (id !== renderSeq) return;

    if (e.status === 404) {
      showNotFound('Помещение не найдено');
      return;
    }

    app.innerHTML = `
      <section class="panel stack">
        <h1>Не удалось загрузить помещение</h1>
        <p id="detail-error" class="error"></p>
        <div><button id="retry-detail" class="secondary">Повторить</button></div>
      </section>
    `;
    document.querySelector('#detail-error').textContent = e.message;
    document.querySelector('#retry-detail').addEventListener('click', () => renderDetail(spaceId, ++renderSeq));
  }
  focusApp();
}

async function renderBooking(spaceId, step, id) {
  setTitle('Оформление бронирования');

  try {
    const [room, services, tariffs, meta, spaces] = await Promise.all([
      api.space(spaceId),
      getServices(),
      getTariffs(),
      getMeta(),
      getSpaces()
    ]);

    if (id !== renderSeq) return;

    const metaFull = {...meta, tariffs};
    let draft = loadDraft();

    if (!draft || draft.spaceId !== Number(spaceId)) {
      draft = emptyDraft();
      draft.spaceId = Number(spaceId);
      saveDraft(draft);
    }

    const first = firstIncompleteStep(draft, room, metaFull);
    if (step > first) {
      navigate(`/booking/${spaceId}/${first}`, {replace: true});
      return;
    }

    app.innerHTML = booking;

    document.querySelectorAll('.steps li').forEach(li => {
      if (li.dataset.step === String(step)) li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
    });

    const form = document.querySelector('#booking-form');
    const stepContent = document.querySelector('#step-content');
    const nextBtn = document.querySelector('#next-step');
    const prevBtn = document.querySelector('#prev-step');
    const cancelBtn = document.querySelector('#cancel-draft');

    if (step === 1) {
      stepContent.innerHTML = step1;
      const select = document.querySelector('#space-select');
      const capNote = document.querySelector('#space-capacity-note');

      for (const s of spaces) {
        const opt = document.createElement('option');
        opt.value = String(s.id);
        opt.textContent = s.name;
        select.append(opt);
      }

      select.value = String(draft.spaceId);
      capNote.textContent = `Вместимость: ${room.capacity} ${plural(room.capacity, 'человек', 'человека', 'человек')}`;

      select.addEventListener('change', () => {
        const newId = Number(select.value);
        const newRoom = spaces.find(s => s.id === newId);
        if (!newRoom) return;

        draft.spaceId = newId;
        draft.serviceIds = (draft.serviceIds || []).filter(sid => newRoom.services.includes(sid));
        saveDraft(draft);
        navigate(`/booking/${newId}/1`, {replace: true});
      });
    }

    if (step === 2) {
      stepContent.innerHTML = step2;

      const date = stepContent.querySelector('[name="date"]');
      const startHour = stepContent.querySelector('[name="startHour"]');
      const hours = stepContent.querySelector('[name="hours"]');
      const people = stepContent.querySelector('[name="people"]');

      date.value = draft.date || '';
      startHour.value = draft.startHour ?? '';
      hours.value = draft.hours ?? '';
      people.value = draft.people ?? '';

      if (lastConflict && lastConflict.spaceId === Number(spaceId)) {
        const box = document.createElement('div');
        box.className = 'conflict-box';
        box.setAttribute('role', 'alert');

        const strong = document.createElement('strong');
        strong.textContent = 'Время уже занято';
        const p1 = document.createElement('p');
        p1.textContent = 'Выберите другой интервал';
        box.append(strong, p1);

        if (lastConflict.intervals && lastConflict.intervals.length) {
          const p2 = document.createElement('p');
          p2.className = 'muted';
          p2.textContent = `Занято: ${intervalText(lastConflict.intervals)}`;
          box.append(p2);

          const h = Number(draft.hours || 1);
          const s = suggestFree(lastConflict.intervals, tariffs, h);
          if (s != null) {
            const p3 = document.createElement('p');
            p3.className = 'muted';
            p3.textContent = `Свободно, например: ${s}:00–${s + h}:00`;
            box.append(p3);
          }
        }

        stepContent.prepend(box);
      }

      stepContent.querySelectorAll('input[name]').forEach(inp => {
        inp.addEventListener('input', () => {
          const name = inp.name;
          let val = inp.value;
          if (['startHour', 'hours', 'people'].includes(name)) {
            val = val === '' ? '' : Number(val);
          }
          draft[name] = val;
          saveDraft(draft);
          updateSummary(room, draft, services, tariffs, step);
          clearFormError();

          const box = stepContent.querySelector('.conflict-box');
          if (box) box.remove();
          lastConflict = null;
        });
      });
    }

    if (step === 3) {
      stepContent.innerHTML = step3;
      const options = document.querySelector('#service-options');
      options.textContent = '';

      const allowed = (services || []).filter(s => room.services.includes(s.id));

      if (!allowed.length) {
        const p = document.createElement('p');
        p.className = 'muted';
        p.textContent = 'Для этого помещения дополнительные услуги не предусмотрены.';
        options.append(p);
      }

      for (const s of allowed) {
        const label = document.createElement('label');
        label.className = 'check';

        const input = document.createElement('input');
        input.type = 'checkbox';
        input.value = s.id;
        input.checked = (draft.serviceIds || []).includes(s.id);

        input.addEventListener('change', () => {
          const ids = new Set(draft.serviceIds || []);
          if (input.checked) ids.add(s.id);
          else ids.delete(s.id);
          draft.serviceIds = [...ids];
          saveDraft(draft);
          updateSummary(room, draft, services, tariffs, step);
          clearFormError();
        });

        const span = document.createElement('span');
        span.textContent = `${s.name} +${s.price} ₽`;

        label.append(input, span);
        options.append(label);
      }
    }

    if (step === 4) {
      stepContent.innerHTML = step4;
      const review = document.querySelector('#review');
      review.textContent = '';

      const roomLine = document.createElement('p');
      roomLine.style.fontWeight = '600';
      roomLine.textContent = room.name;
      review.append(roomLine);

      const dateLine = document.createElement('p');
      dateLine.textContent = `Дата: ${draft.date || '—'}`;
      review.append(dateLine);

      const timeLine = document.createElement('p');
      const people = Number(draft.people);
      timeLine.textContent =
        `${draft.startHour}:00–${Number(draft.startHour) + Number(draft.hours)}:00 • ${people} ${plural(people, 'участник', 'участника', 'участников')}`;
      review.append(timeLine);

      const selected = (draft.serviceIds || [])
        .map(sid => services.find(s => s.id === sid))
        .filter(Boolean);

      if (selected.length) {
        for (const s of selected) {
          const p = document.createElement('p');
          p.className = 'muted';
          p.textContent = `${s.name} • ${s.price} ₽`;
          review.append(p);
        }
      } else {
        const p = document.createElement('p');
        p.className = 'muted';
        p.textContent = 'Без дополнительных услуг';
        review.append(p);
      }
    }

    if (nextBtn) nextBtn.textContent = step === 4 ? 'Подтвердить' : 'Продолжить';

    updateSummary(room, draft, services, tariffs, step);

    prevBtn.addEventListener('click', () => {
      if (step > 1) navigate(`/booking/${spaceId}/${step - 1}`);
      else navigate('/spaces');
    });

    cancelBtn.addEventListener('click', () => {
      if (confirm('Удалить черновик бронирования?')) {
        resetDraft();
        lastConflict = null;
        navigate('/spaces');
      }
    });

    form.addEventListener('submit', async e => {
      e.preventDefault();
      clearFormError();
      if (bookingRequestInFlight) return;

      if (step < 4) {
        const res = validateStep(step, draft, room, metaFull);
        if (!res.valid) {
          showErrors(res.errors);
          return;
        }
        saveDraft(draft);
        navigate(`/booking/${spaceId}/${step + 1}`);
        return;
      }

      const res = validateStep(4, draft, room, metaFull);
      if (!res.valid) {
        showErrors(res.errors);
        const firstStep = firstIncompleteStep(draft, room, metaFull);
        navigate(`/booking/${spaceId}/${firstStep}`, {replace: true});
        return;
      }

      bookingRequestInFlight = true;
      const btn = document.querySelector('#next-step');
      const original = btn ? btn.textContent : 'Подтвердить';
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Отправка...';
      }

      try {
        const result = await api.createBooking({
          spaceId: draft.spaceId,
          date: draft.date,
          startHour: draft.startHour,
          hours: draft.hours,
          people: draft.people,
          serviceIds: draft.serviceIds
        });

        resetDraft();
        lastConflict = null;
        navigate(`/confirmation/${result.id}`);
      } catch (err) {
        if (err.status === 409) {
          let intervals = [];
          try {
            intervals = await api.bookings({spaceId: draft.spaceId, date: draft.date});
          } catch {}
          lastConflict = {
            spaceId: draft.spaceId,
            date: draft.date,
            message: err.message,
            intervals
          };
          navigate(`/booking/${spaceId}/2`, {replace: true});
        } else if (err.status === 422) {
          lastConflict = {
            spaceId: draft.spaceId,
            date: draft.date,
            message: err.message,
            intervals: []
          };
          const target = /услуг/i.test(err.message) ? 3 : 2;
          navigate(`/booking/${spaceId}/${target}`, {replace: true});
        } else {
          showFormError(`${err.message}. Черновик сохранён. Проверьте сеть или историю бронирований.`);
        }
      } finally {
        bookingRequestInFlight = false;
        const b = document.querySelector('#next-step');
        if (b) {
          b.disabled = false;
          b.textContent = original;
        }
      }
    });
  } catch (e) {
    if (id !== renderSeq) return;
    if (e.status === 404) showNotFound('Помещение не найдено');
    else showNetworkError(e);
  }
}

async function renderConfirmation(bookingId, id) {
  setTitle('Бронирование оформлено');
  app.innerHTML = confirmation;

  const box = document.querySelector('#booking-result');

  try {
    const b = await api.booking(bookingId);
    if (id !== renderSeq) return;

    let room = null;
    try {
      room = await api.space(b.spaceId);
    } catch {}
    if (id !== renderSeq) return;

    const services = await getServices().catch(() => []);
    if (id !== renderSeq) return;

    const svc = (b.serviceIds || [])
      .map(sid => services.find(s => s.id === sid))
      .filter(Boolean)
      .map(s => `${s.name} (${s.price} ₽)`)
      .join(', ') || 'нет';

    box.textContent = '';

    const title = document.createElement('p');
    title.className = 'result-title';
    title.textContent = `Бронь № ${b.id} • ${b.total} ₽`;
    box.append(title);

    const meta = document.createElement('p');
    meta.className = 'muted';
    meta.textContent =
      `${room ? room.name : 'Помещение ' + b.spaceId} • ${b.date} • ${b.startHour}:00–${b.startHour + b.hours}:00`;
    box.append(meta);

    const extra = document.createElement('p');
    extra.className = 'muted small';
    extra.textContent = `Участники: ${b.people} • Услуги: ${svc}`;
    box.append(extra);
  } catch (e) {
    if (id !== renderSeq) return;
    if (e.status === 404) showNotFound('Бронирование не найдено');
    else box.textContent = `Не удалось загрузить бронирование: ${e.message}`;
  }
}

async function renderHistory(id) {
  setTitle('Мои бронирования');
  app.innerHTML = history;

  const list = document.querySelector('#bookings-list');

  try {
    const [bookings, spaces] = await Promise.all([api.bookings(), getSpaces()]);
    if (id !== renderSeq) return;

    const mine = bookings.filter(b => b.seed === false);
    list.textContent = '';

    if (!mine.length) {
      const p = document.createElement('p');
      p.className = 'muted';
      p.textContent = 'Пока нет созданных бронирований.';
      list.append(p);
      return;
    }

    for (const b of mine) {
      const room = spaces.find(s => s.id === b.spaceId);

      const art = document.createElement('article');
      art.className = 'history-card';

      const h = document.createElement('h2');
      h.textContent = `${room ? room.name : 'Помещение ' + b.spaceId} • № ${b.id}`;

      const p = document.createElement('p');
      p.className = 'meta';
      p.textContent = `${b.date} • ${b.startHour}:00–${b.startHour + b.hours}:00 • ${b.total} ₽`;

      const row = document.createElement('div');
      row.className = 'footer-row';

      const created = document.createElement('span');
      created.className = 'muted small';
      created.textContent = 'Создано';

      const a = document.createElement('a');
      a.className = 'button secondary small-btn';
      a.href = `/confirmation/${b.id}`;
      a.dataset.route = '';
      a.textContent = 'Открыть';

      row.append(created, a);
      art.append(h, p, row);
      list.append(art);
    }
  } catch (e) {
    if (id !== renderSeq) return;
    list.textContent = `Не удалось загрузить бронирования: ${e.message}`;
  }
}

async function renderPath(path) {
  const id = ++renderSeq;
  const route = matchRoute(path);

  if (route.name === 'home') {
    if (id !== renderSeq) return;
    renderHome();
    return;
  }
  if (route.name === 'notFound') {
    if (id !== renderSeq) return;
    showNotFound();
    return;
  }

  if (route.name === 'catalog') return renderCatalog(id);
  if (route.name === 'detail') return renderDetail(route.params.id, id);
  if (route.name === 'booking') return renderBooking(route.params.id, Number(route.params.step), id);
  if (route.name === 'confirmation') return renderConfirmation(route.params.id, id);
  if (route.name === 'history') return renderHistory(id);
}

startRouter(renderPath);