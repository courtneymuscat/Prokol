import { describe, it, expect } from 'vitest'
import { syncAutoflowStepHabits } from '@/lib/autoflowStepHabits'

// A stand-in for the two tables this function writes to, with the real
// unique(client_autoflow_id, step_number) constraint on the instances
// table — that constraint is the whole reason the orphan can happen.
function fakeAdmin() {
  const habits = new Map<string, Record<string, unknown>>()
  const instances: Array<{ client_autoflow_id: string; step_number: number; habit_id: string }> = []
  let n = 0
  // Lets a test simulate another request getting in first, between this
  // call reading the instances table and writing its own row.
  let interleave: (() => void) | null = null

  const admin = {
    setInterleave(fn: () => void) { interleave = fn },
    habits,
    instances,
    activeHabits: () => [...habits.values()].filter((h) => h.active),
    from(table: string) {
      if (table === 'habits') {
        return {
          insert(row: Record<string, unknown>) {
            const id = `habit-${++n}`
            habits.set(id, { ...row, id })
            return { select: () => ({ single: async () => ({ data: { id }, error: null }) }) }
          },
          update(patch: Record<string, unknown>) {
            return { eq: async (_col: string, id: string) => { Object.assign(habits.get(id) ?? {}, patch); return { error: null } } }
          },
          delete() {
            return { eq: async (_col: string, id: string) => { habits.delete(id); return { error: null } } }
          },
        }
      }
      return {
        select() {
          return {
            eq: async (_col: string, flowId: string) => {
              const rows = instances.filter((i) => i.client_autoflow_id === flowId).map((i) => ({ ...i }))
              if (interleave) { const f = interleave; interleave = null; f() }
              return { data: rows, error: null }
            },
          }
        },
        async insert(row: { client_autoflow_id: string; step_number: number; habit_id: string }) {
          const clash = instances.some(
            (i) => i.client_autoflow_id === row.client_autoflow_id && i.step_number === row.step_number,
          )
          if (clash) return { error: { code: '23505', message: 'duplicate key value violates unique constraint' } }
          instances.push(row)
          return { error: null }
        },
      }
    },
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return admin as typeof admin & any
}

const HABIT = { name: 'Tick a protein serve at each main meal on 5 days.', icon: '🥩', unit: 'day', target: 5 }

const UNLOCKED = new Date('2026-11-26T00:00:00Z')
const day = (n: number) => new Date(UNLOCKED.getTime() + n * 86_400_000)

const base = {
  clientAutoflowId: 'flow-1',
  clientId: 'client-1',
  coachId: 'coach-1',
  stepsWithHabit: [{ step_number: 7, habit: HABIT, unlockedOn: UNLOCKED }],
}

describe('syncAutoflowStepHabits', () => {
  it('creates the habit once when the step unlocks', async () => {
    const admin = fakeAdmin()
    await syncAutoflowStepHabits(admin, { ...base, today: UNLOCKED })
    expect(admin.activeHabits()).toHaveLength(1)
    expect(admin.instances).toHaveLength(1)
  })

  it('does not create a second habit when run again', async () => {
    const admin = fakeAdmin()
    await syncAutoflowStepHabits(admin, { ...base, today: UNLOCKED })
    await syncAutoflowStepHabits(admin, { ...base, today: day(1) })
    expect(admin.activeHabits()).toHaveLength(1)
  })

  it('does nothing while the step is still locked', async () => {
    const admin = fakeAdmin()
    await syncAutoflowStepHabits(admin, {
      ...base,
      stepsWithHabit: [{ step_number: 7, habit: HABIT, unlockedOn: null }],
      today: UNLOCKED,
    })
    expect(admin.activeHabits()).toHaveLength(0)
    expect(admin.instances).toHaveLength(0)
  })

  it('leaves no orphan when another request wins the race', async () => {
    // Submitting a step syncs, and the due-steps poll fires off the same
    // submission milliseconds later. Both read an empty instances table,
    // both insert a habit, and only one instance row can be written.
    // The loser used to leave its habit behind with nothing pointing at
    // it, so nothing could ever deactivate it — the client saw the same
    // habit twice on their home screen, forever.
    const admin = fakeAdmin()
    admin.setInterleave(() => {
      admin.habits.set('habit-other', { id: 'habit-other', name: HABIT.name, active: true })
      admin.instances.push({ client_autoflow_id: 'flow-1', step_number: 7, habit_id: 'habit-other' })
    })

    await syncAutoflowStepHabits(admin, { ...base, today: UNLOCKED })

    expect(admin.activeHabits()).toHaveLength(1)
    expect(admin.activeHabits()[0].id).toBe('habit-other')
    expect(admin.instances).toHaveLength(1)
  })

  it('keeps the habit after the lesson is submitted', async () => {
    // Submitting the lesson that introduced a habit is not the same as
    // being finished with the habit. Ticking the lesson off early used to
    // make it disappear the same day.
    const admin = fakeAdmin()
    await syncAutoflowStepHabits(admin, { ...base, today: UNLOCKED })
    // The step is now submitted, so it is no longer "due" — but it is
    // still unlocked, which is what the window counts from.
    await syncAutoflowStepHabits(admin, { ...base, today: day(2) })
    expect(admin.activeHabits()).toHaveLength(1)
  })

  it('runs the habit for a fortnight, then deactivates it', async () => {
    const admin = fakeAdmin()
    await syncAutoflowStepHabits(admin, { ...base, today: UNLOCKED })
    await syncAutoflowStepHabits(admin, { ...base, today: day(13) })
    expect(admin.activeHabits()).toHaveLength(1)

    await syncAutoflowStepHabits(admin, { ...base, today: day(14) })
    expect(admin.activeHabits()).toHaveLength(0)
    // Never deleted — habit_logs history has to survive.
    expect(admin.habits.size).toBe(1)
  })

  it('runs two at a time with weekly lessons, never more', async () => {
    // Prokol Method topics land every 7 days. On any given day the
    // client should see the current fix plus the one before it.
    const admin = fakeAdmin()
    const weekly = [7, 9, 10, 12, 13].map((n, i) => ({
      step_number: n,
      habit: { ...HABIT, name: `Habit for step ${n}` },
      unlockedOn: day(i * 7),
    }))
    const activeOn = async (d: number) => {
      await syncAutoflowStepHabits(admin, {
        ...base,
        stepsWithHabit: weekly.map((w) => ({ ...w, unlockedOn: w.unlockedOn <= day(d) ? w.unlockedOn : null })),
        today: day(d),
      })
      return admin.activeHabits().map((h: { name: string }) => h.name).sort()
    }

    expect(await activeOn(0)).toEqual(['Habit for step 7'])
    expect(await activeOn(7)).toEqual(['Habit for step 7', 'Habit for step 9'])
    expect(await activeOn(14)).toEqual(['Habit for step 10', 'Habit for step 9'])
    expect(await activeOn(21)).toEqual(['Habit for step 10', 'Habit for step 12'])
    expect(await activeOn(28)).toEqual(['Habit for step 12', 'Habit for step 13'])
  })

  it('does not pile up for a client who falls weeks behind', async () => {
    // Opening the app for the first time on day 28 should surface the
    // current fix, not four weeks of backlog.
    const admin = fakeAdmin()
    const weekly = [7, 9, 10, 12, 13].map((n, i) => ({
      step_number: n,
      habit: { ...HABIT, name: `Habit for step ${n}` },
      unlockedOn: day(i * 7),
    }))
    await syncAutoflowStepHabits(admin, { ...base, stepsWithHabit: weekly, today: day(28) })
    expect(admin.activeHabits().map((h: { name: string }) => h.name)).toEqual(['Habit for step 12', 'Habit for step 13'])
  })
})
