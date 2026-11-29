import { createAdminClient } from '@/lib/supabase/admin'
import { requireCoach } from '@/lib/coach'
import type { NextRequest } from 'next/server'

type Ctx = { params: Promise<{ formId: string }> }

// Columns copied verbatim onto the duplicate. Everything else is either
// regenerated (id, created_at) or deliberately reset below.
const COPIED = 'title, description, type, is_active'

/**
 * Duplicate one of the coach's own forms, questions and all.
 *
 * Deliberately separate from /api/coach/templates/clone, which only copies
 * forms published to an organisation and requires org membership — a coach
 * with no org could never duplicate their own work through it.
 *
 * The copy is always a plain private form: org markers, client-copy markers
 * and archive state are dropped, so duplicating an archived form or a
 * client-specific copy gives back something editable and reusable.
 *
 * Uses the admin client with an explicit ownership check, matching the rest
 * of the forms API (RLS on forms/form_questions is written for clients
 * reading their coach's data, not for coaches writing their own).
 */
export async function POST(_req: NextRequest, { params }: Ctx) {
  const { formId } = await params
  const coachId = await requireCoach()
  if (!coachId) return Response.json({ error: 'Unauthorised' }, { status: 401 })

  const admin = createAdminClient()

  const { data: source } = await admin
    .from('forms')
    .select(COPIED)
    .eq('id', formId)
    .eq('coach_id', coachId)
    .maybeSingle()

  if (!source) return Response.json({ error: 'Not found' }, { status: 404 })

  const { data: created, error } = await admin
    .from('forms')
    .insert({
      coach_id: coachId,
      created_by: coachId,
      title: `${source.title ?? 'Form'} (copy)`,
      description: source.description ?? null,
      type: source.type,
      is_active: source.is_active ?? true,
      org_id: null,
      is_org_template: false,
      is_client_copy: false,
      client_id: null,
      source_template_id: null,
      archived_at: null,
    })
    .select('id')
    .single()

  if (error || !created) {
    return Response.json({ error: error?.message ?? 'Failed to duplicate' }, { status: 500 })
  }

  const { data: questions } = await admin
    .from('form_questions')
    .select('label, type, options, required, order_index, description')
    .eq('form_id', formId)
    .order('order_index')

  if (questions?.length) {
    const { error: qError } = await admin
      .from('form_questions')
      .insert(questions.map((q) => ({ ...q, form_id: created.id })))

    // A copy with no questions is worse than no copy at all — the coach
    // would have to notice the difference themselves.
    if (qError) {
      await admin.from('forms').delete().eq('id', created.id)
      return Response.json({ error: `Failed to copy questions: ${qError.message}` }, { status: 500 })
    }
  }

  return Response.json({ id: created.id, questions: questions?.length ?? 0 })
}
