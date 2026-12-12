import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireCoach } from '@/lib/coach'
import { getOrgForUser } from '@/lib/org'

export async function GET() {
  const coachId = await requireCoach()
  if (!coachId) return Response.json({ count: 0 })

  const supabase = await createClient()

  // A coach who works across more than one org sees one org at a time.
  // This count matched on coach_id alone, so the unread badge added up
  // submissions from ALL her orgs — a Court Nutrition client's intake
  // form showed as unread while she was looking at Arete. Scope it to
  // the clients of the org she's actually in, the same way
  // /api/coach/activity and /api/coach/clients already do.
  const membership = await getOrgForUser(coachId)
  let orgClientIds: string[] | null = null
  if (membership) {
    const { data: clientRows } = await createAdminClient()
      .from('coach_clients')
      .select('client_id')
      .eq('coach_id', coachId)
      .eq('org_id', membership.org_id)
    orgClientIds = (clientRows ?? []).map((r) => r.client_id as string)
    if (orgClientIds.length === 0) return Response.json({ count: 0 })
  }

  // Exclude forms that are linked to checkin_schedules — those count as check-ins, not forms
  const { data: scheduleRows } = await supabase
    .from('checkin_schedules')
    .select('form_id')
    .eq('coach_id', coachId)
    .not('form_id', 'is', null)

  const checkinFormIds = (scheduleRows ?? []).map((r) => r.form_id).filter(Boolean) as string[]

  let query = supabase
    .from('form_submissions')
    .select('id', { count: 'exact', head: true })
    .eq('coach_id', coachId)
    .eq('viewed_by_coach', false)

  if (orgClientIds) query = query.in('client_id', orgClientIds)

  if (checkinFormIds.length > 0) {
    query = query.not('form_id', 'in', `(${checkinFormIds.join(',')})`)
  }

  const { count } = await query
  return Response.json({ count: count ?? 0 })
}
