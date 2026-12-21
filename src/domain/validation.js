const DEFAULT_TARIFFS = {
  openHour: 9,
  closeHour: 20,
  minHours: 1,
  maxHours: 8
};

function dateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function validDate(str) {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const d = new Date(str + 'T12:00:00');
  return !Number.isNaN(d.getTime()) && dateKey(d) === str;
}

export function validateStep(step, draft, room, meta = {}) {
  const errors = {};
  const tariffs = meta.tariffs || DEFAULT_TARIFFS;

  if (step === 1) {
    if (!room || !draft || Number(draft.spaceId) !== Number(room.id)) {
      errors.spaceId = 'Выберите помещение';
    }
  }

  if (step === 2) {
    if (!room) errors.spaceId = 'Помещение не найдено';

    if (!draft || !validDate(draft.date)) {
      errors.date = 'Введите корректную дату';
    } else if (meta.today && draft.date < meta.today) {
      errors.date = 'Дата не может быть в прошлом';
    }

    const sh = Number(draft?.startHour);
    const h = Number(draft?.hours);
    const p = Number(draft?.people);

    if (!Number.isInteger(sh) || sh < tariffs.openHour || sh >= tariffs.closeHour) {
      errors.startHour = 'Начало: целый час 9–19';
    }
    if (!Number.isInteger(h) || h < tariffs.minHours || h > tariffs.maxHours) {
      errors.hours = 'Длительность: 1–8 ч';
    }
    if (Number.isInteger(sh) && Number.isInteger(h) && sh + h > tariffs.closeHour) {
      errors.hours = 'Окончание не позже 20:00';
    }
    if (!Number.isInteger(p) || p < 1 || (room && p > room.capacity)) {
      errors.people = room ? `Участники: 1–${room.capacity}` : 'Некорректное число участников';
    }
  }

  if (step === 3) {
    if (!room) errors.spaceId = 'Помещение не найдено';
    const ids = Array.isArray(draft?.serviceIds) ? draft.serviceIds : [];

    if (new Set(ids).size !== ids.length) {
      errors.serviceIds = 'Услуги не должны повторяться';
    }
    if (room && ids.some(id => !room.services.includes(id))) {
      errors.serviceIds = 'Есть несовместимые услуги';
    }
  }

  if (step === 4) {
    [1, 2, 3].forEach(s => {
      Object.assign(errors, validateStep(s, draft, room, meta).errors);
    });
  }

  return {valid: Object.keys(errors).length === 0, errors};
}