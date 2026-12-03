import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { reportSeatUsage, reportWhiteLabelClientSeatUsage } from '@/lib/billing'

type StepForImmediateMessage = {
  step_number: number
  day_offset: number
  trigger_type: string | null
  automated_message: string | null
}

/**
 * Sends any day_offset=0 step's automated_message the moment an autoflow
 * is enrolled, rather than waiting for the once-daily push-reminders cron
 * to notice it's due. Mirrors the exact logic already proven in
 * app/api/coach/clients/[clientId]/autoflows/route.ts (a coach manually
 * assigning an autoflow to an existing client) — this was missing from
 * both acceptInvite and acceptOrgSignupLink below, so a step 1 welcome
 * message configured in the builder never actually reached anyone who
 * joined via an invite or a signup link, only clients a coach assigned
 * by hand. Logs to client_autoflow_message_log either way so the cron
 * never double-sends once it does run.
 */
async function sendImmediateDayZeroMessages(
  admin: ReturnType<typeof createAdminClient>,
  { coachId, clientId, flowId, steps }: { coachId: string; clientId: string; flowId: string; steps: StepForImmediateMessage[] },
): Promise<void> {
  const immediateSteps = steps.filter((s) => s.trigger_type !== 'on_step_complete' && s.day_offset === 0 && s.automated_message)
  if (immediateSteps.length === 0) return

  const { data: convo } = await admin
    .from('conversations')
    .upsert({ coach_id: coachId, client_id: clientId }, { onConflict: 'coach_id,client_id', ignoreDuplicates: false })
    .select('id')
    .single()
  if (!convo?.id) return

  await admin.from('messages').insert(
    immediateSteps.map((s) => ({ conversation_id: convo.id, sender_id: coachId, body: s.automated_message as string, is_automated: true }))
  )
  await admin.from('conversations').update({ last_message_at: new Date().toISOString() }).eq('id', convo.id)
  // ignoreDuplicates lets a retry (or the cron later seeing the same step) pass through cleanly.
  await admin.from('client_autoflow_message_log').upsert(
    immediateSteps.map((s) => ({ client_autoflow_id: flowId, step_number: s.step_number })),
    { onConflict: 'client_autoflow_id,step_number', ignoreDuplicates: true },
  )
}

/**
 * Accept a coach invite by token.
 * Called after a user signs up or logs in with an invite token.
 * Safe to call multiple times — does nothing if already accepted.
 */
