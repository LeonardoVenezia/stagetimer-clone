import test from 'node:test';
import assert from 'node:assert/strict';
import { newRoom, newTimer, apply, display, fmt } from '../engine.js';

const mk = () => { const r = newRoom('t'); apply(r, { type: 'addTimer', timer: { title: 'A', duration: 100 } }, 0); apply(r, { type: 'addTimer', timer: { title: 'B', duration: 50 } }, 0); return r; };

test('countdown runs and pauses', () => {
  const r = mk(); apply(r, { type: 'start' }, 1000);
  assert.equal(display(r, 11000).remainingMs, 90000);
  apply(r, { type: 'pause' }, 11000);
  assert.equal(display(r, 99999).remainingMs, 90000);
  apply(r, { type: 'start' }, 20000);
  assert.equal(display(r, 25000).remainingMs, 85000);
});
test('wrap-up phases and overtime', () => {
  const r = mk(); apply(r, { type: 'start' }, 0);
  assert.equal(display(r, 30000).phase, 'normal');
  assert.equal(display(r, 45000).phase, 'yellow');
  assert.equal(display(r, 90000).phase, 'red');
  const d = display(r, 101000); assert.equal(d.phase, 'overtime'); assert.equal(fmt(d.remainingMs), '-00:01');
});
test('next/prev and adjust', () => {
  const r = mk(); apply(r, { type: 'start' }, 0);
  apply(r, { type: 'next' }, 5000);
  assert.equal(display(r, 5000).timer.title, 'B');
  apply(r, { type: 'adjust', seconds: 60 }, 5000);
  assert.equal(display(r, 5000).remainingMs, 110000);
  apply(r, { type: 'prev' }, 6000);
  assert.equal(display(r, 6000).timer.title, 'A');
});
test('delete running timer resets run; bad action throws', () => {
  const r = mk(); apply(r, { type: 'start' }, 0);
  apply(r, { type: 'deleteTimer', id: r.run.timerId }, 1);
  assert.equal(r.run.timerId, null);
  assert.throws(() => apply(r, { type: 'nope' }));
});
test('message validation', () => {
  const r = mk(); apply(r, { type: 'message', text: 'hi', color: 'bogus', visible: true });
  assert.equal(r.message.color, 'white'); assert.equal(r.message.visible, true);
});

import { autoAdvance } from '../engine.js';
test('linked timer advances at exact end time, chaining', () => {
  const r = newRoom('t');
  apply(r, { type: 'addTimer', timer: { title: 'A', duration: 10, linked: true } }, 0);
  apply(r, { type: 'addTimer', timer: { title: 'B', duration: 5, linked: true } }, 0);
  apply(r, { type: 'addTimer', timer: { title: 'C', duration: 5 } }, 0);
  apply(r, { type: 'start' }, 1000);
  assert.equal(autoAdvance(r, 10999), false);
  assert.equal(autoAdvance(r, 17000), true); // A ended at 11000, B at 16000 -> C running
  assert.equal(display(r, 17000).timer.title, 'C');
  assert.equal(display(r, 17000).remainingMs, 4000);
  assert.equal(autoAdvance(r, 99000), false); // C not linked, stays
});

test('scheduled start fires at its time, once', () => {
  const r = newRoom('t');
  apply(r, { type: 'addTimer', timer: { title: 'A', duration: 10 } }, 0);
  apply(r, { type: 'schedule', id: r.timers[0].id, at: 5000 }, 0);
  assert.equal(autoAdvance(r, 4999), false);
  assert.equal(autoAdvance(r, 6000), true);
  assert.equal(display(r, 6000).remainingMs, 9000);
  assert.equal(r.schedule, null);
  assert.throws(() => apply(r, { type: 'schedule', id: 'zz', at: 1 }));
});

