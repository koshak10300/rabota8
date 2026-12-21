function isWeekend(date) {
  const d = new Date(date + 'T12:00:00');
  return [0, 6].includes(d.getDay());
}

export function calculatePrice(room, draft, services, tariffs) {
  if (!room || !draft || !draft.date || !Number.isInteger(draft.hours) || draft.hours <= 0) {
    return {rent: 0, discount: 0, extras: 0, total: null, complete: false};
  }

  const d = new Date(draft.date + 'T12:00:00');
  if (Number.isNaN(d.getTime())) {
    return {rent: 0, discount: 0, extras: 0, total: null, complete: false};
  }

  const weekend = isWeekend(draft.date);
  const factor = weekend ? (tariffs.weekendFactor ?? 1.2) : 1;
  const rent = room.hourlyRate * draft.hours * factor;

  const discount = draft.hours >= (tariffs.discountFromHours ?? 4)
    ? rent * (tariffs.discountRate ?? 0.1)
    : 0;

  const chosen = Array.isArray(draft.serviceIds) ? draft.serviceIds : [];
  const extras = (services || [])
    .filter(s => chosen.includes(s.id))
    .reduce((sum, s) => sum + s.price, 0);

  const total = Math.round(rent - discount + extras);

  return {rent, discount, extras, total, complete: true, weekend};
}