export async function acceptInvite(token: string, clientId: string): Promise<void> {
  // Use admin client for invite lookup — RLS blocks the signing-up user from reading coach_invites
  const admin = createAdminClient()

  // Select core columns first — form_id column may not exist yet if migration hasn't run
  const { data: invite } = await admin
    .from('coach_invites')
    .select('id, coach_id, status, expires_at, service_id, org_id')
    .eq('token', token)
    .single()

  if (!invite) return
  // Revoked invites are completely invalid
  if (invite.status === 'revoked') return
  // Expired invites that were never accepted are invalid
  if (new Date(invite.expires_at) < new Date() && invite.status !== 'accepted') return

  // Try to get optional columns separately (may not exist yet if migration hasn't run)
  let formId: string | null = null
  let formSaveToFile = false
  let autoflowId: string | null = null
  try {
    const { data: fi } = await admin
      .from('coach_invites')
      .select('form_id, form_save_to_file, autoflow_id')
      .eq('token', token)
      .single()
    formId = (fi as { form_id?: string | null })?.form_id ?? null
    formSaveToFile = (fi as { form_save_to_file?: boolean })?.form_save_to_file ?? false
    autoflowId = (fi as { autoflow_id?: string | null })?.autoflow_id ?? null
  } catch { /* columns don't exist yet */ }

  // Always ensure coach_clients has an 'active' row for this pair and the
  // profile is marked coached — safe to run multiple times.
  //
  // We deliberately UPDATE first then INSERT-if-missing rather than upserting,
  // because the previous upsert relied on a unique constraint on
  // (coach_id, client_id) that may not exist in every environment. Without
  // that constraint, an upsert silently inserts a duplicate row alongside
  // the original 'pending_invite' row — the coach then sees the client twice
  // (once as Pending, once as Active). Explicit update-then-insert is
  // deterministic and doesn't depend on a particular constraint shape.
  // invite.org_id tags which org this client belongs to (set at invite
  // creation — see app/api/coach/invite/route.ts's effectiveOrgId). Writing
  // it onto coach_clients here too (not just the invite row) is what lets
  // every org-scoped client query actually filter by org_id instead of just
  // coach_id — without it, a coach who owns more than one org (see gym
  // org-switching in lib/admin.ts) would see every org's clients bleed
  // into every other org's client list, since they're all the same coach_id.
  const updatePatch: Record<string, unknown> = {
    accepted_at: new Date().toISOString(),
    status: 'active',
    service_id: invite.service_id ?? null,
    org_id: invite.org_id ?? null,
  }
  if (formId !== null) updatePatch.form_id = formId

  const { data: updatedRows, error: updateError } = await admin
    .from('coach_clients')
    .update(updatePatch)
    .eq('coach_id', invite.coach_id)
    .eq('client_id', clientId)
    .select('id')

  if (updateError) {
    console.error('acceptInvite: coach_clients update error:', updateError.message)
  }

  if (!updatedRows || updatedRows.length === 0) {
    const insertRow: Record<string, unknown> = {
      coach_id: invite.coach_id,
      client_id: clientId,
      accepted_at: new Date().toISOString(),
      status: 'active',
      service_id: invite.service_id ?? null,
      org_id: invite.org_id ?? null,
    }
    if (formId !== null) insertRow.form_id = formId
    const { error: insertError } = await admin.from('coach_clients').insert(insertRow)
    if (insertError) {
      console.error('acceptInvite: coach_clients insert error:', insertError.message)
    }
  }

  // Belt-and-braces cleanup: if any duplicate 'pending_invite' rows exist for
  // this pair (from past upsert misses), remove them so the coach view shows
  // a single active client instead of one pending + one active.
  await admin
    .from('coach_clients')
    .delete()
    .eq('coach_id', invite.coach_id)
    .eq('client_id', clientId)
    .eq('status', 'pending_invite')
  const profilePatch: Record<string, unknown> = {
    subscription_tier: 'coached',
    onboarding_completed: true,
  }
  // Gym members onboard through this exact same invite flow — the only
  // difference is the invite carries which gym org they're joining, so
  // their branding/permissions resolve against that org (see lib/org.ts).
  // Non-gym invites simply don't set org_id here, leaving existing profiles
  // untouched.
  if (invite.org_id) profilePatch.org_id = invite.org_id
  await admin.from('profiles').update(profilePatch).eq('id', clientId)

  // Report seat usage for overage billing (non-blocking)
  reportSeatUsage(invite.coach_id).catch((err) =>
    console.error('reportSeatUsage error:', err instanceof Error ? err.message : String(err))
  )

  // Also report against the org's own client allowance when this client
  // belongs to a white-label org — invite.org_id (an admin manually tagging
  // a gym member) takes priority over the inviting coach's own org, same
  // precedence used for the tag itself (see app/api/coach/invite/route.ts).
  ;(async () => {
    const effectiveOrgId = invite.org_id
      ?? (await admin.from('profiles').select('org_id').eq('id', invite.coach_id).single()).data?.org_id
      ?? null
    if (effectiveOrgId) await reportWhiteLabelClientSeatUsage(effectiveOrgId)
  })().catch((err) =>
    console.error('reportWhiteLabelClientSeatUsage error:', err instanceof Error ? err.message : String(err))
  )

  // One-time actions — only run on the first acceptance
  if (invite.status !== 'pending') return

  // Auto-assign autoflow if one was specified in the invite
  if (autoflowId) {
    try {
      const { data: tpl } = await admin
        .from('autoflow_templates')
        .select('id, name, total_steps')
        .eq('id', autoflowId)
        .single()

      if (tpl) {
        const startDate = new Date().toISOString().split('T')[0]
        const { data: flow } = await admin
          .from('client_autoflows')
          .insert({
            coach_id: invite.coach_id,
            client_id: clientId,
            template_id: autoflowId,
            name: tpl.name,
            start_date: startDate,
            status: 'active',
          })
          .select('id')
          .single()

        if (flow) {
          const { data: steps } = await admin
            .from('autoflow_template_steps')
            .select('step_number, title, day_offset, trigger_type, automated_message')
            .eq('template_id', autoflowId)
            .order('step_number')

          if (steps && steps.length > 0) {
            const [y, m, d] = startDate.split('-').map(Number)
            const events = steps
              .filter((s) => (s as Record<string, unknown>).trigger_type !== 'on_step_complete')
              .map((s) => ({
                coach_id: invite.coach_id,
                client_id: clientId,
                event_date: new Date(Date.UTC(y, m - 1, d + s.day_offset)).toISOString().split('T')[0],
                type: 'autoflow',
                title: `${tpl.name} — Step ${s.step_number}${s.title ? `: ${s.title}` : ''}`,
                content: { flow_id: flow.id, step_number: s.step_number, link: `/autoflows/${flow.id}/${s.step_number}` },
              }))
            if (events.length > 0) await admin.from('calendar_events').insert(events)

            await sendImmediateDayZeroMessages(admin, { coachId: invite.coach_id, clientId, flowId: flow.id, steps })
          }
        }
      }
    } catch { /* autoflow assignment is non-critical */ }
  }

  await admin.from('coach_invites').update({ status: 'accepted' }).eq('id', invite.id)
}

