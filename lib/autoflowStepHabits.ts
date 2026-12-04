import type { SupabaseClient } from '@supabase/supabase-js'

type StepHabit = { name: string; icon: string; unit: string; target: number } | null

// How long a step's habit stays on the client's home screen, counted
// from the day the step unlocked.
//
// It is deliberately NOT tied to whether the step has been submitted.
// A habit is something you practise for a while; ticking off the lesson
// that introduced it is not the same as being done with it, and having
// it vanish the moment you hit submit punished finishing the lesson
// early. Prokol Method lessons land a week apart, so a fortnight means
// the current fix plus the one before it — two at a time, the newest
// always arriving as the oldest drops off, and nothing piling up for
// someone who falls behind.
export const HABIT_WINDOW_DAYS = 14

const DAY_MS = 86_400_000

function startOfDay(d: Date): number {
  const copy = new Date(d)
  copy.setHours(0, 0, 0, 0)
  return copy.getTime()
}

// Keeps a client's REAL, trackable habits in sync with their autoflow
// steps: a step's habit appears the day the step unlocks and runs for
// HABIT_WINDOW_DAYS, then deactivates (never deletes — habit_logs
// history has to survive). Called from the due-steps poll, which is
// where "has this step unlocked yet" is worked out anyway.
//
// `stepsWithHabit` should already have the per-client path resolved
// (see lib/autoflowPaths.ts) — this function only deals in the final,
// resolved habit definition, not the raw per-path authoring shape.
// `unlockedOn` is the day the step became available, or null if it
// hasn't yet.
//
// Must be called with an ADMIN client — writing to `habits` on a
// client's behalf isn't something the client's own session is allowed
// to do under RLS (only the coach can insert/update habits rows).
export async function syncAutoflowStepHabits(
  admin: SupabaseClient,
  params: {
    clientAutoflowId: string
    clientId: string
    coachId: string
    today?: Date
    stepsWithHabit: Array<{ step_number: number; habit: StepHabit; unlockedOn: Date | null }>
  },
) {
  const { clientAutoflowId, clientId, coachId, stepsWithHabit } = params
  const today = startOfDay(params.today ?? new Date())

  const { data: instances } = await admin
    .from('autoflow_step_habit_instances')
    .select('step_number, habit_id')
    .eq('client_autoflow_id', clientAutoflowId)
  const instanceByStep = new Map<number, string>(
    (instances ?? []).map((i) => [i.step_number as number, i.habit_id as string]),
  )
  const stepByNumber = new Map(stepsWithHabit.map((s) => [s.step_number, s]))

  // Every step that either currently has an instance, or currently
  // resolves to a habit — covers brand new, definition changed (e.g. a
  // path switch), habit removed entirely, and window run out.
  const relevantSteps = new Set<number>([
    ...instanceByStep.keys(),
    ...stepsWithHabit.filter((s) => s.habit).map((s) => s.step_number),
  ])

  for (const stepNumber of relevantSteps) {
    const step = stepByNumber.get(stepNumber)
    const habit = step?.habit ?? null
    const unlockedOn = step?.unlockedOn ?? null
    const daysSinceUnlock = unlockedOn === null ? null : Math.floor((today - startOfDay(unlockedOn)) / DAY_MS)
    const shouldBeActive = !!habit && daysSinceUnlock !== null && daysSinceUnlock >= 0 && daysSinceUnlock < HABIT_WINDOW_DAYS
    const existingHabitId = instanceByStep.get(stepNumber)

    if (shouldBeActive && habit) {
      if (!existingHabitId) {
        const { data: habitRow, error } = await admin
          .from('habits')
          .insert({
            coach_id: coachId,
            client_id: clientId,
            name: habit.name,
            type: 'daily',
            target: habit.target,
            unit: habit.unit,
            icon: habit.icon,
            active: true,
          })
          .select('id')
          .single()
        if (!error && habitRow) {
          const { error: instanceError } = await admin
            .from('autoflow_step_habit_instances')
            .insert({ client_autoflow_id: clientAutoflowId, step_number: stepNumber, habit_id: habitRow.id })
          if (instanceError) {
            // Another call to this function, running at the same moment,
            // already created the habit for this step and won the
            // unique(client_autoflow_id, step_number) race. That happens
            // in normal use: two dashboard components poll the due-steps
            // endpoint within milliseconds of each other.
            //
            // The habit row above is already written, and with no instance
            // row pointing at it nothing below would ever deactivate it —
            // it would sit on the client's home screen as a second copy of
            // the same habit forever. Take it straight back out. It is
            // milliseconds old, so there is nothing logged against it.
            await admin.from('habits').delete().eq('id', habitRow.id)
          }
        }
      } else {
        // Already exists — keep it current (and reactivated) in case the
        // resolved definition changed since it was created, e.g. the
        // client switched path and now a different variant applies.
        await admin
          .from('habits')
          .update({ name: habit.name, target: habit.target, unit: habit.unit, icon: habit.icon, active: true })
          .eq('id', existingHabitId)
      }
    } else if (existingHabitId) {
      // The window has run out, the habit was taken off the step, or the
      // client switched to a path that doesn't have one. Deactivate —
      // never delete, so habit_logs history survives.
      await admin.from('habits').update({ active: false }).eq('id', existingHabitId)
    }
  }
}
