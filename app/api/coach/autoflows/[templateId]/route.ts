import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireCoach } from '@/lib/coach'
import { getOrgForUser, getOrgTemplateContext } from '@/lib/org'
import type { NextRequest } from 'next/server'

type Ctx = { params: Promise<{ templateId: string }> }

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { templateId } = await params
  const coachId = await requireCoach()
  if (!coachId) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const supabase = await createClient()
  const { data: ownTemplate } = await supabase
    .from('autoflow_templates')
    .select('id, name, description, type, total_steps, core_questions, org_id, is_org_template, source_template_id')
    .eq('id', templateId)
    .eq('coach_id', coachId)
    .maybeSingle()

  let template = ownTemplate as Record<string, unknown> | null
  let isOrgTemplate = false
  let orgName: string | null = null
  if (!template) {
    const membership = await getOrgForUser(coachId)
    if (membership && membership.role !== 'owner') {
      const admin = createAdminClient()
      const { data: orgRow } = await admin
        .from('autoflow_templates')
        .select('id, name, description, type, total_steps, core_questions, org_id, is_org_template, source_template_id')
        .eq('id', templateId)
        .eq('org_id', membership.org_id)
        .eq('is_org_template', true)
        .maybeSingle()
      if (orgRow) {
        template = orgRow
        isOrgTemplate = true
        orgName = membership.org_name
      }
    }
  }
  if (!template) return Response.json({ error: 'Not found' }, { status: 404 })

  const stepsClient = isOrgTemplate ? createAdminClient() : supabase
  const { data: steps } = await stepsClient
    .from('autoflow_template_steps')
    .select('step_number, title, description, questions, day_offset, trigger_type, trigger_step_number, resource_ids, form_id, form_save_to_file, tasks, automated_message, protocol_section, habit, program_link, target_calc, include_core_questions')
    .eq('template_id', templateId)
    .order('step_number')

  // Whether anyone is actually on this flow. The editor uses it to decide
  // if it can safely compact step numbers after a delete: step_number is
  // the key a client's answers, habit instances and calendar events hang
  // off, so renumbering a flow someone is part-way through would silently
  // reattach their history to different steps.
  const { count: activeClients } = await createAdminClient()
    .from('client_autoflows')
    .select('id', { count: 'exact', head: true })
    .eq('template_id', templateId)

  const orgContext = await getOrgTemplateContext(coachId, 'autoflow_templates', {
    id: template.id as string,
    org_id: (template.org_id as string | null) ?? null,
    is_org_template: (template.is_org_template as boolean | null) ?? false,
    source_template_id: (template.source_template_id as string | null) ?? null,
  })

  return Response.json({
    ...template,
    steps: steps ?? [],
    is_org_template: isOrgTemplate,
    read_only: isOrgTemplate,
    org_name: orgName,
    org_context: orgContext,
    active_clients: activeClients ?? 0,
  })
}