/**
 * Accept a reusable signup link by code — either a gym's link (org_id set,
 * free, every member of that gym enrolls through it) or an individual
 * link Court sells directly (org_id null, coach_id set instead, usually
 * payment-gated — see app/program-checkout/[code]/page.tsx and the
 * webhook branch in app/api/stripe/webhook/route.ts). Unlike acceptInvite's
 * coach_invites (single-recipient, single-use — gated on invite.status
 * ever flipping pending -> accepted so the one-time effects only fire
 * once), an org_signup_links code is reusable indefinitely: every distinct
 * signup through it runs the full enrollment, each with their own fresh
 * client_id, so there's no "already accepted" state to guard against here.
 *
 * coach_id for a gym client is the org's owner (Court, since she owns
 * every gym she creates) rather than an inviting coach's id — gyms have no
 * dedicated staff in this model, and this is what makes the existing coach
 * client-detail page (app/coach/clients/[clientId]/page.tsx, which
 * authorizes purely on coach_clients.coach_id = you) work for gym clients
 * with no new UI. An individual link's coach_id is used directly instead,
 * since there's no org to resolve it through.
 *
 * Mirrors acceptInvite's proven autoflow-enrollment logic (same template
 * fetch -> client_autoflows insert -> calendar_events for day-offset
 * steps), looped over every autoflow attached to the link, plus an
 * optional protocol enrollment acceptInvite doesn't do. Macro targets are
 * deliberately NOT set here — see the onboarding_completed comment below
 * for why a member's own /onboarding submission is what sets those.
 */
