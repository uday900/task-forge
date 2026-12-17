function applyTime(date, time) {
  const [hours, minutes] = (time || '00:00').split(':').map(Number);
  date.setHours(hours || 0, minutes || 0, 0, 0);
  return date;
}

function daysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}

export function getFirstRecurrenceDate(createdAt, recurrence) {
  const created = new Date(createdAt);
  const time = recurrence.time || '00:00';

  if (recurrence.frequency === 'daily') {
    created.setDate(created.getDate() + 1);
    return applyTime(created, time);
  }

  if (recurrence.frequency === 'weekly') {
    const weekday = Number(recurrence.weekday);
    const daysUntil = (weekday - created.getDay() + 7) % 7 || 7;
    created.setDate(created.getDate() + daysUntil);
    return applyTime(created, time);
  }

  if (recurrence.frequency === 'monthly') {
    const month = created.getMonth() + 1;
    const year = created.getFullYear() + Math.floor(month / 12);
    const normalizedMonth = month % 12;
    const day = Math.min(Number(recurrence.dayOfMonth) || 1, daysInMonth(year, normalizedMonth));
    return applyTime(new Date(year, normalizedMonth, day), time);
  }

  if (recurrence.frequency === 'custom') {
    const effectiveAt = new Date(recurrence.effectiveAt);
    effectiveAt.setDate(effectiveAt.getDate() + Number(recurrence.interval));
    while (effectiveAt <= created) {
      effectiveAt.setDate(effectiveAt.getDate() + Number(recurrence.interval));
    }
    return effectiveAt;
  }

  return null;
}

export function advanceRecurrenceDate(dateValue, recurrence) {
  const date = new Date(dateValue);

  if (recurrence.frequency === 'daily') {
    date.setDate(date.getDate() + 1);
    return applyTime(date, recurrence.time);
  }

  if (recurrence.frequency === 'weekly') {
    date.setDate(date.getDate() + 7);
    return applyTime(date, recurrence.time);
  }

  if (recurrence.frequency === 'monthly') {
    const targetMonth = date.getMonth() + 1;
    const year = date.getFullYear() + Math.floor(targetMonth / 12);
    const month = targetMonth % 12;
    const day = Math.min(
      Number(recurrence.dayOfMonth) || date.getDate(),
      daysInMonth(year, month)
    );
    return applyTime(new Date(year, month, day), recurrence.time);
  }

  if (recurrence.frequency === 'custom') {
    date.setDate(date.getDate() + Number(recurrence.interval));
    return date;
  }

  return null;
}

export function getNextFutureRecurrenceDate(recurrence, now = new Date()) {
  let nextDate = new Date(recurrence.nextDueAt);
  while (nextDate <= now) {
    nextDate = advanceRecurrenceDate(nextDate, recurrence);
  }
  return nextDate;
}

export function toLocalDateTimeValue(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16);
}
