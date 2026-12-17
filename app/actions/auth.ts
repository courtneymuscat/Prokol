'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import { acceptInvite, acceptOrgSignupLink } from '@/lib/coach'
import { STARTER_NOTE_TEMPLATES } from '@/lib/noteTemplates'
import { sendEmail, sendConfirmationEmail } from '@/lib/email'
import { syncProfileFromStripe } from '@/lib/billing'
import { enforceCoachGrace } from '@/lib/coachGrace'

type AuthState = { error?: string; success?: boolean } | null

const FREE_PLANS = ['', 'individual_tier_1']

// Canonical mapping: planKey → { user_type, subscription_tier }
const PLAN_TO_PROFILE: Record<string, { user_type: string; subscription_tier: string }> = {
  individual_tier_1:    { user_type: 'individual', subscription_tier: 'individual_free' },
  individual_tier_2:    { user_type: 'individual', subscription_tier: 'individual_optimiser' },
  individual_tier_3:    { user_type: 'individual', subscription_tier: 'individual_elite' },
  individual_free:      { user_type: 'individual', subscription_tier: 'individual_free' },
  individual_optimiser: { user_type: 'individual', subscription_tier: 'individual_optimiser' },
  individual_elite:     { user_type: 'individual', subscription_tier: 'individual_elite' },
  coach_solo:                { user_type: 'coach', subscription_tier: 'coach_solo' },
  coach_pt_solo:             { user_type: 'coach', subscription_tier: 'coach_pt_solo' },
  coach_nutritionist_solo:   { user_type: 'coach', subscription_tier: 'coach_nutritionist_solo' },
  coach_pro:                 { user_type: 'coach', subscription_tier: 'coach_pro' },
  coach_business:            { user_type: 'coach', subscription_tier: 'coach_business' },
}