export async function PUT(req: NextRequest, { params }: Ctx) {
  const { templateId } = await params
  const coachId = await requireCoach()
  if (!coachId) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { name, description, core_questions, steps, push_to_clients } = await req.json()
  const supabase = await createClient()

  const { data: tpl } = await supabase
    .from('autoflow_templates')
    .select('id')
    .eq('id', templateId)
    .eq('coach_id', coachId)
    .single()
  if (!tpl) return Response.json({ error: 'Not found' }, { status: 404 })

  const totalSteps = Array.isArray(steps) ? steps.length : undefined

  await supabase
    .from('autoflow_templates')
    .update({
      name,
      description: description ?? null,
      core_questions: core_questions ?? [],
      ...(totalSteps !== undefined ? { total_steps: totalSteps } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq('id', templateId)

  if (Array.isArray(steps)) {
    const stepRows = steps.map((s: { step_number: number; title: string; description?: string; questions: unknown[]; day_offset: number; trigger_type?: string; trigger_step_number?: number | null; resource_ids?: unknown[]; form_id?: string | null; form_save_to_file?: boolean; tasks?: unknown[]; automated_message?: string; protocol_section?: unknown; habit?: unknown; program_link?: unknown; target_calc?: unknown; include_core_questions?: boolean }) => ({
      template_id: templateId,
      step_number: s.step_number,
      title: s.title ?? '',
      description: s.description ?? null,
      questions: s.questions ?? [],
      day_offset: s.day_offset ?? 0,
      trigger_type: s.trigger_type ?? 'day_offset',
      trigger_step_number: s.trigger_step_number ?? null,
      resource_ids: s.resource_ids ?? [],
      form_id: s.form_id ?? null,
      form_save_to_file: s.form_save_to_file ?? false,
      tasks: s.tasks ?? [],
      automated_message: s.automated_message ?? null,
      protocol_section: s.protocol_section ?? null,
      habit: s.habit ?? null,
      program_link: s.program_link ?? null,
      target_calc: s.target_calc ?? null,
      include_core_questions: s.include_core_questions ?? true,
    }))
    await supabase
      .from('autoflow_template_steps')
      .upsert(stepRows, { onConflict: 'template_id,step_number' })

    // Delete any steps that were removed from the template, plus the
    // per-client overrides / responses / calendar events that referenced
    // those step_numbers — otherwise they'd hang around as orphans on
    // every active client_autoflow tied to this template.
    const keptStepNumbers = steps.map((s: { step_number: number }) => s.step_number)
    const { data: existingSteps } = await supabase
      .from('autoflow_template_steps')
      .select('step_number')
      .eq('template_id', templateId)
    const removedStepNumbers = ((existingSteps ?? []) as Array<{ step_number: number }>)
      .map((s) => s.step_number)
      .filter((n) => !keptStepNumbers.includes(n))

    await supabase
      .from('autoflow_template_steps')
      .delete()
      .eq('template_id', templateId)
      .not('step_number', 'in', `(${keptStepNumbers.join(',')})`)

    if (removedStepNumbers.length > 0) {
      const { createAdminClient } = await import('@/lib/supabase/admin')
      const admin = createAdminClient()
      const { data: siblingFlows } = await admin
        .from('client_autoflows')
        .select('id')
        .eq('template_id', templateId)
      const flowIds = (siblingFlows ?? []).map((f) => f.id as string)
      if (flowIds.length > 0) {
        // Deactivate (not delete — keeps habit_logs history) any real
        // habit that was auto-created for one of these now-removed
        // steps, before dropping the mapping rows that track them.
        const { data: removedInstances } = await admin
          .from('autoflow_step_habit_instances')
          .select('habit_id')
          .in('client_autoflow_id', flowIds)
          .in('step_number', removedStepNumbers)
        const removedHabitIds = (removedInstances ?? []).map((i) => i.habit_id as string)
        await Promise.all([
          admin
            .from('client_autoflow_step_overrides')
            .delete()
            .in('client_autoflow_id', flowIds)
            .in('step_number', removedStepNumbers),
          admin
            .from('autoflow_responses')
            .delete()
            .in('client_autoflow_id', flowIds)
            .in('step_number', removedStepNumbers),
          admin
            .from('autoflow_step_habit_instances')
            .delete()
            .in('client_autoflow_id', flowIds)
            .in('step_number', removedStepNumbers),
          removedHabitIds.length > 0
            ? admin.from('habits').update({ active: false }).in('id', removedHabitIds)
            : Promise.resolve(),
        ])
        // Drop the calendar events pointing at any of the removed steps
        // for any client on this template.
        for (const flowId of flowIds) {
          for (const sn of removedStepNumbers) {
            await admin
              .from('calendar_events')
              .delete()
              .eq('type', 'autoflow')
              .filter('content->>flow_id', 'eq', flowId)
              .filter('content->>step_number', 'eq', String(sn))
          }
        }
      }
    }

    // If this autoflow is itself an org template, propagate the org_template
    // marker to any newly added forms / resources referenced by its steps so
    // invited coaches and their clients can use the autoflow end to end.
    // Walk both the step-level form/resource refs AND any task-linked refs.
    const { createAdminClient } = await import('@/lib/supabase/admin')
    const { collectAutoflowDependencies } = await import('@/app/api/org/templates/route')
    const admin = createAdminClient()
    const { data: tplMeta } = await admin
      .from('autoflow_templates')
      .select('is_org_template, org_id')
      .eq('id', templateId)
      .single()
    if (tplMeta?.is_org_template && tplMeta.org_id) {
      const { formIds, resourceIds } = collectAutoflowDependencies(
        stepRows.map((r) => ({
          form_id: r.form_id ?? null,
          resource_ids: (r.resource_ids as string[] | null) ?? null,
          tasks: r.tasks,
        })),
      )
      if (formIds.size > 0) {
        await admin
          .from('forms')
          .update({ is_org_template: true, org_id: tplMeta.org_id, created_by: coachId })
          .in('id', [...formIds])
          .eq('is_org_template', false)
      }
      if (resourceIds.size > 0) {
        await admin
          .from('coach_resources')
          .update({ is_org_template: true, org_id: tplMeta.org_id, created_by: coachId })
          .in('id', [...resourceIds])
          .eq('is_org_template', false)
      }
    }
  }

  // Push name + regenerate calendar events for active client flows
  if (push_to_clients) {
    // Update flow names
    await supabase
      .from('client_autoflows')
      .update({ name })
      .eq('template_id', templateId)
      .eq('coach_id', coachId)
      .eq('status', 'active')

    // Regenerate calendar events for each active flow based on updated step titles/offsets
    if (Array.isArray(steps)) {
      const { data: activeFlows } = await supabase
        .from('client_autoflows')
        .select('id, client_id, start_date')
        .eq('template_id', templateId)
        .eq('coach_id', coachId)
        .eq('status', 'active')

      if (activeFlows && activeFlows.length > 0) {
        for (const flow of activeFlows) {
          // Fetch per-step due_date + title overrides for this client flow
          // so the rebuilt calendar events keep any client-specific title
          // customisation the coach previously applied.
          const { data: overrides } = await supabase
            .from('client_autoflow_step_overrides')
            .select('step_number, due_date, title')
            .eq('client_autoflow_id', flow.id)

          const overrideDates: Record<number, string> = Object.fromEntries(
            (overrides ?? []).filter(o => o.due_date).map(o => [o.step_number, o.due_date])
          )
          const overrideTitles: Record<number, string> = Object.fromEntries(
            (overrides ?? []).filter(o => o.title).map(o => [o.step_number, o.title])
          )

          // Delete old autoflow calendar events for this flow
          await supabase
            .from('calendar_events')
            .delete()
            .eq('coach_id', coachId)
            .eq('client_id', flow.client_id)
            .eq('type', 'autoflow')
            .filter('content->>flow_id', 'eq', flow.id)

          // Recreate with updated titles and offsets (skip on_step_complete triggered steps)
          const [y, m, d] = (flow.start_date as string).split('-').map(Number)
          const events = (steps as Array<{ step_number: number; title?: string; day_offset: number; trigger_type?: string }>)
            .filter((s) => s.trigger_type !== 'on_step_complete')
            .map((s) => {
              const effectiveStepTitle = overrideTitles[s.step_number] ?? s.title ?? ''
              return {
                coach_id: coachId,
                client_id: flow.client_id,
                event_date: overrideDates[s.step_number]
                  ?? new Date(Date.UTC(y, m - 1, d + s.day_offset)).toISOString().split('T')[0],
                type: 'autoflow',
                title: `${name} — Step ${s.step_number}${effectiveStepTitle ? `: ${effectiveStepTitle}` : ''}`,
                content: { flow_id: flow.id, step_number: s.step_number, link: `/autoflows/${flow.id}/${s.step_number}` },
              }
            })
          if (events.length > 0) await supabase.from('calendar_events').insert(events)
        }
      }
    }
  }

  return Response.json({ ok: true })
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { templateId } = await params
  const coachId = await requireCoach()
  if (!coachId) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const supabase = await createClient()
  await supabase
    .from('autoflow_templates')
    .delete()
    .eq('id', templateId)
    .eq('coach_id', coachId)

  return Response.json({ ok: true })
}