export async function acceptOrgSignupLink(code: string, clientId: string): Promise<void> {
  const admin = createAdminClient()

  const { data: link } = await admin
    .from('org_signup_links')
    .select('id, org_id, coach_id, protocol_sections, is_active')
    .eq('code', code)
    .single()

  if (!link || !link.is_active) return

  // A gym link resolves the coach via the org's owner (unchanged, proven
  // path — Court owns every gym she creates, so this still ultimately
  // lands under her own coach_id). An individual link (no org involved,
  // e.g. Court selling a program directly) has no org to resolve through,
  // so it carries its own coach_id directly instead.
  let coachId: string
  if (link.org_id) {
    const { data: org } = await admin
      .from('organisations')
      .select('owner_id')
      .eq('id', link.org_id)
      .single()
    if (!org?.owner_id) return
    coachId = org.owner_id as string
  } else {
    if (!link.coach_id) return
    coachId = link.coach_id as string
  }

  // org_id is only ever written when the link actually has one — an
  // individual link must not overwrite a client's existing org_id (if any)
  // with null.
  const orgFields = link.org_id ? { org_id: link.org_id } : {}

  // Same update-then-insert pattern as acceptInvite — deterministic
  // regardless of whether a unique constraint on (coach_id, client_id)
  // exists in every environment.
  const { data: updatedRows } = await admin
    .from('coach_clients')
    .update({ accepted_at: new Date().toISOString(), status: 'active', ...orgFields })
    .eq('coach_id', coachId)
    .eq('client_id', clientId)
    .select('id')

  if (!updatedRows || updatedRows.length === 0) {
    await admin.from('coach_clients').insert({
      coach_id: coachId,
      client_id: clientId,
      accepted_at: new Date().toISOString(),
      status: 'active',
      ...orgFields,
    })
  }

  // Deliberately NOT onboarding_completed: true — neither a gym nor a
  // self-serve individual purchase has coaching staff to manually set a
  // new member's macros (unlike a regular coach_invites acceptance), so
  // the member needs to actually go through the self-service TDEE
  // onboarding flow (/onboarding) themselves to get real targets.
  // app/api/onboarding/complete already resolves their tier to 'coached'
  // on its own once it sees this active coach_clients row, so setting
  // subscription_tier here is just so coached-only UI (bottom nav,
  // messaging) is correct immediately rather than only after onboarding.
  await admin.from('profiles').update({
    ...orgFields,
    subscription_tier: 'coached',
  }).eq('id', clientId)

  reportSeatUsage(coachId).catch((err) =>
    console.error('acceptOrgSignupLink: reportSeatUsage error:', err instanceof Error ? err.message : String(err))
  )
  if (link.org_id) {
    reportWhiteLabelClientSeatUsage(link.org_id).catch((err) =>
      console.error('acceptOrgSignupLink: reportWhiteLabelClientSeatUsage error:', err instanceof Error ? err.message : String(err))
    )
  }

  // Autoflows — a link can carry more than one (e.g. nutrition + check-in),
  // all enrolling simultaneously, each with start_date = today.
  const { data: linkAutoflows } = await admin
    .from('org_signup_link_autoflows')
    .select('autoflow_id')
    .eq('link_id', link.id)

  for (const { autoflow_id: autoflowId } of linkAutoflows ?? []) {
    try {
      const { data: tpl } = await admin
        .from('autoflow_templates')
        .select('id, name, total_steps')
        .eq('id', autoflowId)
        .single()
      if (!tpl) continue

      // Signing up is retryable — a slow first attempt, a refresh, or a
      // double-tapped button can all reach here more than once for the same
      // person. Without this the client ends up enrolled several times over
      // and receives every check-in and automated message once per copy.
      const { data: alreadyEnrolled } = await admin
        .from('client_autoflows')
        .select('id')
        .eq('client_id', clientId)
        .eq('template_id', autoflowId)
        .eq('status', 'active')
        .maybeSingle()
      if (alreadyEnrolled) continue

      const startDate = new Date().toISOString().split('T')[0]
      const { data: flow } = await admin
        .from('client_autoflows')
        .insert({
          coach_id: coachId,
          client_id: clientId,
          template_id: autoflowId,
          name: tpl.name,
          start_date: startDate,
          status: 'active',
        })
        .select('id')
        .single()
      if (!flow) continue

      const { data: steps } = await admin
        .from('autoflow_template_steps')
        .select('step_number, title, day_offset, trigger_type, automated_message')
        .eq('template_id', autoflowId)
        .order('step_number')

      if (steps && steps.length > 0) {
        const [y, m, d] = startDate.split('-').map(Number)
        const events = steps
          .filter((s) => (s as Record<string, unknown>).trigger_type !== 'on_step_complete')
          .map((s) => ({
            coach_id: coachId,
            client_id: clientId,
            event_date: new Date(Date.UTC(y, m - 1, d + s.day_offset)).toISOString().split('T')[0],
            type: 'autoflow',
            title: `${tpl.name} — Step ${s.step_number}${s.title ? `: ${s.title}` : ''}`,
            content: { flow_id: flow.id, step_number: s.step_number, link: `/autoflows/${flow.id}/${s.step_number}` },
          }))
        if (events.length > 0) await admin.from('calendar_events').insert(events)

        await sendImmediateDayZeroMessages(admin, { coachId, clientId, flowId: flow.id, steps })
      }
    } catch { /* per-autoflow enrollment is non-critical — don't block the rest */ }
  }

  if (link.protocol_sections) {
    await admin.from('client_protocol').upsert({
      client_id: clientId,
      coach_id: coachId,
      sections: link.protocol_sections,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'client_id,coach_id' })
  }
}