export async function signup(prevState: AuthState, formData: FormData): Promise<AuthState> {
  const supabase = await createClient()
  const email = formData.get('email') as string
  const password = formData.get('password') as string
  // The form's own `required` attribute is the first line of defence; this
  // backs it up, since terms_accepted_at is recorded unconditionally below.
  if (!formData.get('agreed')) {
    return { error: 'Please accept the Terms of Service and Privacy Policy to continue.' }
  }
  const invite = (formData.get('invite') as string) || null
  const orgInvite = (formData.get('org_invite') as string) || null
  // A gym's reusable signup link (org_signup_links.code) — distinct from
  // `invite` (a per-recipient, single-use coach_invites token) and
  // `orgInvite` (a coach joining an organisation's staff). See
  // acceptOrgSignupLink in lib/coach.ts.
  const orgJoin = (formData.get('org_join') as string) || null
  const planKey = (formData.get('planKey') as string) || ''
  const billing = (formData.get('billing') as string) || 'monthly'
  const typeParam = (formData.get('userType') as string) || 'individual'

  const origin = process.env.NEXT_PUBLIC_APP_URL ?? 'https://www.prokol.io'

  // A priced org_signup_links row (a coach selling a program directly, or a
  // gym charging for a bundled add-on) needs the exact same "defer to
  // checkout, grant access only after Stripe confirms payment" treatment a
  // paid platform plan already gets below — looked up early so checkoutPath
  // can cover both cases with one redirect mechanism.
  let orgJoinIsPaid = false
  // Whether any autoflow attached to this link already has its own target
  // calculator (see TargetCalculatorWidget) on one of its steps — if so,
  // that step fully covers what /onboarding would ask, so a brand-new
  // signup-link member can skip the separate /onboarding gate entirely and
  // go straight to their dashboard, where that step is already due. Falls
  // back to /onboarding below whenever a link's autoflow(s) don't have one
  // set up, so this is never a dead end even for links created before this
  // existed or that simply didn't enable it.
  let orgJoinHasTargetCalc = false
  if (orgJoin) {
    const orgAdmin = createAdminClient()
    const { data: orgJoinLink } = await orgAdmin
      .from('org_signup_links')
      .select('id, price_cents')
      .eq('code', orgJoin)
      .maybeSingle()
    orgJoinIsPaid = !!orgJoinLink?.price_cents
    if (orgJoinLink && !orgJoinIsPaid) {
      const { data: linkAutoflows } = await orgAdmin
        .from('org_signup_link_autoflows')
        .select('autoflow_id')
        .eq('link_id', orgJoinLink.id)
      const autoflowIds = (linkAutoflows ?? []).map((a) => a.autoflow_id as string)
      if (autoflowIds.length > 0) {
        const { data: stepsWithCalc } = await orgAdmin
          .from('autoflow_template_steps')
          .select('id')
          .in('template_id', autoflowIds)
          .not('target_calc', 'is', null)
          .limit(1)
        orgJoinHasTargetCalc = (stepsWithCalc ?? []).length > 0
      }
    }
  }

  // For paid plans, the confirmation email should take the user straight to checkout
  // so they complete payment before getting any access. Free/invite flows go to onboarding.
  const isPaidPlan = !!(planKey && !FREE_PLANS.includes(planKey))
  const intendedType = PLAN_TO_PROFILE[planKey]?.user_type ?? typeParam
  const checkoutPath = isPaidPlan
    ? `/checkout?plan=${planKey}&billing=${billing}&type=${intendedType}`
    : orgJoinIsPaid
    ? `/program-checkout/${orgJoin}`
    : null

  const emailRedirectTo = orgInvite
    ? `${origin}/auth/callback?next=${encodeURIComponent('/org/invite/' + orgInvite)}`
    : invite
    ? `${origin}/auth/callback?next=/dashboard`
    : checkoutPath
    ? `${origin}/auth/callback?next=${encodeURIComponent(checkoutPath)}`
    // A free orgJoin whose autoflow(s) already have their own target
    // calculator skips /onboarding entirely — that step covers the same
    // ground and is harder to abandon than a one-off gate screen, since
    // it's just the first thing in the program they already signed up
    // for. Anything else (including a priced orgJoin, handled above) falls
    // through to the self-service TDEE onboarding flow, same as a
    // brand-new individual signup with no coach to set macros manually.
    : orgJoin && orgJoinHasTargetCalc
    ? `${origin}/auth/callback?next=/dashboard`
    : `${origin}/auth/callback?next=/onboarding`

  // Use admin.generateLink instead of supabase.auth.signUp so that Supabase does NOT send
  // its own confirmation email — we send a fully branded Prokol email via Resend instead.
  const admin = createAdminClient()
  const { data: linkData, error } = await admin.auth.admin.generateLink({
    type: 'signup',
    email,
    password,
    options: { redirectTo: emailRedirectTo },
  })

  // generateLink returns an error when the user already exists
  const emailAlreadyExists =
    error?.code === 'user_already_exists' ||
    error?.message?.toLowerCase().includes('already registered') ||
    error?.message?.toLowerCase().includes('already exists')

  if (error && !emailAlreadyExists) {
    return { error: error.message }
  }


  if (emailAlreadyExists) {
    // If signing up via an invite, this is likely a ghost user pre-created by the coach.
    // Activate them by setting their password and confirming their email.
    if (invite) {
      const { data: ghostProfile } = await admin
        .from('profiles')
        .select('id')
        .eq('email', email)
        .single()
      if (ghostProfile?.id) {
        const { data: { user: ghostUser } } = await admin.auth.admin.getUserById(ghostProfile.id)
        if (ghostUser) {
          // Set password regardless of whether email is confirmed.
          // If unconfirmed: also confirm now. If already confirmed (clicked Supabase
          // confirmation link first): just set the password so they can log in.
          const updatePayload = ghostUser.email_confirmed_at
            ? { password }
            : { password, email_confirm: true }
          await admin.auth.admin.updateUserById(ghostProfile.id, updatePayload)

          const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({ email, password })
          if (!signInErr && signInData.session?.user) {
            await admin.from('profiles').upsert(
              {
                id: signInData.session.user.id,
                email,
                role: 'client',
                user_type: 'individual',
                subscription_tier: 'individual_free',
                terms_accepted_at: new Date().toISOString(),
                terms_version: 'april_2026',
              },
              { onConflict: 'id' }
            )
            await acceptInvite(invite, signInData.session.user.id)
            redirect('/dashboard')
          }
          // Password was set via admin — sign-in may have failed due to propagation
          // delay. Redirect to login; the user can sign in immediately with their password.
          redirect(`/login?invite=${encodeURIComponent(invite)}&msg=account_ready`)
        }
      }
    }
    return { error: 'EMAIL_ALREADY_EXISTS' }
  }

  const user = linkData?.user ?? null
  if (user) {
    // Derive intended user_type and tier from planKey. Without a planKey we
    // always create a free individual profile — coach access requires a paid
    // plan via /pricing (otherwise the typeParam=coach hint would be a free
    // pass to coach features).
    const profileAttrs = PLAN_TO_PROFILE[planKey] ?? {
      user_type: 'individual',
      subscription_tier: 'individual_free',
    }
    const intendedUserType = profileAttrs.user_type

    // For paid plans, always create the profile as individual_free.
    // Access is only granted after Stripe checkout succeeds (webhook / success page).
    // This prevents confirmation-email clicks granting paid access before payment.
    const profileTier = isPaidPlan ? 'individual_free' : profileAttrs.subscription_tier
    const profileUserType = isPaidPlan ? 'individual' : intendedUserType
    const profileRole = profileUserType === 'coach' ? 'coach' : 'client'

    // Use admin client so profile creation is never blocked by RLS
    await admin.from('profiles').upsert(
      {
        id: user.id,
        email: user.email,
        role: profileRole,
        user_type: profileUserType,
        subscription_tier: profileTier,
        terms_accepted_at: new Date().toISOString(),
        terms_version: 'april_2026',
      },
      { onConflict: 'id' }
    )
    // Pre-seed note templates for intended coaches (available immediately after payment)
    if (intendedUserType === 'coach') {
      await admin.from('note_templates').insert(
        STARTER_NOTE_TEMPLATES.map((t) => ({ coach_id: user.id, name: t.name, body: t.body }))
      )
    }
    if (invite) await acceptInvite(invite, user.id)
    // A priced orgJoin defers enrollment until the webhook confirms
    // payment (see app/program-checkout/[code]/page.tsx and the
    // checkout.session.completed branch in app/api/stripe/webhook/route.ts)
    // — exactly like a paid plan's tier is only granted post-payment, never
    // at signup-action time.
    if (orgJoin && !orgJoinIsPaid) await acceptOrgSignupLink(orgJoin, user.id)

    // Send branded confirmation email via Resend (bypasses Supabase's default template)
    // Build the confirmation URL directly using hashed_token so the user's browser
    // doesn't need a PKCE code_verifier (which only exists when signUp() is called
    // client-side). Pointing straight at /auth/callback lets verifyOtp() handle it.
    const props = linkData?.properties as Record<string, unknown> | undefined
    const hashedToken = props?.hashed_token as string | null ?? null
    const nextParam = new URL(emailRedirectTo).searchParams.get('next') ?? '/dashboard'
    const confirmationLink = hashedToken
      ? `${origin}/auth/callback?token_hash=${hashedToken}&type=email&next=${encodeURIComponent(nextParam)}`
      : (props?.action_link as string | null ?? null)
    if (confirmationLink) {
      await sendConfirmationEmail(email, confirmationLink)
    }
  }

  // For paid plans (or a priced orgJoin), show the "check your inbox" screen
  // with a next param so that logging in manually after confirming also
  // lands them on checkout.
  if (checkoutPath) {
    redirect(`/login?msg=verify_email&next=${encodeURIComponent(checkoutPath)}`)
  }

  // Email confirmation required — show "check your inbox" message on login page
  redirect('/login?msg=verify_email')
}

