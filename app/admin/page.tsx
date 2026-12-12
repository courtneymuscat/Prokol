import { requirePlatformAdmin, getPlatformStats, getAllCoaches, getAllOrgs } from '@/lib/admin'

export const dynamic = 'force-dynamic'

export default async function AdminOverviewPage() {
  await requirePlatformAdmin()

  const [stats, { coaches }, { orgs }] = await Promise.all([
    getPlatformStats(),
    getAllCoaches(1, 10),
    getAllOrgs(1, 5),
  ])

  const tierLabel = (tier: string) => {
    if (tier === 'coach_solo') return 'Solo'
    if (tier === 'coach_pro') return 'Pro'
    if (tier === 'coach_business') return 'Business'
    return tier
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-zinc-100">Platform Overview</h1>
        <p className="text-sm text-zinc-500 mt-1">Prokol platform metrics</p>
      </div>

      <DatabaseCapacityNotice clients={stats.total_coached_clients} />

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Total Coaches"
          value={stats.total_coaches}
          sub={
            <span className="text-xs text-zinc-500 mt-1 block">
              Solo: {stats.coaches_by_tier['coach_solo'] ?? 0} &middot;{' '}
              Pro: {stats.coaches_by_tier['coach_pro'] ?? 0} &middot;{' '}
              Business: {stats.coaches_by_tier['coach_business'] ?? 0}
            </span>
          }
        />
        <MetricCard
          label="Individual Users"
          value={stats.total_individuals}
        />
        <MetricCard
          label="Organisations"
          value={stats.total_orgs}
          sub={
            <span className="text-xs text-zinc-500 mt-1 block">
              Gyms: {stats.orgs_by_tenant_type['gym'] ?? 0} &middot;{' '}
              Coaching businesses: {stats.orgs_by_tenant_type['coaching_business'] ?? 0}
            </span>
          }
        />
        <MetricCard
          label="New This Week"
          value={stats.new_signups_7d}
          sub={<span className="text-xs text-zinc-500 mt-1 block">{stats.new_signups_30d} in last 30 days</span>}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Recent coaches */}
        <div>
          <h2 className="text-sm font-semibold text-zinc-400 uppercase tracking-wide mb-3">
            Recent Coach Signups
          </h2>
          <div className="bg-zinc-900 rounded-xl border border-zinc-800 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-800">
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-zinc-500">Name</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-zinc-500">Tier</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-zinc-500">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {coaches.map(coach => (
                  <tr key={coach.id} className="hover:bg-zinc-800/40 transition-colors">
                    <td className="px-4 py-2.5 text-zinc-200 font-medium">
                      {coach.full_name ?? <span className="text-zinc-500 italic">No name</span>}
                    </td>
                    <td className="px-4 py-2.5">
                      <TierBadge tier={coach.subscription_tier ?? ''} />
                    </td>
                    <td className="px-4 py-2.5 text-zinc-400 text-xs">
                      {coach.created_at ? new Date(coach.created_at).toLocaleDateString() : '—'}
                    </td>
                  </tr>
                ))}
                {coaches.length === 0 && (
                  <tr><td colSpan={3} className="px-4 py-4 text-zinc-500 text-center text-xs">No coaches yet</td></tr>
                )}
              </tbody>
            </table>
            <div className="px-4 py-2.5 border-t border-zinc-800">
              <a href="/admin/coaches" className="text-xs text-zinc-400 hover:text-zinc-200 transition-colors">
                View all coaches →
              </a>
            </div>
          </div>
        </div>

        {/* Recent orgs */}
        <div>
          <h2 className="text-sm font-semibold text-zinc-400 uppercase tracking-wide mb-3">
            Recent Organisations
          </h2>
          <div className="bg-zinc-900 rounded-xl border border-zinc-800 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-800">
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-zinc-500">Org</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-zinc-500">Owner</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-zinc-500">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {orgs.map(org => (
                  <tr key={org.id} className="hover:bg-zinc-800/40 transition-colors">
                    <td className="px-4 py-2.5 text-zinc-200 font-medium">{org.name}</td>
                    <td className="px-4 py-2.5 text-zinc-400 text-xs">
                      {org.owner_name ?? org.owner_email ?? '—'}
                    </td>
                    <td className="px-4 py-2.5 text-zinc-400 text-xs">
                      {org.created_at ? new Date(org.created_at).toLocaleDateString() : '—'}
                    </td>
                  </tr>
                ))}
                {orgs.length === 0 && (
                  <tr><td colSpan={3} className="px-4 py-4 text-zinc-500 text-center text-xs">No organisations yet</td></tr>
                )}
              </tbody>
            </table>
            <div className="px-4 py-2.5 border-t border-zinc-800">
              <a href="/admin/orgs" className="text-xs text-zinc-400 hover:text-zinc-200 transition-colors">
                View all organisations →
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * The "you asked to be reminded" notice.
 *
 * Measured on 2026-12-12: the database was 56 MB with 25 clients — 31 MB
 * of fixed reference data (food database, exercises) plus ~158 kB per
 * client, and Postgres caches 224 MB. So nothing reads from disk and the
 * app costs almost no disk IO.
 *
 * That holds until the working set outgrows the cache. Raw rows alone
 * wouldn't do it until ~1,200 clients, but history accumulates with time
 * as well as headcount — a client logging food daily adds far more over a
 * year than their first week suggests — so the real crossover lands
 * earlier and depends on how active people are.
 *
 * Upgrading the compute add-on is the single fix: it raises both the
 * cache and work_mem, the latter being what stops queries spilling to
 * temp files (1.5 TB of those is what triggered Supabase's disk-IO
 * warning). Thresholds are deliberately early — a prompt at 300 leaves
 * room to act before anything is actually slow.
 */
