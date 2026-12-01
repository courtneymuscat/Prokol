import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getSubscription } from '@/lib/subscription'
import { FEATURES } from '@/lib/features'
import Link from 'next/link'

export default async function MorePage() {
  const supabase = await createClient()
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) redirect('/login')

  const admin = createAdminClient()

  const [coachRelRes, planRes, profileRes] = await Promise.all([
    supabase
      .from('coach_clients')
      .select('coach_id')
      .eq('client_id', session.user.id)
      .eq('status', 'active')
      .maybeSingle(),
    admin
      .from('client_plans')
      .select('is_visible_to_client')
      .eq('client_id', session.user.id)
      .eq('is_visible_to_client', true)
      .maybeSingle(),
    admin
      .from('profiles')
      .select('org_id')
      .eq('id', session.user.id)
      .maybeSingle(),
  ])

  const isCoached = !!coachRelRes.data
  const hasVisiblePlan = !!planRes.data
  const sub = await getSubscription()
  const canAccessMealLibrary = isCoached || sub.canAccess(FEATURES.PLATFORM_RECIPE_LIBRARY)

  // Check if coached client has any resources
  let hasResources = false
  if (isCoached) {
    const { count } = await admin
      .from('client_resource_access')
      .select('*', { count: 'exact', head: true })
      .eq('client_id', session.user.id)
    hasResources = (count ?? 0) > 0
  }

  // Check if the client's gym org has any live announcements
  let hasAnnouncements = false
  if (profileRes.data?.org_id) {
    const { count } = await admin
      .from('org_announcements')
      .select('*', { count: 'exact', head: true })
      .eq('org_id', profileRes.data.org_id)
      .is('archived_at', null)
    hasAnnouncements = (count ?? 0) > 0
  }

  type GridItem = {
    href: string
    label: string
    icon: React.ReactNode
    show: boolean
  }

  const items: GridItem[] = [
    {
      href: '/log-food',
      label: 'Log Food',
      show: true,
      icon: (
        <svg className="w-7 h-7 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M11 3a6 6 0 00-6 6v12M11 3a6 6 0 016 6v12M11 3v18M17 3v8h4a4 4 0 00-4-8z" />
        </svg>
      ),
    },
    {
      href: '/resources',
      label: 'Resources',
      show: isCoached && hasResources,
      icon: (
        <svg className="w-7 h-7 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
        </svg>
      ),
    },
    {
      href: '/progress',
      label: 'Progress Photos',
      show: true,
      icon: (
        <svg className="w-7 h-7 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      ),
    },
    {
      href: '/metrics',
      label: 'Metrics',
      show: true,
      icon: (
        <svg className="w-7 h-7 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M3 3v18h18M7 14l3-3 4 4 5-6" />
        </svg>
      ),
    },
    {
      href: '/more/weekly-changes',
      label: 'Weekly Changes',
      show: hasVisiblePlan,
      icon: (
        <svg className="w-7 h-7 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      ),
    },
    {
      href: '/more/announcements',
      label: 'Announcements',
      show: hasAnnouncements,
      icon: (
        <svg className="w-7 h-7 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13.5c1.5-1.5 1.5-5.5 0-7M6 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h2.5l6.5-4.5v15L6.5 15H6z" />
        </svg>
      ),
    },
    {
      href: '/cheat-sheet',
      label: 'Cheat Sheet',
      show: isCoached,
      icon: (
        <svg className="w-7 h-7 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
        </svg>
      ),
    },
    {
      href: '/recipes',
      label: 'Meal Library',
      show: canAccessMealLibrary,
      icon: (
        <svg className="w-7 h-7 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M8 7h12m-12 5h12m-12 5h12M4 7h.01M4 12h.01M4 17h.01" />
        </svg>
      ),
    },
    {
      href: '/settings',
      label: 'Settings',
      show: true,
      icon: (
        <svg className="w-7 h-7 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      ),
    },
    {
      href: '/dashboard',
      label: 'My Dashboard',
      show: true,
      icon: (
        <svg className="w-7 h-7 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
        </svg>
      ),
    },
  ]

  const visibleItems = items.filter(i => i.show)

  return (
    // Fixed to the visible viewport, not min-h-screen. The bottom nav shows
    // on /more and appends a 64px spacer, so a full-height page was always
    // 64px taller than the screen — you had to scroll to reach the last row,
    // which the nav was sitting on top of anyway. 100dvh keeps it honest on
    // iOS, where 100vh counts the area behind the address bar.
    <div
      className="fixed inset-0 z-50 bg-black/60 flex flex-col justify-end overflow-hidden"
      style={{ height: '100dvh' }}
    >
      {/* Tap above sheet to dismiss. Shrinks to nothing rather than forcing
          the sheet off-screen when every item is showing on a short phone. */}
      <Link href="/dashboard" className="flex-1 min-h-0" aria-label="Close" />

      {/* Sheet */}
      {/* max-h-full so an unusually short screen scrolls the sheet itself
          rather than clipping the last row off. */}
      <div className="bg-white rounded-t-[28px] shadow-2xl max-h-full overflow-y-auto">
        {/* Handle + header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-4">
          <h2 className="text-lg font-bold text-gray-900">More</h2>
          <Link
            href="/dashboard"
            className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors"
            aria-label="Close"
          >
            <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </Link>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-3 border-t border-gray-100">
          {visibleItems.map((item, i) => {
            const isLastRow = i >= visibleItems.length - (visibleItems.length % 3 || 3)
            const isRightEdge = (i + 1) % 3 === 0
            return (
              <Link
                key={item.href + item.label}
                href={item.href}
                className={[
                  'flex flex-col items-center justify-center gap-1.5 py-5 px-3 hover:bg-gray-50 active:bg-gray-100 transition-colors',
                  !isRightEdge ? 'border-r border-gray-100' : '',
                  !isLastRow ? 'border-b border-gray-100' : '',
                ].join(' ')}
              >
                {item.icon}
                <span className="text-xs font-medium text-gray-600 text-center leading-tight">{item.label}</span>
              </Link>
            )
          })}
          {/* Fill empty grid cells in last row */}
          {visibleItems.length % 3 !== 0 &&
            Array.from({ length: 3 - (visibleItems.length % 3) }).map((_, i, arr) => (
              <div
                key={`empty-${i}`}
                className={`bg-gray-50 ${i < arr.length - 1 ? 'border-r border-gray-100' : ''}`}
              />
            ))}
        </div>

        {/* Bottom safe area */}
        <div style={{ paddingBottom: 'env(safe-area-inset-bottom, 16px)' }} />
      </div>
    </div>
  )
}