export async function login(prevState: AuthState, formData: FormData): Promise<AuthState> {
  const supabase = await createClient()
  const email = formData.get('email') as string
  const password = formData.get('password') as string
  const invite = (formData.get('invite') as string) || null
  const orgJoin = (formData.get('org_join') as string) || null
  const next = (formData.get('next') as string) || null

  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) {
    const msg = error.message.toLowerCase().includes('invalid') || error.message.toLowerCase().includes('credentials')
      ? 'Incorrect email or password. If you\'re having trouble, use "Forgot password?" to reset it.'
      : error.message
    return { error: msg }
  }

  // Reconcile the profile against Stripe before any redirect — protects against
  // webhook failures where a paid coach was left stranded on individual_free.
  // Also enforce the coach grace period: if a coach was removed from an org
  // more than 3 days ago without subscribing, downgrade them now.
  if (data.session?.user) {
    try {
      await enforceCoachGrace(data.session.user.id)
    } catch (err) {
      console.error('login: enforceCoachGrace failed', err)
    }
    try {
      await syncProfileFromStripe(data.session.user.id)
    } catch (err) {
      console.error('login: syncProfileFromStripe failed', err)
    }
  }

  if (invite && data.session?.user) {
    await acceptInvite(invite, data.session.user.id)
    redirect('/dashboard')
  }

  if (orgJoin && data.session?.user) {
    // A priced link defers enrollment until the webhook confirms payment —
    // same reasoning as the signup() path above.
    const { data: orgJoinLink } = await createAdminClient()
      .from('org_signup_links')
      .select('price_cents')
      .eq('code', orgJoin)
      .maybeSingle()
    if (orgJoinLink?.price_cents) {
      redirect(`/program-checkout/${orgJoin}`)
    }
    await acceptOrgSignupLink(orgJoin, data.session.user.id)
    redirect('/dashboard')
  }

  if (next) redirect(next)

  // Check if onboarding has been completed
  if (data.session?.user) {
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('onboarding_completed, user_type, subscription_tier, is_suspended, suspended_reason')
      .eq('id', data.session.user.id)
      .maybeSingle()

    // A failed read is not a missing profile. When the database is slow or
    // restarting, treating it as missing sent a coach to client onboarding
    // and tried to reset their account to a client one. Stop and let them retry.
    if (profileError) {
      console.error('login: profile read failed', profileError)
      await supabase.auth.signOut()
      return { error: 'We couldn\'t load your account just now. Please wait a minute and try again.' }
    }

    // Suspended accounts cannot log in
    if (profile?.is_suspended) {
      await supabase.auth.signOut()
      return { error: 'Your account has been suspended. Contact support at info@prokol.io' }
    }

    // Profile missing (signup completed but profile creation failed) — create it now
    if (!profile) {
      const admin = createAdminClient()
      await admin.from('profiles').upsert(
        { id: data.session.user.id, email: data.session.user.email, user_type: 'individual', role: 'client' },
        // Never overwrite a row that does exist: only fill the gap.
        { onConflict: 'id', ignoreDuplicates: true }
      )
      redirect('/onboarding')
    }

    // Route coaches and white-label business users to their own dashboard so
    // they don't land on the client tracker UI by mistake.
    if (profile?.user_type === 'coach' || profile?.user_type === 'business') {
      redirect('/coach/dashboard')
    }
  }

  redirect('/dashboard')
}

