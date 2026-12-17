// Run: node check.mjs
import assert from 'node:assert';
import { upsert, validate, freeSlots } from './public/rules.mjs';

const base = { date: '2026-12-17', name: 'Ravi', phone: '9876543210', players: 2, payment: 'Pending', pending: 300 };
let list = upsert([], { ...base, start: '13:00', end: '15:00', screens: 3 }, null, 't');
list = upsert(list, { ...base, start: '14:00', end: '16:00', screens: 1 }, null, 't'); // 4/4 at 14:00
assert.throws(() => upsert(list, { ...base, start: '14:30', end: '15:00', screens: 1 }), /Only 0 of 4 screens free at 2:30 PM/);
assert.equal(upsert(list, { ...base, start: '15:00', end: '16:00', screens: 3 }).length, 3); // 13–15 ends at 15:00

const [a] = list;
assert.equal(upsert(list, { ...a, screens: 3 }, a.id, 't').length, 2);                    // edit keeps own screens
const cancelled = upsert(list, { ...a, status: 'Cancelled' }, a.id, 't');
assert.equal(freeSlots(cancelled, '2026-12-17')['13:00'], 4);                           // cancel frees screens

// Validation: every bad field reported at once, keyed by field.
const err = (input) => validate(list, { ...base, start: '11:00', end: '12:00', screens: 1, ...input }).errors;
assert.deepEqual(Object.keys(validate([], {}).errors), ['name', 'phone', 'date', 'start', 'end', 'screens', 'players', 'pending']);
assert.match(err({ players: 5 }).players, /Max 4 players/);
assert.match(err({ date: '2026-12-26' }).date, /17 to 25/);
assert.match(err({ end: '11:00' }).end, /after/);
assert.match(err({ phone: '12345' }).phone, /10-digit/);
assert.match(err({ phone: '5876543210' }).phone, /10-digit/);                        // Indian mobiles start 6–9
assert.deepEqual(err({ phone: '+91 98765-43210' }), {});                             // prefix/spaces OK
assert.equal(validate([], { ...base, start: '11:00', end: '12:00', screens: 1, phone: '09876543210' }).b.phone, '9876543210');
assert.match(err({ name: '1' }).name, /name/);
assert.equal(err({ name: 'राहुल' }).name, undefined);                                // Hindi names OK
assert.match(err({ payment: 'Advance', advance: '', pending: 100 }).advance, /advance amount/);
assert.match(err({ payment: 'Advance', advance: 200, pending: 0 }).pending, /pending amount/);
assert.match(err({ payment: 'Full Paid', advance: 0 }).advance, /amount paid/);
assert.match(err({ pending: 12.5 }).pending, /whole rupees/);

const [p] = upsert([], { ...base, start: '11:00', end: '12:00', screens: 1, payment: 'Pending', advance: 100, pending: 300 }, null, 't');
assert.deepEqual([p.advance, p.pending], [0, 300]);                                   // Pending: no advance
const [q] = upsert([], { ...base, start: '11:00', end: '12:00', screens: 1, payment: 'Full Paid', advance: 500, pending: 300 }, null, 't');
assert.deepEqual([q.advance, q.pending], [500, 0]);                                   // Full Paid: nothing pending
console.log('ok');