function DatabaseCapacityNotice({ clients }: { clients: number }) {
  if (clients < 300) return null
  const urgent = clients >= 600
  return (
    <div
      className={`rounded-xl border px-5 py-4 ${
        urgent ? 'border-amber-500/40 bg-amber-500/10' : 'border-zinc-700 bg-zinc-900'
      }`}
    >
      <p className={`text-sm font-semibold ${urgent ? 'text-amber-300' : 'text-zinc-200'}`}>
        {urgent ? 'Upgrade the database compute add-on' : 'Worth planning the database upgrade'}
      </p>
      <p className="text-sm text-zinc-400 mt-1 leading-relaxed">
        {clients.toLocaleString()} coached clients. Past roughly this point the working set stops fitting in the
        database&apos;s memory cache, and queries start reading from disk for the first time. One step up on the
        Supabase compute add-on fixes it, and also raises <code className="text-zinc-300">work_mem</code>, which is
        what stops queries spilling to temp files.
      </p>
      <p className="text-xs text-zinc-500 mt-2">
        Check Reports &rarr; Database &rarr; Disk IO in Supabase before and after, so you can see it worked.
      </p>
    </div>
  )
}

function MetricCard({
  label,
  value,
  sub,
}: {
  label: string
  value: number
  sub?: React.ReactNode
}) {
  return (
    <div className="bg-zinc-900 rounded-xl border border-zinc-800 px-5 py-4">
      <p className="text-xs font-medium text-zinc-500 uppercase tracking-wide">{label}</p>
      <p className="text-3xl font-bold text-zinc-100 mt-1">{value.toLocaleString()}</p>
      {sub}
    </div>
  )
}

function TierBadge({ tier }: { tier: string }) {
  const colors: Record<string, string> = {
    coach_solo: 'bg-zinc-700 text-zinc-300',
    coach_pro: 'bg-blue-900 text-blue-300',
    coach_business: 'bg-teal-900 text-teal-300',
    platform_admin: 'bg-red-900 text-red-300',
  }
  const label: Record<string, string> = {
    coach_solo: 'Solo',
    coach_pro: 'Pro',
    coach_business: 'Business',
    platform_admin: 'Admin',
  }
  const cls = colors[tier] ?? 'bg-zinc-800 text-zinc-400'
  return (
    <span className={`inline-block text-xs font-medium px-2 py-0.5 rounded-full ${cls}`}>
      {label[tier] ?? tier}
    </span>
  )
}