/**
 * Verify the current request is from a coach and return their user id.
 * Returns null if the user is not authenticated or not a coach.
 */
export async function requireCoach(): Promise<string | null> {
  const supabase = await createClient()
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return null

  const { data: profile } = await supabase
    .from('profiles')
    .select('user_type')
    .eq('id', session.user.id)
    .single()

  if (profile?.user_type !== 'coach' && profile?.user_type !== 'business') return null
  return session.user.id
}

/**
 * Tags a buyer according to the course they bought.
 *
 * A course's autoflows can't express the thing that actually separates the
 * packages: Guided buyers get a weekly reply from Court, Self-guided don't,
 * and both carry identical lessons and progress checks. So the difference
 * lives in the course name, and any of the coach's own tags whose name
 * appears in it is applied — "The Prokol Method — Guided + Training" picks
 * up both "Guided" and "Training".
 *
 * Deliberately driven by names rather than a hidden column: Court can see
 * why a tag landed, and renaming a tag or a course changes the behaviour in
 * the way she'd expect. Nothing is removed if no tag matches.
 */
export async function applySignupLinkTags(linkId: string, clientId: string): Promise<void> {
  const admin = createAdminClient()

  const { data: link } = await admin
    .from('org_signup_links')
    .select('name, coach_id, org_id')
    .eq('id', linkId)
    .maybeSingle()
  if (!link?.name) return

  // Gym links resolve their coach through the org, the same way enrolment does.
  let coachId = link.coach_id as string | null
  if (!coachId && link.org_id) {
    const { data: org } = await admin.from('organisations').select('owner_id').eq('id', link.org_id).maybeSingle()
    coachId = (org?.owner_id as string | undefined) ?? null
  }
  if (!coachId) return

  const { data: tags } = await admin
    .from('client_tags')
    .select('id, name')
    .eq('coach_id', coachId)
  if (!tags?.length) return

  const courseName = String(link.name).toLowerCase()
  const matched = tags.filter((t) => {
    const name = String(t.name).trim().toLowerCase()
    if (!name) return false
    // Whole words only, and a hyphen counts as part of the word rather
    // than a boundary: without that, "Self-guided" matches the tag
    // "Guided" and the buyer is marked as owed a weekly reply they didn't
    // pay for — the exact opposite of what they bought.
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return new RegExp(`(^|[^a-z0-9-])${escaped}([^a-z0-9-]|$)`).test(courseName)
  })
  if (!matched.length) return

  // Buying twice, or a retried webhook, must not stack duplicate rows.
  await admin
    .from('client_tag_assignments')
    .upsert(
      matched.map((t) => ({ tag_id: t.id, client_id: clientId, coach_id: coachId })),
      { onConflict: 'tag_id,client_id' },
    )
}
