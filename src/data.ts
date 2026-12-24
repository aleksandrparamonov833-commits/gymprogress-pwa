import { z } from "zod";
const id = z.int().positive(),
  count = id.max(2147483647),
  weight = z
    .number()
    .positive()
    .refine((n) => Math.fround(n) > 0 && isFinite(Math.fround(n)));
const name = z.string().trim().min(1),
  date = z.int().nonnegative().max(8640000000000000);
const exercise = z
  .object({
    id,
    name,
    muscleGroup: name,
    weightStep: weight,
    targetSets: count,
    minReps: count,
    maxReps: count,
  })
  .refine((e) => e.minReps <= e.maxReps);
const entry = z.object({ kg: weight, reps: count });
const draft = z
  .object({
    done: z.array(entry),
    index: z.int().nonnegative(),
    editing: z.boolean(),
    kg: z.string().regex(/^\d*\.?\d*$/),
    reps: z.string().regex(/^\d*$/),
  })
  .refine((d) => d.index <= d.done.length);
const named = z.object({ id, name });
const schema = z.object({
  version: z.literal(1),
  next: id,
  selected: id.nullable(),
  catalog: z.array(exercise),
  templates: z.array(named),
  links: z.array(
    z.object({
      templateId: id,
      exerciseId: id,
      position: z.int().nonnegative(),
    }),
  ),
  sessions: z.array(
    z.object({
      id,
      date,
      templateId: id.nullable(),
      templateName: name.nullable(),
      note: z.string(),
    }),
  ),
  sets: z.array(
    z.object({
      id,
      sessionId: id,
      exerciseId: id,
      setNumber: count,
      weight,
      reps: count,
      exerciseName: z.string(),
    }),
  ),
  weights: z.array(z.object({ id, date, weight })),
  notes: z.record(z.string().regex(/^\d+$/), z.string()),
  drafts: z.record(z.string().regex(/^\d+\/\d+$/), draft),
  rest: z.int().min(0).max(86400),
  until: date,
});
export type DB = z.infer<typeof schema>;
export type Exercise = z.infer<typeof exercise>;
export type Named = z.infer<typeof named>;
export type Draft = z.infer<typeof draft>;
export type Entry = z.infer<typeof entry>;
export type Change = (edit: (db: DB) => void, message?: string) => boolean;
export const key = "GymProgress.v1";
export function parse(json: string) {
  const db = schema.parse(JSON.parse(json));
  const check = (ok: boolean) => {
    if (!ok) throw Error("Нарушена структура данных");
  };
  function ids(list: NamedId[]) {
    const unique = new Set(list.map((item) => item.id));
    check(
      unique.size === list.length && list.every((item) => item.id < db.next),
    );
    return unique;
  }
  type NamedId = { id: number };
  const exercises = ids(db.catalog),
    days = ids(db.templates),
    sessions = ids(db.sessions);
  ids(db.sets);
  ids(db.weights);
  check(db.selected === null || days.has(db.selected));
  check(
    db.sessions.every((s) => s.templateId === null || days.has(s.templateId)),
  );
  check(
    db.links.every(
      (l) => days.has(l.templateId) && exercises.has(l.exerciseId),
    ),
  );
  const pairs = new Set(db.links.map((l) => l.templateId + "/" + l.exerciseId));
  check(
    pairs.size === db.links.length &&
      new Set(db.links.map((l) => l.templateId + "/" + l.position)).size ===
        pairs.size,
  );
  check(
    Object.keys(db.drafts).every((k) => pairs.has(k)) &&
      Object.keys(db.notes).every((k) => days.has(+k)),
  );
  check(
    db.sets.every((s) => sessions.has(s.sessionId) && s.exerciseId < db.next),
  );
  check(
    new Set(
      db.sets.map((s) => [s.sessionId, s.exerciseId, s.setNumber].join("/")),
    ).size === db.sets.length,
  );
  const newest = (a: { date: number; id: number }, b: typeof a) =>
    b.date - a.date || b.id - a.id;
  db.sessions.sort(newest);
  db.weights.sort(newest);
  db.links.sort(
    (a, b) => a.templateId - b.templateId || a.position - b.position,
  );
  return db;
}
export function seed(): DB {
  const items: [string, string, number][] = [
    ["Приседания со штангой", "Ноги", 2.5],
    ["Жим штанги лёжа", "Грудь", 2.5],
    ["Тяга верхнего блока", "Спина", 5],
    ["Жим гантелей сидя", "Плечи", 2],
    ["Сгибания с гантелями", "Бицепс", 2],
    ["Румынская тяга со штангой", "Ноги", 2.5],
    ["Жим гантелей лёжа", "Грудь", 2],
    ["Тяга горизонтального блока", "Спина", 5],
    ["Выпады с гантелями", "Ноги", 2],
    ["Разгибания рук на блоке", "Трицепс", 5],
  ];
  return {
    version: 1,
    next: 11,
    selected: null,
    templates: [
      { id: 1, name: "День А" },
      { id: 2, name: "День Б" },
    ],
    catalog: items.map(([name, muscleGroup, weightStep], i) => ({
      id: i + 1,
      name,
      muscleGroup,
      weightStep,
      targetSets: 3,
      minReps: 6,
      maxReps: 8,
    })),
    links: items.map((_, i) => ({
      templateId: i < 5 ? 1 : 2,
      exerciseId: i + 1,
      position: i % 5,
    })),
    sessions: [],
    weights: [],
    sets: [],
    drafts: {},
    notes: {},
    rest: 0,
    until: 0,
  };
}
export function members(db: DB, id: number) {
  return db.links
    .filter((l) => l.templateId === id)
    .map((l) => db.catalog.find((e) => e.id === l.exerciseId)!);
}
export function finish(db: DB, day: Named) {
  const sessionId = db.next++;
  db.sessions.unshift({
    id: sessionId,
    templateId: day.id,
    templateName: day.name,
    date: Date.now(),
    note: db.notes[day.id] || "",
  });
  for (const e of members(db, day.id)) {
    const k = day.id + "/" + e.id;
    db.drafts[k]?.done.forEach(({ kg, reps }, i) =>
      db.sets.push({
        id: db.next++,
        exerciseId: e.id,
        exerciseName: e.name,
        sessionId,
        weight: kg,
        reps,
        setNumber: i + 1,
      }),
    );
    delete db.drafts[k];
  }
  delete db.notes[day.id];
  db.until = 0;
}
export function prune(db: DB) {
  const keys = new Set(db.links.map((l) => l.templateId + "/" + l.exerciseId));
  for (const k of Object.keys(db.drafts)) if (!keys.has(k)) delete db.drafts[k];
}