export async function logout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}

export async function forgotPassword(prevState: AuthState, formData: FormData): Promise<AuthState> {
  const email = formData.get('email') as string
  const origin = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'

  // Generate the reset link via admin (no email sent by Supabase)
  // then send via Resend for reliable inbox delivery
  const admin = createAdminClient()
  const { data, error } = await admin.auth.admin.generateLink({
    type: 'recovery',
    email,
    options: { redirectTo: `${origin}/reset-password` },
  })

  if (error) {
    // Silently succeed even if email not found — prevents email enumeration
    return { success: true }
  }

  const resetLink = data.properties.action_link

  await sendEmail({
    to: email,
    subject: 'Reset your Prokol password',
    html: `
      <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:480px;margin:0 auto;padding:40px 24px;background:#fff;">
        <p style="font-size:22px;font-weight:700;color:#111;margin:0 0 8px;">Reset your password</p>
        <p style="font-size:15px;color:#555;line-height:1.6;margin:0 0 28px;">
          We received a request to reset the password for your Prokol account. Click the button below to choose a new one.
        </p>
        <a href="${resetLink}"
           style="display:inline-block;background:#F5C842;color:#111;font-weight:700;font-size:15px;text-decoration:none;padding:13px 28px;border-radius:10px;margin-bottom:28px;">
          Reset password
        </a>
        <p style="font-size:13px;color:#888;line-height:1.6;margin:0 0 24px;">
          This link expires in 1 hour. If you didn't request a password reset, you can safely ignore this email — your password won't change.
        </p>
        <hr style="border:none;border-top:1px solid #eee;margin:0 0 20px;" />
        <p style="font-size:12px;color:#bbb;margin:0;">
          Prokol Health &middot; <a href="${origin}" style="color:#bbb;text-decoration:none;">prokol.io</a>
        </p>
      </div>
    `,
  })

  return { success: true }
}

export async function resetPassword(prevState: AuthState, formData: FormData): Promise<AuthState> {
  const password = formData.get('password') as string
  const supabase = await createClient()
  const { error } = await supabase.auth.updateUser({ password })
  if (error) return { error: error.message }
  redirect('/dashboard')
}