import { parseDuration } from '../engine.js';
test('parseDuration: mm:ss, h:mm:ss, plain minutes, invalid', () => {
  assert.equal(parseDuration('5:00'), 300);
  assert.equal(parseDuration('10:30'), 630);
  assert.equal(parseDuration('1:30:00'), 5400);
  assert.equal(parseDuration('15'), 900);
  assert.equal(parseDuration(' 0:45 '), 45);
  for (const bad of ['', 'abc', '5:7', '1:2:3:4', '-3']) assert.equal(parseDuration(bad), null, bad);
});

import { plan } from '../engine.js';
test('plan: clock times from the event start', () => {
  const r = newRoom(); r.timers.push(newTimer({ duration: 600 }), newTimer({ duration: 1800 }));
  assert.equal(plan(r).rows[0].start, null);
  apply(r, { type: 'setStart', time: '9:00' });
  const p = plan(r); assert.equal(r.startAt, '09:00');
  assert.deepEqual([p.rows[0].start, p.rows[0].end, p.rows[1].end, p.end, p.total], ['09:00', '09:10', '09:40', '09:40', 2400]);
  apply(r, { type: 'setStart', time: '23:50' }); assert.equal(plan(r).end, '00:30');
  assert.throws(() => apply(r, { type: 'setStart', time: '25:00' }));
  apply(r, { type: 'setStart', time: '' }); assert.equal(r.startAt, null);
});

import { toCsv, parseCsv } from '../engine.js';
test('csv: round trip with quotes, commas and header; bad time rejected', () => {
  const ts = [newTimer({ title: 'Say "hi", all', speaker: 'Ana, B', duration: 330 }), newTimer({ title: 'Long', duration: 3725 })];
  const back = parseCsv(toCsv(ts));
  assert.deepEqual(back, [{ title: 'Say "hi", all', speaker: 'Ana, B', duration: 330 }, { title: 'Long', speaker: '', duration: 3725 }]);
  assert.deepEqual(parseCsv('Intro,,5\nQ&A,Bob,10:00\n'), [{ title: 'Intro', speaker: '', duration: 300 }, { title: 'Q&A', speaker: 'Bob', duration: 600 }]);
  assert.throws(() => parseCsv('a,b,nope'));
  const r = newRoom(); apply(r, { type: 'importTimers', timers: back }); assert.equal(r.timers.length, 2);
});

test('headings are skipped by start/next/prev, linked advance and have zero duration', () => {
  const r = newRoom(); apply(r, { type: 'addHeading', title: 'Morning' });
  r.timers.push(newTimer({ title: 'A', duration: 60, linked: true }));
  apply(r, { type: 'addHeading', title: 'Afternoon' });
  r.timers.push(newTimer({ title: 'B', duration: 60 }));
  apply(r, { type: 'start' }, 1000); assert.equal(r.timers.find(t => t.id === r.run.timerId).title, 'A');
  apply(r, { type: 'next' }, 2000); assert.equal(r.timers.find(t => t.id === r.run.timerId).title, 'B');
  apply(r, { type: 'prev' }, 3000); assert.equal(r.timers.find(t => t.id === r.run.timerId).title, 'A');
  apply(r, { type: 'start', id: r.timers[0].id }, 3500); assert.equal(r.timers.find(t => t.id === r.run.timerId).title, 'A');
  Object.assign(r.run, { startedAt: 3000, elapsedBase: 0, running: true });
  assert.equal(autoAdvance(r, 3000 + 61000), true); assert.equal(r.timers.find(t => t.id === r.run.timerId).title, 'B');
  assert.equal(plan(Object.assign(r, { startAt: '10:00' })).total, 120);
});

test('setStyle validates and is part of the public room', () => {
  const r = newRoom(); apply(r, { type: 'setStyle', theme: 'green', size: 30, font: 'mono', title: false });
  assert.deepEqual(r.style, { theme: 'green', size: 30, font: 'mono', title: false });
  for (const bad of [{ theme: 'pink' }, { size: 5 }, { size: 99 }, { font: 'comic' }]) assert.throws(() => apply(r, { type: 'setStyle', ...bad }));
});
