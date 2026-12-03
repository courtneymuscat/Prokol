import type { Metadata } from 'next'
import { DM_Sans } from 'next/font/google'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { PersonalNav, PersonalFooter } from '@/app/components/PersonalSiteShell'
import { InquiryButton } from '@/app/components/InquiryForm'
import ServiceNav from '../ServiceNav'
import {
  SERVICES, serviceBySlug,
  CoachingPanel, MethodPanel, GymsPanel, SimplePanel,
  INK, BERRY, BERRY_DEEP, HEAD,
} from '../services'

const dmSans = DM_Sans({
  variable: '--font-dm-sans',
  subsets: ['latin'],
  weight: ['300', '400', '500', '700'],
  display: 'swap',
})

// Five known services, so these render as static pages rather than being
// worked out per request.
export function generateStaticParams() {
  return SERVICES.map((s) => ({ service: s.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ service: string }> }): Promise<Metadata> {
  const { service } = await params
  const match = serviceBySlug(service)
  if (!match) return {}
  return {
    title: `${match.label} — Courtney Muscat`,
    description: match.blurb,
    alternates: { canonical: `/work-with-me/${match.slug}` },
  }
}

export default async function ServicePage({ params }: { params: Promise<{ service: string }> }) {
  const { service } = await params
  const match = serviceBySlug(service)
  if (!match) notFound()

  const body =
    match.key === 'coaching' ? <CoachingPanel />
    : match.key === 'education' ? <MethodPanel />
    : match.key === 'gyms' ? <GymsPanel />
    : <SimplePanel service={match.key} />

  return (
    <div
      className={`${dmSans.variable} min-h-screen flex flex-col`}
      style={{ background: '#F6F3EF', fontFamily: 'var(--font-dm-sans,DM Sans,sans-serif)', color: INK }}
    >
      <PersonalNav active="work" />

      <section className="px-6 pt-10 pb-20 flex-1">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-8">
            <Link href="/work-with-me" className="text-xs font-bold uppercase tracking-widest" style={{ color: BERRY }}>
              ← Ways to work with me
            </Link>
            <h1 style={{ fontFamily: HEAD, fontWeight: 800, fontSize: 'clamp(1.7rem,4vw,2.4rem)', margin: '14px 0 0' }}>
              {match.label}
            </h1>
          </div>

          <ServiceNav active={match.key} />

          <div className="mt-14">{body}</div>

          {/* Every page carries the others, so nobody reaches the end with
              nowhere to go. */}
          <div className="mt-20 pt-16" style={{ borderTop: '1px solid rgba(33,26,23,0.08)' }}>
            <ServiceNav active={match.key} heading="Looking for something else?" />
          </div>
        </div>
      </section>

      <section className="px-6 py-16" style={{ background: BERRY_DEEP }}>
        <div className="max-w-3xl mx-auto text-center w-full">
          <h2 style={{ fontFamily: HEAD, fontWeight: 800, fontSize: 'clamp(1.5rem,3.5vw,2rem)', color: '#fff', marginBottom: 14 }}>
            Not sure where you fit?
          </h2>
          <p className="leading-relaxed mb-7" style={{ color: 'rgba(255,255,255,0.75)', fontWeight: 300 }}>
            Tell me a bit about what you&apos;re after and I&apos;ll point you to the right one.
          </p>
          <InquiryButton
            defaultService={match.label}
            className="inline-block px-8 py-4 rounded-full text-base font-bold hover:opacity-90 transition-opacity"
            style={{ background: '#fff', color: BERRY_DEEP }}
          >
            Get in touch
          </InquiryButton>
        </div>
      </section>

      <PersonalFooter />
    </div>
  )
}

export const revalidate = 3600
