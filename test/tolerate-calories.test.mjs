// Foods someone can tolerate (a mild penalty, never a filter) and the calorie answer (a rough calorie
// band per dish that the intake leans on). `node --test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MENUS, menuById } from '../js/menus.js';
import { parseList } from '../js/foods.js';
import { PRIOR, calorieBand, dislikeHits, dislikeNotes, profileForServer, score, summary, train } from '../js/learner.js';
import { deriveIntake, migrateIntake } from '../js/store.js';

const dish = (menu, id) => menuById(menu).dishes.find((d) => d.id === id);
const person = ({ likes = '', tolerates = '', dislikes = '', calories } = {}) => deriveIntake({
  v: 2, likes: parseList(likes), tolerates: parseList(tolerates), dislikes: parseList(dislikes), restrictions: [], cuisineChips: [], spice: 1, adventure: 1, ...(calories === undefined ? {} : { calories }),
});

test('a tolerated food is a small penalty, much smaller than any dislike, and gets a gentle note', () => {
  const d = dish('italian', 'risotto'); // mushrooms are the core
  const base = score(train(person({}), []), d);
  const tol = train(person({ tolerates: 'mushrooms' }), []);
  const dis = train(person({ dislikes: 'mushrooms' }), []);
  const tolPenalty = base - score(tol, d), disPenalty = base - score(dis, d);
  assert.ok(Math.abs(tolPenalty + PRIOR.tolerate) < 1e-9, `tolerate penalty ${tolPenalty}`);
  assert.ok(disPenalty > 4 * tolPenalty, 'a dislike counts far more than a tolerated food');
  const notes = dislikeNotes(tol, d);
  assert.equal(notes.length, 1);
  assert.match(notes[0].text, /can live with/);
  assert.ok(!summary(tol).dislikes.some((x) => /live with/.test(x)), 'not shown as something it learned you dislike');
});

test('a food in both lists counts only as tolerated', () => {
  const m = train(person({ tolerates: 'olives', dislikes: 'olives, mushrooms' }), []);
  assert.deepEqual(m.prefs.dislike.map((x) => x.label.toLowerCase()), ['mushroom']);
  assert.equal(dislikeHits(dish('italian', 'risotto'), m.prefs).length, 1);
});

test('the tolerate weight never turns positive, however often they pick such dishes', () => {
  const intake = person({ tolerates: 'mushrooms' });
  const menu = menuById('italian');
  const risotto = dish('italian', 'risotto');
  const rounds = Array.from({ length: 12 }, () => ({ options: menu.dishes, picked: [risotto.id] }));
  assert.ok((train(intake, rounds).w.tolerate ?? 0) <= 0);
});

test('every dish gets a calorie band, with a spread across the sample menus', () => {
  const count = { light: 0, medium: 0, hearty: 0 };
  for (const m of MENUS) for (const d of m.dishes) count[calorieBand(d)]++;
  for (const [k, n] of Object.entries(count)) assert.ok(n > 30, `${k}: ${n}`);
});

test('the calorie answer moves light and hearty dishes in the right direction', () => {
  const dishes = MENUS.flatMap((m) => m.dishes);
  const light = dishes.find((d) => calorieBand(d) === 'light'), hearty = dishes.find((d) => calorieBand(d) === 'hearty');
  const gap = (calories) => { const m = train(person({ calories }), []); return score(m, hearty) - score(m, light); };
  assert.ok(gap(0) < gap(3), 'lighter: hearty dishes drop relative to light ones');
  assert.ok(gap(2) > gap(3), 'hearty: hearty dishes rise');
  assert.ok(gap(1) < gap(3), 'balanced: a small nudge away from hearty');
});

test('calories and tolerated foods reach the menu reader as short phrases; old intakes default sensibly', () => {
  const intake = person({ tolerates: 'onion', calories: 0 });
  const p = profileForServer(train(intake, []), intake);
  assert.equal(p.calories, 0);
  assert.ok(p.tolerates.some((x) => /onion/.test(x)));
  assert.ok(!p.dislikes.some((x) => /onion/.test(x)));
  assert.ok(p.dislikes.every((x) => x.length <= 60));
  const old = migrateIntake({ v: 2, likes: [], dislikes: [], restrictions: [], cuisineChips: [], spice: 1, adventure: 1 });
  assert.equal(old.calories, 3);
  assert.deepEqual(old.tolerates, []);
});
