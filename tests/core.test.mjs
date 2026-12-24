import { test } from "node:test";
import assert from "node:assert/strict";
import { seed, parse, finish, prune } from "../src/data.ts";
import { recommend, shift, prepare, select, rm } from "../src/progression.ts";
const e = seed().catalog[0];
const sets = (kg, ...reps) => reps.map((reps) => ({ kg, reps }));
for (const [reps, kg, target] of [
  [[8, 8], 35, 8],
  [[8, 8, 8], 37.5, 6],
  [[9, 8, 8], 37.5, 6],
  [[13, 8, 8], 37.5, 6],
  [[14, 8, 8], 37.5, 7],
  [[14, 12, 7], 35, 8],
  [[11, 11], 35, 8],
  [[11, 11, 11], 40, 6],
  [[7, 5, 4], 35, 6],
  [[7, 5, 8], 35, 8],
])
  test("35 × " + reps, () =>
    assert.deepEqual(recommend(e, sets(35, ...reps)).goal, {
      kg,
      reps: target,
    }),
  );
test("custom step, mixed weights and fractional shifts", () => {
  assert.equal(shift(0.1, 0.2), 0.3);
  assert.equal(shift(2, -2), 0);
  assert.deepEqual(
    recommend({ ...e, weightStep: 5 }, sets(35, 11, 11, 11)).goal,
    { kg: 40, reps: 6 },
  );
  assert.deepEqual(
    recommend({ ...e, weightStep: 1.25 }, [
      ...sets(10, 1, 1),
      ...sets(60, 8, 8, 8),
    ]).goal,
    { kg: 61.25, reps: 6 },
  );
  assert.deepEqual(
    recommend(
      { ...e, minReps: 8, maxReps: 10, weightStep: 5 },
      sets(60, 10, 10, 10),
    ).goal,
    { kg: 65, reps: 8 },
  );
});
test("prefill does not overwrite input or completed sets", () => {
  const d = select(sets(37, 7)),
    { goal } = recommend(e, d.done);
  assert.equal(prepare(d, goal, 6).reps, "8");
  assert.equal(prepare({ ...d, editing: true }, goal, 6).reps, "7");
  assert.equal(prepare(select(d.done, 0), goal, 6).reps, "7");
  assert.equal(rm(60, 7), 74);
});
test("snapshot survives deletion and a JSON round trip", () => {
  const db = seed();
  db.drafts["1/1"] = select(sets(60, 8, 8, 8));
  db.drafts["2/6"] = select(sets(30, 7));
  db.notes[1] = "Заметка";
  finish(db, db.templates[0]);
  db.catalog.shift();
  db.links.shift();
  prune(db);
  const copy = parse(JSON.stringify(db));
  assert.equal(copy.sessions[0].note, "Заметка");
  assert.equal(copy.sets[0].exerciseName, e.name);
  assert.equal(copy.sets.length, 3);
  assert.deepEqual(Object.keys(copy.drafts), ["2/6"]);
  db.sets.push(db.sets[0]);
  assert.throws(() => parse(JSON.stringify(db)));
});
test("reject broken links, invalid fields and unsupported versions", () => {
  const db = seed();
  for (const bad of [
    { version: 2 },
    { links: [...db.links, db.links[0]] },
    { catalog: [] },
    { catalog: [{ ...e, minReps: 10 }] },
    { rest: -1 },
  ])
    assert.throws(() => parse(JSON.stringify({ ...db, ...bad })));
});
