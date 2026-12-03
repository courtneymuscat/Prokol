import { createServiceClient } from '@/lib/supabase/service'
import { sendPushToUser } from '@/lib/push'
import { sendEmail } from '@/lib/email'

export type CoachNotifyEvent =
  | 'food'
  | 'weight'
  | 'cycle'
  | 'workout'
  | 'habit'
  | 'photo'

const EVENT_LABEL: Record<CoachNotifyEvent, string> = {
  food: 'food',
  weight: 'a weigh-in',
  cycle: 'a cycle entry',
  workout: 'a workout',
  habit: 'habits',
  photo: 'a progress photo',
}

const EVENT_URL: Record<CoachNotifyEvent, (clientId: string) => string> = {
  food:    (id) => `/coach/clients/${id}?tab=food`,
  weight:  (id) => `/coach/clients/${id}?tab=measurements`,
  cycle:   (id) => `/coach/clients/${id}?tab=cycle`,
  workout: (id) => `/coach/clients/${id}?tab=calendar`,
  habit:   (id) => `/coach/clients/${id}`,
  photo:   (id) => `/coach/clients/${id}?tab=progress`,
}

/**
 * Fire a push to the client's coach when they log an event — gated by the
 * coach's per-client preference toggle. Safe to call fire-and-forget; logs
 * silently and never throws back into the caller's path.
 *
 * The `tag` collapses repeated events of the same type for the same client
 * into a single notification, so a coach watching food logs doesn't get
 * twenty pings if their client logs every snack.
 */
export async function notifyCoachOfClientLog(
  clientId: string,
  event: CoachNotifyEvent,
): Promise<void> {
  try {
    const admin = createServiceClient()

    // Resolve all active coaches for this client. Most clients have one but
    // the schema allows multiple — we notify every coach whose pref is on.
    const { data: rels } = await admin
      .from('coach_clients')
      .select('coach_id')
      .eq('client_id', clientId)
      .eq('status', 'active')

    if (!rels || rels.length === 0) return

    const coachIds = rels.map((r) => r.coach_id as string)

    const { data: prefs } = await admin
      .from('coach_notification_prefs')
      .select(`coach_id, ${event}`)
      .in('coach_id', coachIds)
      .eq('client_id', clientId)

    // A coach with no preference row gets all-enabled defaults (matches the UI).
    // Only skip coaches who EXPLICITLY set the pref to false.
    const prefMap = new Map(
      (prefs ?? []).map((p) => [(p as { coach_id: string }).coach_id, (p as Record<string, unknown>)[event]]),
    )
    const enabledCoaches = coachIds.filter((id) => {
      const val = prefMap.get(id)
      return val === undefined || val === true // no row = default on
    })

    if (enabledCoaches.length === 0) return

    // Look up the client's display name once for the push body
    const { data: profile } = await admin
      .from('profiles')
      .select('first_name, full_name')
      .eq('id', clientId)
      .single()
    const clientName =
      profile?.first_name?.trim() || profile?.full_name?.trim()?.split(' ')[0] || 'Your client'

    const body = `${clientName} just logged ${EVENT_LABEL[event]}`
    const url = EVENT_URL[event](clientId)

    await Promise.allSettled(
      enabledCoaches.map((coachId) =>
        sendPushToUser(coachId, {
          title: 'Client activity',
          body,
          url,
          icon: '/icons/icon-192.png',
          tag: `client-log-${event}-${clientId}`,
        }),
      ),
    )
  } catch (err) {
    console.error('notifyCoachOfClientLog failed', { clientId, event, err })
  }
}

/**
 * Tells the coach someone has bought a course, by email and by push.
 *
 * Until now nothing told her at all: Stripe emails a receipt to the buyer,
 * and the enrolment happens silently in the webhook. That's fine while
 * everything is automatic, but the "+ Training" packages deliberately
 * aren't — she assigns the program once she knows the person's setup — so
 * a sale she doesn't see is a client sitting with no training plan.
 *
 * Email as well as push because a push can be dismissed on a lock screen
 * and never seen again, and this one carries a job to do.
 *
 * Fire-and-forget: a notification must never fail a payment that has
 * already been taken.
 */
export async function notifyCoachOfPurchase(
  linkId: string,
  clientId: string,
  amountCents: number,
): Promise<void> {
  try {
    const supabase = createServiceClient()

    const { data: link } = await supabase
      .from('org_signup_links')
      .select('name, coach_id, org_id')
      .eq('id', linkId)
      .maybeSingle()
    if (!link) return

    let coachId = link.coach_id as string | null
    if (!coachId && link.org_id) {
      const { data: org } = await supabase.from('organisations').select('owner_id').eq('id', link.org_id).maybeSingle()
      coachId = (org?.owner_id as string | undefined) ?? null
    }
    if (!coachId) return

    const [{ data: coach }, { data: buyer }] = await Promise.all([
      supabase.from('profiles').select('email, full_name').eq('id', coachId).maybeSingle(),
      supabase.from('profiles').select('email, full_name').eq('id', clientId).maybeSingle(),
    ])

    const course = String(link.name ?? 'a course')
    const who = buyer?.full_name || buyer?.email || 'Someone'
    const amount = `$${(amountCents / 100).toFixed(2)}`
    // The only package that leaves something for her to do.
    const needsProgram = /\btraining\b/i.test(course)

    const action = needsProgram
      ? 'They need a training program assigned — everything else is already done.'
      : 'Nothing to do: they are enrolled and their plan is waiting for them.'

    if (coach?.email) {
      await sendEmail({
        to: coach.email,
        subject: needsProgram
          ? `New purchase — assign a program: ${course}`
          : `New purchase: ${course}`,
        html: `
          <p><strong>${who}</strong> just bought <strong>${course}</strong> (${amount}).</p>
          <p>${action}</p>
          <p>They're enrolled in the lessons and the weekly progress checks, starting today.</p>
          ${buyer?.email ? `<p>Contact: ${buyer.email}</p>` : ''}
          <p><a href="${process.env.NEXT_PUBLIC_APP_URL ?? 'https://www.prokol.io'}/coach/clients">Open your clients</a></p>
        `,
      })
    }

    await sendPushToUser(coachId, {
      title: needsProgram ? 'New purchase — assign a program' : 'New purchase',
      body: `${who} bought ${course}`,
      url: '/coach/clients',
      tag: `purchase-${clientId}`,
    })
  } catch (err) {
    console.error('notifyCoachOfPurchase:', err instanceof Error ? err.message : String(err))
  }
}
