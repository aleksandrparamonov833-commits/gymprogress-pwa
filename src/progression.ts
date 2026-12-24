import Decimal from "decimal.js-light";
import type { Exercise, Entry, Draft } from "./data";
export const rm = (weight: number, reps: number) => weight * (1 + reps / 30);
export const label = (kg: number) => Number(kg.toFixed(2)) + " кг";
export const show = (n: number) => new Decimal(n).toFixed();
export const kilos = (s: string) => {
  const n = Number(s.trim().replace(",", "."));
  return /^\+?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(
    s.trim().replace(",", "."),
  ) &&
    Math.fround(n) > 0 &&
    isFinite(Math.fround(n))
    ? n
    : 0;
};
export function shift(n: number, step: number) {
  const v = new Decimal(n).plus(step).toNumber();
  return Math.fround(v) > 0 && isFinite(Math.fround(v)) ? v : 0;
}
function increase(e: Exercise, base: number, sets: Entry[]) {
  const { minReps: min, maxReps: max, weightStep: step } = e;
  const next = shift(base, step) || base;
  if (sets.reduce((s, x) => s + x.reps, 0) / sets.length < max + 2)
    return { kg: next, reps: min };
  const mean = sets.reduce((s, x) => s + rm(base, x.reps), 0) / sets.length;
  const ideal = mean / (1 + min / 30);
  const predict = (kg: number) => Math.round(30 * (mean / kg - 1));
  const multiple = (n: number) => new Decimal(step).times(n).toNumber();
  const options = [Math.floor(ideal / step), Math.ceil(ideal / step)]
    .map(multiple)
    .filter(
      (n) =>
        isFinite(Math.fround(n)) &&
        n > base &&
        predict(n) >= min &&
        predict(n) <= max,
    )
    .sort((a, b) => Math.abs(a - ideal) - Math.abs(b - ideal));
  const fallback = multiple(Math.floor(base / step) + 1);
  const kg =
    options[0] ??
    (fallback > base && isFinite(Math.fround(fallback)) ? fallback : next);
  return { kg, reps: Math.min(max, Math.max(min, predict(kg))) };
}
// Live advice uses only the last confirmed set, even after a change of weight.
export function nextSet(e: Exercise, last: Entry) {
  const { minReps, maxReps, weightStep } = e;
  const { kg, reps } = last;
  const range = minReps === maxReps ? String(minReps) : `${minReps}–${maxReps}`;
  if (reps <= maxReps) {
    const result = reps < minReps ? "ниже цели" : "в пределах цели";
    return {
      goal: { kg, reps: reps < minReps ? minReps : maxReps },
      text: `${reps} повт. — ${result} (${range}). На следующий подход оставь ${show(kg)} кг.`,
    };
  }

  const target = Math.round((minReps + maxReps) / 2);
  // Epley e1RM / (1 + target / 30), cancelling the two factors of 30.
  const raw = new Decimal(kg).times(30 + reps).div(30 + target);
  const nearest = raw.div(weightStep).toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
  // The starting weight may itself be off the equipment's step grid.
  const minimum = new Decimal(kg)
    .div(weightStep)
    .toDecimalPlaces(0, Decimal.ROUND_CEIL)
    .plus(1);
  const next = (nearest.lt(minimum) ? minimum : nearest)
    .times(weightStep)
    .toNumber();
  if (!Number.isFinite(Math.fround(next)) || next <= kg) {
    return {
      goal: { kg, reps: target },
      text: "Не удалось подобрать больший вес. Проверь вес и шаг упражнения.",
    };
  }
  return {
    goal: { kg: next, reps: target },
    text: `${reps} повт. — выше цели (${range}). На следующий подход поставь ${show(next)} кг.`,
  };
}

// The first set of a new workout still uses the previous session's working sets.
export function recommend(e: Exercise, entries: Entry[]) {
  const { targetSets: t, minReps: min, maxReps: max } = e;
  if (!entries.length)
    return {
      goal: null,
      text: "Старт: " + t + " × " + min + "–" + max + " повт.",
    };
  const base = Math.max(...entries.map((s) => s.kg)),
    work = entries.filter((s) => s.kg === base);
  const goal =
    work.filter((s) => s.reps < min).length >= 2
      ? { kg: base, reps: min }
      : work.length >= t && work.every((s) => s.reps >= max)
        ? increase(e, base, work)
        : { kg: base, reps: max };
  const reps = work.map((s) => s.reps).join("/"),
    result = show(base) + " кг: " + reps;
  const target =
    t <= 8 ? Array(t).fill(goal.reps).join("/") : t + " × " + goal.reps;
  const text =
    goal.kg === base
      ? "Держи " +
        show(base) +
        " кг → цель " +
        target +
        " (сейчас " +
        (entries.length === work.length ? reps : result) +
        ")"
      : "Ставь " +
        show(goal.kg) +
        " кг × " +
        goal.reps +
        " (прошлый раз " +
        result +
        ", +" +
        new Decimal(goal.kg).minus(base).toFixed() +
        " кг)";
  return { goal, text };
}
export function select(done: Entry[], index = done.length): Draft {
  const x = done[index] ?? done.at(-1);
  return {
    done,
    index,
    editing: false,
    kg: x ? show(x.kg) : "",
    reps: x ? String(x.reps) : "",
  };
}
export function prepare(
  d: Draft | undefined,
  goal: Entry | null,
  min: number,
): Draft {
  if (!d)
    return {
      ...select([]),
      kg: goal ? show(goal.kg) : "",
      reps: String(goal?.reps ?? min),
    };
  if (!goal || d.editing || d.index < d.done.length) return d;
  return {
    ...d,
    kg: show(goal.kg),
    reps: String(
      kilos(d.kg) === goal.kg ? Math.max(+d.reps, goal.reps) : goal.reps,
    ),
  };
}
