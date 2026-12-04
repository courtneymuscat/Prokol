import Link from 'next/link'
import Image from 'next/image'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

/**
 * Black or white text, whichever can actually be read on the brand colour.
 *
 * Court's own white-label colour is #fdd785, a pale yellow — white text on
 * it is close to invisible, and this is the button someone pays through.
 */
function readableTextOn(hex: string): string {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return '#ffffff'
  const full = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1]
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255)
  // Relative luminance, per WCAG.
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  const luminance = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
  return luminance > 0.45 ? '#111827' : '#ffffff'
}

type Branding = {
  displayName: string
  logoUrl: string | null
  colour: string
}

export default async function OrgJoinPage({
  params,
}: {
  params: Promise<{ code: string }>
}) {
  const { code } = await params
  const admin = createAdminClient()

  // Admin client bypasses RLS — unauthenticated visitors can't read
  // org_signup_links directly (same reasoning as coach_invites in
  // /invite/[token]/page.tsx).
  const { data: link } = await admin
    .from('org_signup_links')
    .select('id, org_id, coach_id, name, description, price_cents, currency, is_active')
    .eq('code', code)
    .maybeSingle()

  if (!link || !link.is_active) {
    return <InvalidLink message="This signup link isn't active. Ask for a current link." />
  }
  if (!link.org_id && !link.coach_id) {
    return <InvalidLink message="This signup link isn't active. Ask for a current link." />
  }

  // Who the page looks like. An org gives it the gym's (or Court's own
  // white-label) branding; a bare coach link falls back to their name.
  let branding: Branding
  if (link.org_id) {
    const { data: org } = await admin
      .from('organisations')
      .select('name, app_name, logo_url, brand_colour')
      .eq('id', link.org_id)
      .maybeSingle()
    if (!org) {
      return <InvalidLink message="This signup link isn't active. Ask your gym for a current link." />
    }
    branding = {
      displayName: org.app_name ?? org.name,
      logoUrl: (org.logo_url as string | null) ?? null,
      colour: (org.brand_colour as string | null) ?? '#1D9E75',
    }
  } else {
    const { data: coach } = await admin
      .from('profiles')
      .select('full_name, brand_name')
      .eq('id', link.coach_id)
      .maybeSingle()
    branding = {
      displayName: coach?.brand_name ?? coach?.full_name ?? 'your coach',
      logoUrl: null,
      colour: '#1D9E75',
    }
  }

  // What the page says. A priced link is someone buying a specific thing,
  // so it has to name it and show what it costs; a free link is just an
  // invitation to join.
  //
  // This used to split on whether the link had an organisation, which meant
  // a paid course belonging to one showed "Create your account" with no
  // mention of the price — a buyer would reach Stripe never having been
  // told the amount.
  const isPaid = !!link.price_cents
  const onBrand = readableTextOn(branding.colour)

  // Someone already signed in had nowhere to go from here: "Sign up"
  // rejects their email as taken, and "Log in" asks for a password they're
  // already past. A client who was sent a paid link reached this page,
  // found no way through, and the sale was lost. Send them straight to
  // checkout instead.
  const { data: { user } } = await (await createClient()).auth.getUser()

  const { data: linkAutoflows } = await admin
    .from('org_signup_link_autoflows')
    .select('autoflow_id, autoflow_templates(name, description)')
    .eq('link_id', link.id)

  type AutoflowRow = { autoflow_id: string; autoflow_templates: { name: string; description: string | null } | null }
  const autoflows = ((linkAutoflows ?? []) as unknown as AutoflowRow[])
    .map((row) => row.autoflow_templates)
    .filter((a): a is { name: string; description: string | null } => !!a)

  // Bundles get their own name/description once a link can carry more than
  // one autoflow; old single-autoflow links fall back to that autoflow's
  // own name/description (set before this column existed).
  const title = isPaid
    ? link.name || autoflows[0]?.name || 'Join the program'
    : `Join ${branding.displayName}`
  const subtitle = isPaid
    ? link.description || (autoflows.length === 1 ? autoflows[0]?.description : null)
    : 'Create your account to get started — your programs and targets will be set up automatically.'
  const priceLabel = link.price_cents
    ? `$${(link.price_cents / 100).toFixed(2)} ${link.currency.toUpperCase()}`
    : null

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border p-8 text-center space-y-6">
        {branding.logoUrl ? (
          <Image
            src={branding.logoUrl}
            alt={branding.displayName}
            width={64}
            height={64}
            className="h-16 w-16 mx-auto object-contain rounded-xl"
          />
        ) : (
          <div
            className="h-16 w-16 mx-auto rounded-xl flex items-center justify-center text-xl font-bold"
            style={{ backgroundColor: branding.colour, color: onBrand }}
          >
            {branding.displayName.charAt(0).toUpperCase()}
          </div>
        )}

        <div>
          <h1 className="text-xl font-bold text-gray-900">{title}</h1>
          {subtitle && <p className="text-sm text-gray-500 mt-1">{subtitle}</p>}
          {isPaid && autoflows.length > 1 && (
            <p className="text-sm text-gray-500 mt-1">Includes: {autoflows.map((a) => a.name).join(', ')}</p>
          )}
          {/* Just the price. This used to read "$249.00 AUD — with Court",
              which on a self-guided course wrongly implies she's coaching
              you through it. Her name is already on the badge above. */}
          {priceLabel && <p className="text-sm font-semibold text-gray-900 mt-2">{priceLabel}</p>}
        </div>

        {user && isPaid ? (
          <>
            <Link
              href={`/program-checkout/${code}`}
              className="block w-full py-3 rounded-xl text-sm font-semibold hover:opacity-90 transition-colors"
              style={{ backgroundColor: branding.colour, color: onBrand }}
            >
              Continue to payment — {priceLabel}
            </Link>
            <p className="text-sm text-gray-500">
              Signed in as {user.email}.{' '}
              <Link href={`/login?org_join=${code}`} className="text-gray-900 font-medium hover:underline">
                Use a different account
              </Link>
            </p>
          </>
        ) : (
          <>
            <Link
              href={`/signup?org_join=${code}`}
              className="block w-full py-3 rounded-xl text-sm font-semibold hover:opacity-90 transition-colors"
              style={{ backgroundColor: branding.colour, color: onBrand }}
            >
              {priceLabel ? `Sign up — ${priceLabel}` : 'Create your account'}
            </Link>

            <p className="text-sm text-gray-500">
              Already have an account?{' '}
              <Link href={`/login?org_join=${code}`} className="text-gray-900 font-medium hover:underline">
                Log in
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  )
}

function InvalidLink({ message }: { message: string }) {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border p-8 text-center space-y-4">
        <p className="text-gray-700 font-medium">{message}</p>
        <Link href="/" className="text-sm text-blue-600 hover:underline">Go to prokol.io</Link>
      </div>
    </div>
  )
}
