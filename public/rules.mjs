// Shared by the page and the API, so both check bookings the same way.
export const PS5 = 4;
export const DATES = Array.from({ length: 9 }, (_, i) => `2026-12-${17 + i}`); // offer: 17–25 Dec
// Half-hour marks 11:00 … 23:00 (shop hours)
export const TIMES = Array.from({ length: 25 }, (_, i) =>
  `${String(11 + (i >> 1)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
export const STATUSES = ['Booked', 'Arrived', 'Done', 'Cancelled'];
export const PAYMENTS = ['Pending', 'Advance', 'Full Paid'];

export const label = (t) => {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

// Free PS5s in each half-hour slot of a date. Cancelled bookings don't hold a screen.
export function freeSlots(bookings, date, excludeId) {
  const free = Object.fromEntries(TIMES.slice(0, -1).map((t) => [t, PS5]));
  for (const b of bookings) {
    if (b.date !== date || b.status === 'Cancelled' || b.id === excludeId) continue;
    for (const t in free) if (t >= b.start && t < b.end) free[t] -= b.screens;
  }
  return free;
}

function clean(b) {
  const s = (v) => String(v ?? '').trim();
  return {
    date: s(b.date), start: s(b.start), end: s(b.end),
    screens: Number(b.screens), players: Number(s(b.players) || NaN),
    name: s(b.name).replace(/\s+/g, ' '),
    phone: s(b.phone).replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, ''), // +91 / 0 prefix → 10 digits
    advance: Number(s(b.advance) || 0), pending: Number(s(b.pending) || 0),
    payment: s(b.payment) || 'Pending', status: s(b.status) || 'Booked', note: s(b.note),
  };
}

const amountError = (n, missing) =>
  !Number.isInteger(n) || n < 0 ? 'Enter the amount in whole rupees'
  : n > 100000 ? 'Amount looks too big'
  : n === 0 ? missing : null;

// Every problem with a booking, keyed by form field, in form order. Empty `errors` = OK to save.
export function validate(bookings, input, id) {
  const b = clean(input);
  const e = {};
  if (b.name.length < 2 || !/\p{L}/u.test(b.name)) e.name = 'Enter the customer name';
  else if (b.name.length > 60) e.name = 'Name is too long (max 60 characters)';
  if (!/^[6-9]\d{9}$/.test(b.phone)) e.phone = 'Enter a valid 10-digit mobile number';
  if (!DATES.includes(b.date)) e.date = 'Pick a date from 17 to 25 Dec';
  if (!TIMES.slice(0, -1).includes(b.start)) e.start = 'Pick a start time';
  if (!TIMES.includes(b.end) || b.end <= b.start) e.end = '"To" must be after "From"';

  const screensOk = Number.isInteger(b.screens) && b.screens >= 1 && b.screens <= PS5;
  if (!screensOk) e.screens = `Pick 1 to ${PS5} screens`;
  else if (b.status !== 'Cancelled' && !e.date && !e.start && !e.end) {
    const free = freeSlots(bookings, b.date, id);
    const t = Object.keys(free).find((t) => t >= b.start && t < b.end && free[t] < b.screens);
    if (t) e.screens = `Only ${Math.max(free[t], 0)} of ${PS5} screens free at ${label(t)}`;
  }
  const maxPlayers = (screensOk ? b.screens : PS5) * 4;
  if (!Number.isInteger(b.players) || b.players < 1) e.players = 'Enter the number of players';
  else if (b.players > maxPlayers) e.players = `Max ${maxPlayers} players on ${maxPlayers / 4} screen${maxPlayers > 4 ? 's' : ''} (4 per screen)`;

  if (!PAYMENTS.includes(b.payment)) e.payment = 'Pick a payment option';
  if (b.payment === 'Pending') b.advance = 0;   // nothing paid yet
  else {
    const err = amountError(b.advance, b.payment === 'Full Paid' ? 'Enter the amount paid' : 'Enter the advance amount');
    if (err) e.advance = err;
  }
  if (b.payment === 'Full Paid') b.pending = 0; // nothing left to collect
  else {
    const err = amountError(b.pending, 'Enter the pending amount');
    if (err) e.pending = err;
  }
  if (!STATUSES.includes(b.status)) e.status = 'Pick a status';
  if (b.note.length > 300) e.note = 'Note is too long (max 300 characters)';
  return { b, errors: e };
}

// Add (no id) or update (id) a booking. Throws an Error with `.errors` (per field) if invalid.
export function upsert(bookings, input, id, now) {
  const old = id && bookings.find((x) => x.id === id);
  if (id && !old) throw Error('This booking was deleted on another device');
  const { b, errors } = validate(bookings, input, id);
  if (Object.keys(errors).length) throw Object.assign(Error(Object.values(errors)[0]), { errors });
  const rec = { ...b, id: old ? id : crypto.randomUUID(), createdAt: old?.createdAt ?? now, updatedAt: now };
  return old ? bookings.map((x) => (x.id === id ? rec : x)) : [...bookings, rec];
}
