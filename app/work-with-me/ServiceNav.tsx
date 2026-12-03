import Link from 'next/link'
import { SERVICES, INK, INK_SOFT, BERRY, HEAD, type ServiceKey } from './services'

/**
 * The pills that used to switch tabs. They're links now, so each service
 * can be shared, bookmarked and indexed on its own.
 *
 * Shown at the top of every service page as navigation, and again at the
 * foot under `heading` so someone who reads to the end has somewhere to go.
 */
export default function ServiceNav({
  active,
  heading,
}: {
  active?: ServiceKey
  heading?: string
}) {
  return (
    <div>
      {heading && (
        <p className="text-sm text-center mb-5" style={{ color: INK_SOFT }}>
          {heading}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-center gap-3">
        {SERVICES.map((s) => {
          const isActive = active === s.key
          return (
            <Link
              key={s.key}
              href={`/work-with-me/${s.slug}`}
              aria-current={isActive ? 'page' : undefined}
              className="px-5 py-3 rounded-full text-sm font-semibold transition-colors"
              style={isActive
                ? { background: BERRY, color: '#fff' }
                : { background: '#fff', color: INK, border: '1px solid rgba(33,26,23,0.12)' }}
            >
              {s.label}
            </Link>
          )
        })}
      </div>
    </div>
  )
}

/** The chooser on /work-with-me: every service, with a line on each. */
export function ServiceCards() {
  return (
    <div className="grid md:grid-cols-2 gap-5">
      {SERVICES.map((s) => (
        <Link
          key={s.key}
          href={`/work-with-me/${s.slug}`}
          className="rounded-2xl p-6 transition-colors hover:border-[rgba(29,158,117,0.4)]"
          style={{ background: '#fff', border: '1px solid rgba(33,26,23,0.08)' }}
        >
          <div className="flex items-center justify-between gap-3">
            <p className="font-bold text-lg" style={{ fontFamily: HEAD, color: INK }}>{s.label}</p>
            <span className="text-sm font-bold flex-shrink-0" style={{ color: BERRY }}>→</span>
          </div>
          <p className="text-sm leading-relaxed mt-2" style={{ color: INK_SOFT }}>{s.blurb}</p>
        </Link>
      ))}
    </div>
  )
}
