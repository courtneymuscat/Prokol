// Every service Court offers, and the page body for each one.
//
// These used to be five tabs on one page held in React state, so no
// service had an address of its own: she couldn't send a gym owner
// straight to the partnership offer, and Google saw a single page trying
// to rank for coaching, courses and gym partnerships at once. Each one is
// now a real page under /work-with-me, and this file holds what they share.

import Link from 'next/link'
import { InquiryButton } from '@/app/components/InquiryForm'

export const INK = '#211A17'
export const INK_SOFT = 'rgba(33,26,23,0.62)'
export const BERRY = '#1D9E75'
export const BERRY_DEEP = '#0F6E56'
export const HEAD = 'var(--font-sans, Geist, system-ui, sans-serif)'

export type ServiceKey = 'coaching' | 'education' | 'gyms' | 'seminars' | 'consulting'

/** Where each service lives, and how it's labelled everywhere. */
export const SERVICES: { key: ServiceKey; slug: string; label: string; blurb: string }[] = [
  { key: 'coaching', slug: 'coaching', label: '1:1 Nutrition Coaching',
    blurb: 'Your bloods, symptoms and food log read together, with a plan built around what we find.' },
  { key: 'education', slug: 'prokol-method', label: 'The Prokol Method',
    blurb: '91 days of short video lessons that teach you the why, one small habit at a time. From $249.' },
  { key: 'gyms', slug: 'gyms', label: 'Gym & Studio Partnerships',
    blurb: 'A nutritionist on hand for every member, inside your gym\u2019s own branded app.' },
  { key: 'seminars', slug: 'seminars', label: 'Seminars, Workshops & Webinars',
    blurb: 'Practical female-health education, in the room or on a screen.' },
  { key: 'consulting', slug: 'consulting', label: 'Food Business Consulting',
    blurb: 'Nutrition input, recipe development and macro-balanced menu design.' },
]

export const serviceBySlug = (slug: string) => SERVICES.find((s) => s.slug === slug)

const BLOODWORK_GUIDE_URL: string =
  'https://tvhqawxuowkzmhfokuzv.supabase.co/storage/v1/object/public/coach-resources/45e9bfbf-6d17-4225-9482-72ed021836ed/public/bloodwork-guide.pdf'

// Bloods used to be what separated one package from another: the
// "Nutrition Plan" had none, "Blood Analysis + Plan" had them ordered for
// you, and you picked a product rather than a level of support. That made
// someone who already had recent bloods pay for a panel twice, and hid
// the real question — how much support do you want while you put the plan
// into practice.
//
// Support (COACHING_TIERS) and bloods (BLOODS_OPTIONS) are now two
// separate choices, and PRICING_MATRIX is simply one crossed with the
// other. Every cell is the support price plus that column's add-on, so
// the three arrays below must stay in step: a row's `base` plus a
// column's `addCents` is what the matrix shows.
const COACHING_TIERS = [
  {
    tag: 'One-off · no ongoing commitment',
    title: 'One-off Plan',
    price: '$497',
    priceNote: 'AUD from, one-off, paid upfront',
    desc: 'Clear answers and a plan built around you, without ongoing support — for anyone happy to run with it on their own.',
    points: [
      'A discovery call to choose your support',
      'My analysis of your intake form / symptom analysis, 5-day food log (and bloods if you choose)',
      'A detailed 1:1 call explaining your analysis and what I found',
      'A detailed written summary of the call',
      'Your plan in the Prokol app 2 to 3 business days later: a complete protocol with meals, supplements (if required), any lifestyle considerations and advice on talking to your doctor',
    ],
    bestFor: 'Best for: you want clear answers and a plan, and you’re happy to run with it.',
    button: 'Enquire about the One-off Plan',
    service: '1:1 Coaching — One-off Plan',
  },
  {
    tag: 'Highest level of support · 12 weeks',
    title: 'Full Reset',
    price: '$2,514',
    priceNote: 'AUD from, 12 weeks — payment plan available',
    desc: '12 weeks of 1:1 coaching to find what may be contributing to how you feel, and work on it — with your plan adjusted week by week as you go.',
    points: [
      'Everything in the One-off Plan, plus:',
      '12 calls in 12 weeks (your initial analysis call, then 11 weekly 30-min calls)',
      'A weekly check-in questionnaire you complete before each call',
      'A detailed written overview of what’s next after each call',
      'Your plan adjusted as you progress',
      'Messaging 24/7 in the app (I reply on your call day)',
      'Cycle-informed fuelling + supplement suggestions',
    ],
    bestFor: 'Best for: symptoms to untangle, and you want weekly support to fix them.',
    footnote: 'After your 12 weeks: keep going on Continuation at $447 a month, for as long as you need.',
    button: 'Enquire about the Full Reset',
    service: '1:1 Coaching — Full Reset',
    highlight: true,
  },
  {
    tag: 'After your Full Reset',
    title: 'Continuation',
    price: '$447',
    priceNote: '/ month AUD — cancel with 14 days’ notice',
    desc: 'For clients who’ve finished their 12-week Full Reset and want to keep going, with less contact but the same accountability.',
    points: [
      'Fortnightly 30-minute calls, so less contact time and a lower monthly price',
      'A detailed written summary after each call',
      'Weekly check-ins in the app',
      'Messaging 24/7 in the app (I reply on your call day)',
      'Your plan tweaked as you go',
      'Optional blood retest + analysis, $483',
    ],
    bestFor: 'Best for: your foundations are steady and you want support while we work on the next phase.',
    requires: 'Only available after the Full Reset — if you haven’t done it yet, start there first',
    button: 'Enquire about Continuation',
    service: '1:1 Coaching — Continuation',
  },
]

// The three ways bloods can be handled, cheapest first. These are the
// columns of the pricing matrix.
const BLOODS_OPTIONS = [
  {
    title: 'No bloods',
    add: '+$0',
    desc: 'Symptom-led. Your plan is built from your symptom form, food log and training.',
  },
  {
    title: 'Previously ordered bloods',
    add: '+$199',
    desc: 'You already have bloods from the last 3 months. You upload them, I analyse them.',
  },
  {
    title: 'I order your bloods for you',
    add: '+$483',
    desc: 'I order a BB5 + vitamin D panel, you get them drawn, I analyse them. All included, start to finish.',
    detail: '$199 analysis + $284 bloods at cost',
  },
]

// Support crossed with bloods. Rows follow COACHING_TIERS; cells follow
// BLOODS_OPTIONS. Continuation is priced monthly, so it spans instead.
const PRICING_MATRIX: { label: string; cells?: string[]; span?: string; highlight?: boolean }[] = [
  { label: 'One-off Plan', cells: ['$497', '$696', '$980'] },
  { label: 'Full Reset (12 weeks)', cells: ['$2,514', '$2,713', '$2,997'], highlight: true },
  { label: 'Continuation', span: '$447/mo — after your Full Reset: fortnightly calls, so less contact time and a lower monthly price. A blood retest + analysis is $483.' },
]

const HOW_IT_WORKS = [
  { n: '01', t: 'Discovery call', d: 'We talk through your goals, training, health and lifestyle, and choose the right level of support together.' },
  { n: '02', t: 'Sign up + onboarding', d: 'Your welcome steps unlock in the Prokol app. You complete your detailed symptom analysis form, then log your food for 5 days.' },
  { n: '03', t: 'Your bloods (if you’ve chosen them)', d: 'Previously ordered bloods: you upload your results, no older than 3 months. If I order them for you: you get your request and the Bloodwork Manual, then have them drawn in week 1.' },
  { n: '04', t: 'My analysis', d: 'I look at your symptoms, food log, training and bloods together.' },
  { n: '05', t: 'Your 1:1 call + your plan', d: 'Once I receive your results and symptom analysis form, I walk you through everything I found, plus the complete written analysis so you understand your body (allow up to 5 to 7 business days once received before your call is booked). Your plan lands in the app 2 to 3 business days after the call.' },
  { n: '06', t: 'What happens next', d: 'Full Reset: 12 calls over 12 weeks, a check-in before each call and a detailed overview of what’s next after each. Continuation: fortnightly calls + check-ins after the Reset. One-off Plan: you’re set — book a follow-up call ($189) any time.' },
]

// An add-on either has one price (`price` + `priceNote`) or several
// (`rows`). Where there are several, each price keeps its own label on
// its own line: one big figure with the rest run together after it read
// as a single price with a trailing note, so "3 × $888" looked like the
// payment plan full stop, and the "no bloods" that qualifies it was
// stranded at the head of the next line.
const COACHING_ADDONS: {
  title: string
  price?: string
  priceNote?: string
  rows?: { price: string; label: string }[]
  desc: string
}[] = [
  {
    title: 'Full Reset payment plan',
    rows: [
      { price: '3 × $888', label: 'no bloods' },
      { price: '3 × $955', label: 'previously ordered bloods' },
      { price: '3 × $1,049', label: 'I order your bloods' },
    ],
    desc: 'Three equal monthly payments instead of paying upfront.',
  },
  { title: 'Follow-up call', price: '$189', priceNote: 'per call', desc: 'The call, a detailed written summary and any plan updates, no extra fees.' },
  { title: 'New plan build', price: '$199', priceNote: 'per plan', desc: 'Only if you need a completely new plan, e.g. for an event.' },
]

// The decision the discovery call actually turns on, drawn the way it is
// on the last page of the services PDF.
const SUPPORT_FLOW = {
  question: 'Do you want weekly support while you put your plan into practice?',
  aside: 'Great if you have symptoms to untangle, an event to train for, or a few goals at once.',
  no: {
    title: 'One-off Plan',
    body: 'You’re set. Book a follow-up call any time.',
    then: 'Changed your mind? Upgrade within 3 weeks and your One-off fee comes off the Reset price.',
  },
  yes: {
    title: 'Full Reset (12 weeks)',
    body: 'Weekly calls, check-ins and messaging while you put the plan into practice.',
    then: 'At 12 weeks, want to keep going? Continuation — fortnightly calls + check-ins.',
  },
}

const COACHING_DISCLAIMER =
  'I’m an Accredited Sports Nutritionist. Blood work, biofeedback and cycle data are interpreted for nutrition and performance optimisation only — not for medical diagnosis or treatment. I refer to GPs, endocrinologists and sports doctors where appropriate, and work alongside your medical team, not in place of them.'

// Scope of practice, said plainly and in the open rather than as the
// grey footnote this used to be.
//
// The 1:1 page is the one that talks about ordering blood panels, so it
// is the page where a GP — or a client's GP, sent the link — is most
// likely to wonder whether a nutritionist is working outside her lane.
// Leaving the answer in 12px text at the bottom of a long page was
// asking them to go looking for it.
const COACHING_SCOPE = {
  title: 'How I work, and where I stop',
  intro:
    'I’m an Accredited Sports Nutritionist. What you get from me is nutrition education and a nutrition plan — not a medical assessment.',
  points: [
    {
      t: 'I don’t diagnose or treat.',
      d: 'I don’t diagnose, treat or manage medical conditions, and I don’t prescribe, change or advise on your medication.',
    },
    {
      t: 'Bloods are read through a nutrition lens.',
      d: 'I look for patterns relevant to fuelling, energy, iron, recovery and your cycle. A result can sit inside the lab’s range and still be worth addressing nutritionally — that’s the space I work in. It isn’t a diagnosis, and it never replaces your GP’s reading of the same result.',
    },
    {
      t: 'Pathology is reviewed independently of me.',
      d: 'Panels are ordered through an accredited provider and a clinician reviews every result. If something needs medical attention they contact you directly, and it goes to your GP.',
    },
    {
      t: 'Anything out of range goes to your GP.',
      d: 'I’ll help you take it there, and I’m glad to share what I’ve found with your treating team so you’re not the one relaying it.',
    },
    {
      t: 'I refer on.',
      d: 'GPs, endocrinologists and sports doctors, whenever something belongs with them rather than with me.',
    },
  ],
  close: 'I work alongside your medical team, not in place of them.',
}

const GYM_STATS = [
  { n: '1', label: 'nutritionist on hand, all year' },
  { n: '35', label: 'minutes a week for members' },
  { n: '41', label: 'built-in safety flags' },
]

// Served from our own storage at a fixed path, so replacing the brochure
// later keeps this link working.
const GYM_BROCHURE_URL: string =
  'https://tvhqawxuowkzmhfokuzv.supabase.co/storage/v1/object/public/coach-resources/45e9bfbf-6d17-4225-9482-72ed021836ed/public/prokol-method-gym-brochure.pdf'

const GYM_PROBLEM = [
  { t: 'What you\u2019ve tried', d: 'Another challenge. More classes. A discount to win them back. It works for a few weeks, then they drift off again.' },
  { t: 'Why they really leave', d: 'It\u2019s not your training. They stop feeling the benefit, because results are mostly made in the 23 hours they\u2019re not in your gym.' },
  { t: 'What your coaches hear', d: '\u201cWhat should I eat?\u201d Every day. Your coaches don\u2019t have the time to answer it properly, so members guess and stall.' },
  { t: 'Then they quietly cancel.', d: 'No complaint, no warning. They miss a session, then a week, stop seeing results and cancel. Numbers dip, and you\u2019re back to chasing sign-ups just to stand still.', highlight: true },
]

const GYM_FIX_CARDS = [
  { t: 'The fix', d: 'A nutritionist on hand for every member. They get a plan with real targets, are taught the why behind it, and can ask questions any time. When things change, so does their plan.' },
  { t: 'Why they stay', d: 'Understanding creates buy-in. Buy-in builds consistent habits. Pair that with your coaching and facilities, and members see results, feel it working and stay.' },
]

const GYM_MEMBER_FEATURES = [
  { t: 'A nutritionist on hand', d: 'I answer members\u2019 questions every week, all year.' },
  { t: 'Their plan + macros', d: 'Real targets from their intake, updated as goals change.' },
  { t: 'Progress reviews', d: 'Weekly for 13 weeks, then monthly and bi-monthly to keep habits on track.' },
  { t: 'All-in-one nutrition app', d: 'Food, progress and cycle tracking, for as long as your gym subscribes.' },
  { t: 'Weekly recorded Q&A', d: 'Ask any time; I answer on video every week.' },
  { t: 'Bonus: 25 video lessons', d: 'Plus 24 guides, theirs to keep.' },
  { t: 'Women\u2019s health library', d: 'Cycle, iron, energy, menopause and bloodwork basics.' },
  { t: 'Health flags caught', d: 'Flagged progress checks get next steps, and a GP or support referral where needed.' },
]

const GYM_TIERS = [
  {
    tag: 'Every member included',
    title: 'Nutritionist',
    subtitle: 'A nutritionist on hand, every flag seen',
    priceLabel: 'Flat monthly fee \u00b7 up to 150 members',
    price: '$900',
    priceNote: 'onboarding + $349 / month',
    priceWeekly: 'About $2.33 a member a month',
    desc: 'Every member gets their plan and macros, the Prokol app, progress reviews, the weekly recorded Q&A and the bonus lessons. Questions are answered as a group in the weekly Q&A. I see every flag and personally review every intake health screen, and reply if a GP or support referral is needed.',
    points: [
      'Their plan, macros and targets from their intake form',
      'Progress reviews: weekly for 13 weeks, then monthly and bi-monthly',
      'Weekly recorded Q&A \u2014 I answer members\u2019 questions on video',
      '25 video lessons and 24 guides, plus the women\u2019s health library',
      'Some flags give an automated tip and next steps',
      'I see every flag and personally review every intake health screen',
    ],
    button: 'Book a call',
    service: 'Gym & Studio Partnerships',
  },
  {
    tag: 'Most support \u00b7 about $2 more a member',
    title: '+ Personal Replies',
    subtitle: 'I answer every member\u2019s questions myself',
    priceLabel: 'Add-on \u00b7 on top of Nutritionist',
    price: '+$450',
    priceNote: 'onboarding + $299 / month',
    priceWeekly: '$648 / month all up, about $4.32 a member',
    desc: 'Everything in Nutritionist, plus a personal reply from me on every question and every flagged progress review, within 2\u20133 business days.',
    points: [
      'Everything in Nutritionist',
      'A personal reply from me on every member question',
      'A personal reply on every flagged progress review, within 2\u20133 business days',
    ],
    button: 'Book a call',
    service: 'Gym & Studio Partnerships',
    highlight: true,
  },
]

const GYM_WHATS_INCLUDED = [
  { label: 'Your own branded app', d: 'M7.5 21H16.5C17.3284 21 18 20.3284 18 19.5V4.5C18 3.67157 17.3284 3 16.5 3H7.5C6.67157 3 6 3.67157 6 4.5V19.5C6 20.3284 6.67157 21 7.5 21Z M12 17.25H12.0075' },
  { label: 'Simple monthly report', d: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z' },
  { label: 'Gym Toolkit, including launch copy', d: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' },
  { label: 'Zero extra time from your trainers', d: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z' },
]

const GYM_FLAG_CATEGORIES = [
  { n: '1', t: 'Weekly wellbeing', d: 'Energy, sleep, stress, hunger, habits and weight change.' },
  { n: '2', t: 'Safety screening', d: 'Exercise readiness and food allergies at sign-up.' },
  { n: '3', t: 'Women\u2019s health', d: 'Health history, pregnancy and cycles. Reviewed by me, with a GP referral if needed.' },
  { n: '4', t: 'Extra support', d: 'An upcoming event, feeling stuck or wanting more help.' },
  { n: '5', t: 'Week-specific', d: 'Under-fuelling, digestion, run-down and supplement safety.' },
  { n: '6', t: 'Tracking and mindset', d: 'Tracking anxiety, all-or-nothing thinking and rigid rules.' },
]

// How a progress check is actually handled, by outcome.
const GYM_FLAG_HANDLING = [
  { t: 'Nothing flagged', d: 'No message. Questions are answered in the weekly Q&A, or by me with Personal Replies.' },
  { t: 'Flagged answer', d: 'Some flags give an automated tip and next steps. With Personal Replies, I reply too.' },
  { t: 'Initial health screen', d: 'Always reviewed by me. A personal reply only if a GP or support-line referral is needed.' },
]

// Paid by the member (or covered by the gym), on top of the gym's fee.
const GYM_ADDONS = [
  {
    title: 'Personalised 1:1',
    price: 'from $497',
    priceNote: 'the member pays',
    desc: 'Nutrition plans with or without bloods, cycle and bloodwork education, and the 12-week Full Reset from $2,997.',
  },
  {
    title: 'Consults',
    price: '$50',
    priceNote: 'per 20 minutes',
    desc: 'Current issues and a written summary, in person at your gym or online. Members pay, or your gym covers them.',
  },
]

const GYM_HOW_IT_WORKS = [
  { n: '01', t: 'Set-up week', d: 'I brand your app and send your Gym Toolkit.' },
  { n: '02', t: 'Members join', d: 'With your gym\u2019s own code.' },
  { n: '03', t: 'Onboarding', d: 'Every current member set up and overseen.' },
  { n: '04', t: 'Then all year', d: 'New members from day one, questions answered every week.' },
]

const GYM_FAQS = [
  { q: 'Is this medical advice?', a: 'No. It\u2019s nutrition education from an accredited sports nutritionist. Anything medical goes to the member\u2019s GP, and your Gym Toolkit gives your team the referral steps.' },
  { q: 'What happens if something\u2019s flagged?', a: 'Some flags give an automated tip and next steps. I see every flag, and if a GP or support-line referral is needed, I reply personally. With Personal Replies, I reply to every flagged progress review.' },
  { q: 'How many members does this cover?', a: 'Up to 150 members for the monthly fee. Over 150, it\u2019s +$2 a member (+$4 with Personal Replies).' },
  { q: 'What\u2019s the commitment?', a: 'A one-off onboarding fee, then monthly from day one with 30 days\u2019 notice.' },
  { q: 'How much time does it take members?', a: 'About 35 minutes a week: a 20-minute lesson, 15 minutes to plan their week, one small daily habit and a progress check.' },
  { q: 'Does this replace our trainers?', a: 'No. Your coaches keep coaching. When members ask \u201cwhat should I eat?\u201d, they point them to the app. The coach redirect script in your Gym Toolkit shows them how.' },
  { q: 'What do Consults include?', a: 'A 20-minute consult with me, in person at your gym or online. We talk through their plan and targets, practical questions like eating out and busy weeks, and general supplement guidance, with a written summary saved to their app. It doesn\u2019t include bloodwork review, medical or hormone advice, or event fuelling plans. $50, paid by members or covered by your gym.' },
  { q: 'Does it pay for itself?', a: 'At members paying $60 a week, keeping 2 members covers the monthly fee, and 4 more cover onboarding. Each member gets $249 of program value.' },
]

// The four packages were four cards, so the only way to see that
// "Self-guided + Training" is Self-guided with a training block bolted on
// was to read both cards and diff them yourself — and the two dimensions
// that actually decide the price (do you want weekly replies, do you want
// training) were never named.
//
// They are two choices, the same shape as the 1:1 page: support level
// (the METHOD_MATRIX rows) crossed with training (TRAINING_OPTIONS).
// Every cell carries the join code for that combination — those codes
// are what set the price, the autoflows the buyer is enrolled in and the
// tag on their record, so a cell without one would be a package nobody
// can buy.

// The columns of the pricing matrix. Training adds a different amount to
// each row (+$100 on Self-guided, +$150 on Guided, because the weekly
// replies then cover training too), so unlike the 1:1 page the column
// header can't carry one figure — the cells do.
const TRAINING_OPTIONS = [
  {
    title: 'Nutrition only',
    desc: 'The 91-day nutrition program on its own.',
  },
  {
    title: '+ Training',
    desc: '2 × 6-week training blocks delivered in the Prokol app, progressive across both. You train and eat from the same plan, with nothing to coordinate yourself.',
    detail: 'On Guided, your weekly replies cover your training as well',
  },
]

// What the weekly progress check watches for. These are the real flag
// categories configured on "The Prokol Method - Progress Check"
// (lib/checkinFlags.ts), written the way a client would say them rather
// than by their internal ids — low_habit, poor_sleep, eating_habits and
// so on. 91 of the check's questions can trigger one of these.
//
// Keep this list honest: if a category is retired from the template, or
// loses its snippet in coach_message_templates, it stops producing a tip
// and should come off the page too.
const METHOD_FLAG_WATCHES = [
  'The week’s habit was hard to stick to',
  'Your sleep quality dipped',
  'Mood or energy dipped',
  'Stress has been running high',
  'You rated the week low overall',
  'Eating on autopilot rather than mindfully',
  'Not hitting a protein serve at main meals',
  'Guilt after an unplanned meal',
  'Tracking is taking a mental toll',
  'Water intake well under target',
  'Training felt flat',
  'Training fasted, without fuel beforehand',
  'More drinks in the week than recommended',
  'Not tracking your cycle',
]

// A real example, assembled the way the app does it: the coach's
// `normal_template` wrapper with one category's reason and tip dropped
// into it. Shown so the promise of "a tip" isn't abstract.
const METHOD_TIP_EXAMPLE = {
  reason: 'stress has been running high',
  tip: 'Even 5 minutes of downtime a day can take the edge off.',
}

// What every package gets, whichever cell of the matrix you buy. Stated
// once above the prices so the matrix itself only has to carry the one
// thing that differs — whether I read your week and reply.
const METHOD_INCLUDED = [
  '91 days of short video lessons — Week 0 to get set up, then one new topic a week',
  'One simple habit each week, matched to the path you choose',
  'Your plan, daily serves and targets in the Prokol app, built from your onboarding answers',
  '24 downloadable guides you keep, from protein and carbs to eating out and sleep',
  'The women’s health bonus library: your cycle, iron, energy, menopause and bloodwork',
  'Weekly progress check-ins with photos, so you can see how far you’ve come',
  'Automatic tips the same week, whenever your check-in flags something',
  'Choose your path: Plan and Swap, Track Serves, or Protein + Calories',
  'Yours for the full 91 days — one payment, no subscription',
]

const METHOD_MATRIX: {
  label: string
  replies: boolean
  repliesNote: string
  highlight?: boolean
  cells: { price: string; weekly: string; joinCode: string }[]
}[] = [
  {
    label: 'Self-guided',
    replies: false,
    repliesNote: 'Automatic tips only — no personal reply from me, you work through the 91 days at your own pace',
    cells: [
      { price: '$249', weekly: '~$19 a week', joinCode: '6bvg7vhj' },
      { price: '$349', weekly: '~$27 a week', joinCode: 'jj7rw7mv' },
    ],
  },
  {
    label: 'Guided',
    replies: true,
    repliesNote:
      'The automatic tips, plus a personal reply from me — I read your check-in and write back every week for 91 days: feedback on your photos, habits, energy, sleep and hunger, answers to your questions, and a course-correct before a small slip turns into a big one',
    highlight: true,
    cells: [
      { price: '$449', weekly: '~$35 a week', joinCode: 'aqql9gvq' },
      { price: '$599', weekly: '~$46 a week', joinCode: 'hq29f2n2' },
    ],
  },
]

// The full topic overviews PDF, already shared publicly from Court's Drive.
// Served from our own storage, at a fixed path so replacing the file later
// keeps this link working. Google Drive opens a viewer and can ask a
// visitor to sign in.
const TOPIC_OVERVIEWS_URL =
  'https://tvhqawxuowkzmhfokuzv.supabase.co/storage/v1/object/public/coach-resources/45e9bfbf-6d17-4225-9482-72ed021836ed/public/prokol-method-lesson-overview.pdf'

// The Individual flyer, shared publicly from Court's Drive. The brochure
// buttons render only while this is set, rather than linking nowhere.
// Served from our own storage rather than Google Drive, so it downloads
// straight away instead of going via a Drive viewer, and at a fixed path so
// replacing the flyer later keeps this link working.
const BROCHURE_URL: string =
  'https://tvhqawxuowkzmhfokuzv.supabase.co/storage/v1/object/public/coach-resources/45e9bfbf-6d17-4225-9482-72ed021836ed/public/prokol-method-brochure.pdf'

// The 91-day roadmap, grouped into the three months of the brochure. Week 0
// keeps its name; everything after it is a Topic, not a Week.
const ROADMAP: { month: string; days: string; topics: { label: string; title: string; hook: string; d: string }[] }[] = [
  {
    month: 'Build the base',
    days: 'Days 1–28',
    topics: [
      { label: 'Week 0', title: 'The Basics', hook: 'Not sure what a serve is, or what to actually eat?', d: 'Get set up: your plan, serves, the Cheat Sheet and your minimum day for busy weeks.' },
      { label: 'Topic 1', title: 'Protein at Every Meal', hook: 'Skipping breakfast, then starving by 3pm?', d: 'Why protein keeps you full and how to hit it without overthinking.' },
      { label: 'Topic 2', title: 'Fuel Your Training', hook: 'Flat at the gym, or raiding the pantry at night?', d: 'How to time carbs around training so you perform and recover.' },
      { label: 'Topic 3', title: 'Fibre and Gut Health', hook: 'Bloated, or eating the same few meals?', d: 'More plants, more often, and why your gut cares.' },
    ],
  },
  {
    month: 'Fit it to your life',
    days: 'Days 29–56',
    topics: [
      { label: 'Topic 4', title: 'Meals Made Simple', hook: '6pm panic, or sick of tracking?', d: 'Go-to meals and swaps that make planning quick.' },
      { label: 'Topic 5', title: 'Real Life', hook: 'Weekends, drinks or eating out undoing your week?', d: 'How to enjoy social life without starting again Monday.' },
      { label: 'Topic 6', title: 'Progress Review', hook: 'Scale won’t budge, and motivation dipping?', d: 'How to read your progress beyond the scale and adjust.' },
      { label: 'Topic 7', title: 'Supplements', hook: 'Tempted by fat burners or greens powders?', d: 'What the evidence supports, and what to skip.' },
    ],
  },
  {
    month: 'Make it yours',
    days: 'Days 57–91',
    topics: [
      { label: 'Topic 8', title: 'Hunger and Cravings', hook: 'Good all day, then the pantry wins at night?', d: 'What drives hunger and cravings, and how to work with them.' },
      { label: 'Topic 9', title: 'Body Comp Phases', hook: 'Stuck in back-to-back diets?', d: 'How fat loss, maintenance and building phases fit together.' },
      { label: 'Topic 10', title: 'Sleep, Stress and Recovery', hook: 'Wired at night, always sore or stress eating?', d: 'How sleep and stress change appetite, energy and results.' },
      { label: 'Topic 11', title: 'Ease Off', hook: 'Want to stop tracking without losing results?', d: 'Eating by cues, spot-checks and your personal reset plan.' },
      { label: 'Topic 12', title: 'Making It Last', hook: 'Worried it won’t last once the lessons end?', d: 'Pulling it together so your habits hold for the long run.' },
    ],
  },
]

const WHATS_INCLUDED = [
  { label: 'A plan to start from', d: 'Meal plan, macros and the in-app Cheat Sheet so you can build your own meals.', icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' },
  { label: 'Short video lessons', d: 'About 20 minutes each, with a guide for every topic.', icon: 'M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z' },
  { label: 'One habit at a time', d: 'Tick it off daily and log your data — and your cycle, if you have one.', icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
  { label: 'Weekly progress checks', d: 'Track how you’re going with your check data and progress photos.', icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z' },
  { label: 'A women’s health library', d: 'Your cycle, energy, iron, perimenopause and bloodwork basics.', icon: 'M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z' },
  { label: 'Optional weekly replies', d: 'Add my personal feedback on your progress check, every week — that’s Guided, $200 on top.', icon:'M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.86 9.86 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z' },
]

// What a week actually costs you — the "35 minutes" promise, broken down.
const WEEKLY_RHYTHM = [
  { when: 'Day 1', what: 'Watch the lesson (20 min), then plan your week (15 min). Knowing why is what makes it stick.' },
  { when: 'Every day', what: 'Do your one habit — small wins — and track your data, and your cycle if you have one.' },
  { when: 'Day 6', what: 'Send your progress check and photos.' },
]

const EDUCATION_FAQS = [
  { q: 'Is this personal coaching?', a: 'No. It’s nutrition education you work through at your own pace. If you want my personal feedback each week, add weekly replies. For a fully personalised plan, that’s 1:1 Nutrition Coaching.' },
  { q: 'How long do I have access?', a: 'You keep every lesson and resource after you finish, with no subscription.' },
  { q: 'What if I fall behind?', a: 'Each lesson unlocks when you finish the last, so you go at your own pace. Busy week? Do your minimum day and pick it back up.' },
  { q: 'Can I add weekly replies later?', a: 'Yes. Pay the difference at any time and your weekly replies start from your next progress check.' },
  { q: 'Is it right for medical conditions?', a: 'The Prokol Method is general education, not medical advice. Bloodwork, cycle concerns and anything medical belong with your GP, or with 1:1 coaching.' },
]

const SIMPLE_PANELS: Record<Exclude<ServiceKey, 'coaching' | 'education' | 'gyms'>, { icon: string; badge?: string; desc: string; note?: string }> = {
  seminars: {
    icon: '🎤',
    desc: 'In-person talks for gyms, studios, and teams, or virtual workshops and webinars for anyone who can’t get me in the room. Practical female-health education — the same material I coach 1:1 with, just delivered to a room or a screen full of people at once.',
    // Said here too: this is the only other page that makes a
    // female-health claim, and it reaches a whole room at once.
    note: 'Education only, not medical advice. Nothing delivered in a talk or workshop is a diagnosis or a treatment plan — anything medical belongs with an attendee’s own GP.',
  },
  consulting: {
    icon: '🍱',
    desc: 'I consult with food businesses — meal prep services, cafés, health-food brands — on nutrition input, recipe development, and macro-balanced menu design. I’ve done this from the inside: I helped build Fuel by Bambu’s entire nutrition framework, working directly with chefs to turn recipes into balanced macros.',
  },
}


// ── Page bodies ───────────────────────────────────────────────────────────

export function CoachingPanel() {
  return (
    <div>
      {/* The reason most people land here, said plainly before the
          packages. */}
      <div
        className="mb-8 mx-auto rounded-[2rem] px-8 py-8 md:px-12 md:py-9"
        style={{ background: 'rgba(29,158,117,0.08)', border: '1px solid rgba(29,158,117,0.18)', maxWidth: 700 }}
      >
        <p style={{ color: INK, fontWeight: 300, fontSize: '1.05rem', lineHeight: 1.65 }}>
          Painful, heavy or unpredictable periods? Bloated, exhausted and craving everything the week before?
          You&apos;ve probably been told it&apos;s &ldquo;just normal.&rdquo; 1:1 coaching helps you understand your
          cycle and build a way of eating that supports you through every phase of it.
        </p>
      </div>

      <p className="text-center mb-10" style={{ color: INK_SOFT, fontWeight: 300, maxWidth: 620, marginLeft: 'auto', marginRight: 'auto' }}>
        Two choices, made together on the discovery call: how much support you want, and how you&apos;d like to include
        bloods. Whatever you pick, the steps are exactly the same.
      </p>

      {/* How it works — the six steps, every option follows them */}
      <p className="font-bold text-lg mb-2 text-center" style={{ fontFamily: HEAD }}>When you sign with me</p>
      <p className="text-sm text-center mb-8" style={{ color: INK_SOFT, maxWidth: 560, marginLeft: 'auto', marginRight: 'auto' }}>
        Every option follows these same steps. Here&apos;s exactly what happens, from our first call to your plan.
      </p>
      <div className="grid md:grid-cols-3 gap-6">
        {HOW_IT_WORKS.map((step) => (
          <div key={step.n}>
            <p className="text-xs font-bold tracking-widest mb-2" style={{ color: BERRY }}>{step.n}</p>
            <p className="font-bold mb-2" style={{ fontFamily: HEAD }}>{step.t}</p>
            <p className="text-sm leading-relaxed" style={{ color: INK_SOFT }}>{step.d}</p>
          </div>
        ))}
      </div>

      {/* Limited intake */}
      <div
        className="mt-10 mx-auto rounded-[1.5rem] px-7 py-6 text-center"
        style={{ background: 'rgba(29,158,117,0.08)', border: '1px solid rgba(29,158,117,0.18)', maxWidth: 620 }}
      >
        <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: BERRY }}>Limited intake</p>
        <p className="text-sm leading-relaxed" style={{ color: INK }}>
          I only work with a small number of clients at a time, so I can be completely invested in your journey and deliver a truly premium, personalised experience.
        </p>
      </div>

      {/* Choose your support — the three levels, bloods chosen separately below */}
      <div className="mt-16 pt-16" style={{ borderTop: '1px solid rgba(33,26,23,0.08)' }}>
        <p className="text-[10px] font-bold uppercase tracking-widest mb-2 text-center" style={{ color: BERRY }}>Choose your support</p>
        <p className="font-bold text-lg mb-2 text-center" style={{ fontFamily: HEAD }}>Your options</p>
        <p className="text-sm text-center" style={{ color: INK_SOFT, maxWidth: 580, marginLeft: 'auto', marginRight: 'auto' }}>
          Bloods are optional on all three, and the steps stay exactly the same. Your bloods options and full pricing
          are just below.
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-5 mt-8">
        {COACHING_TIERS.map((t) => (
          <div
            key={t.title}
            className="rounded-2xl p-7 flex flex-col"
            style={t.highlight ? { background: BERRY_DEEP, color: '#fff' } : { background: '#fff', border: '1px solid rgba(33,26,23,0.08)' }}
          >
            <span
              className="inline-block text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full mb-4 self-start"
              style={t.highlight ? { background: 'rgba(255,255,255,0.15)', color: '#fff' } : { background: 'rgba(29,158,117,0.1)', color: BERRY }}
            >
              {t.tag}
            </span>
            <p className="font-bold text-lg mb-3" style={{ fontFamily: HEAD }}>{t.title}</p>

            <div className="mb-4 flex items-baseline gap-2 flex-wrap">
              <span className="font-black" style={{ fontFamily: HEAD, fontSize: '2rem', lineHeight: 1, color: t.highlight ? '#fff' : INK }}>{t.price}</span>
              <span className="text-xs" style={{ color: t.highlight ? 'rgba(255,255,255,0.75)' : INK_SOFT }}>{t.priceNote}</span>
            </div>

            {'requires' in t && t.requires && (
              <p
                className="text-xs font-semibold rounded-lg px-3 py-2 mb-4 flex items-start gap-1.5"
                style={{
                  background: t.highlight ? 'rgba(255,255,255,0.1)' : 'rgba(29,158,117,0.08)',
                  color: t.highlight ? '#fff' : BERRY,
                  border: `1px solid ${t.highlight ? 'rgba(255,255,255,0.25)' : 'rgba(29,158,117,0.25)'}`,
                }}
              >
                <svg className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {t.requires}
              </p>
            )}

            <p className="text-sm leading-relaxed mb-4" style={{ color: t.highlight ? 'rgba(255,255,255,0.8)' : INK_SOFT }}>{t.desc}</p>
            <ul className="space-y-1.5 mb-4">
              {t.points.map((p) => (
                <li key={p} className="flex items-start gap-2 text-xs" style={{ color: t.highlight ? 'rgba(255,255,255,0.75)' : INK_SOFT }}>
                  <span className="mt-1 w-1 h-1 rounded-full flex-shrink-0" style={{ background: t.highlight ? 'rgba(255,255,255,0.6)' : BERRY }} />
                  {p}
                </li>
              ))}
            </ul>

            <p className="text-xs leading-relaxed mb-4 flex-1" style={{ color: t.highlight ? 'rgba(255,255,255,0.55)' : 'rgba(33,26,23,0.45)' }}>{t.bestFor}</p>

            {'footnote' in t && t.footnote && (
              <p
                className="text-xs leading-relaxed rounded-lg px-3 py-2.5 mb-4"
                style={{ background: t.highlight ? 'rgba(255,255,255,0.1)' : 'rgba(29,158,117,0.06)', color: t.highlight ? 'rgba(255,255,255,0.85)' : INK_SOFT }}
              >
                {t.footnote}
              </p>
            )}

            <InquiryButton
              defaultService={t.service}
              className="block w-full text-center px-5 py-3 rounded-full text-sm font-bold transition-opacity hover:opacity-90"
              style={t.highlight ? { background: '#fff', color: BERRY_DEEP } : { background: BERRY, color: '#fff' }}
            >
              {t.button}
            </InquiryButton>
          </div>
        ))}
      </div>

      {/* Choose your bloods + pricing — support crossed with bloods */}
      <div className="mt-16 pt-16" style={{ borderTop: '1px solid rgba(33,26,23,0.08)' }}>
        <p className="text-[10px] font-bold uppercase tracking-widest mb-2 text-center" style={{ color: BERRY }}>Choose your bloods + pricing</p>
        <p className="font-bold text-lg mb-2 text-center" style={{ fontFamily: HEAD }}>Your pricing</p>
        <p className="text-sm text-center mb-8" style={{ color: INK_SOFT, maxWidth: 580, marginLeft: 'auto', marginRight: 'auto' }}>
          Pick your support (rows), then how you&apos;d like to include bloods (columns). Whatever you choose, the
          steps are exactly the same.
        </p>

        <div className="-mx-6 px-6 overflow-x-auto">
          <table className="w-full text-left" style={{ minWidth: 720, borderCollapse: 'separate', borderSpacing: 0 }}>
            <thead>
              <tr>
                <th className="p-3 align-bottom" style={{ width: '22%' }}>
                  <span className="text-xs font-bold" style={{ fontFamily: HEAD, color: INK_SOFT }}>
                    How would you like to include bloods?
                  </span>
                </th>
                {BLOODS_OPTIONS.map((b) => (
                  <th key={b.title} className="p-3 align-top" style={{ width: '26%' }}>
                    <p className="text-xs font-bold mb-1" style={{ fontFamily: HEAD, color: INK }}>{b.title}</p>
                    <p className="text-sm font-black mb-2" style={{ fontFamily: HEAD, color: BERRY }}>{b.add}</p>
                    <p className="text-xs font-normal leading-relaxed" style={{ color: INK_SOFT }}>{b.desc}</p>
                    {b.detail && (
                      <p className="text-xs font-normal leading-relaxed mt-1" style={{ color: 'rgba(33,26,23,0.45)' }}>({b.detail})</p>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PRICING_MATRIX.map((row) => (
                <tr key={row.label}>
                  <th
                    className="p-3 text-xs font-bold align-middle"
                    style={{ fontFamily: HEAD, color: row.highlight ? BERRY_DEEP : INK, borderTop: '1px solid rgba(33,26,23,0.08)' }}
                  >
                    {row.label}
                  </th>
                  {row.span ? (
                    <td
                      colSpan={BLOODS_OPTIONS.length}
                      className="p-3 text-xs align-middle leading-relaxed"
                      style={{ color: INK_SOFT, borderTop: '1px solid rgba(33,26,23,0.08)' }}
                    >
                      {row.span}
                    </td>
                  ) : (
                    row.cells?.map((cell, i) => (
                      <td
                        key={BLOODS_OPTIONS[i].title}
                        className="p-3 align-middle"
                        style={{
                          borderTop: '1px solid rgba(33,26,23,0.08)',
                          background: row.highlight ? 'rgba(29,158,117,0.05)' : undefined,
                        }}
                      >
                        <span className="font-black" style={{ fontFamily: HEAD, fontSize: '1.25rem', color: row.highlight ? BERRY_DEEP : INK }}>
                          {cell}
                        </span>
                      </td>
                    ))
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="text-xs text-center mt-5" style={{ color: 'rgba(33,26,23,0.45)', maxWidth: 560, marginLeft: 'auto', marginRight: 'auto' }}>
          Not sure which fits? That&apos;s what the discovery call is for — we choose together, based on your goals.
        </p>
      </div>

      {/* Upgrade credit */}
      <div
        className="mt-8 rounded-2xl px-6 py-5 flex items-start gap-3"
        style={{ background: '#fff', border: `1px dashed ${BERRY}` }}
      >
        <svg className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: BERRY }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
        </svg>
        <p className="text-sm leading-relaxed" style={{ color: INK_SOFT }}>
          <span className="font-bold" style={{ color: INK }}>Start one-off, upgrade later.</span>{' '}
          Started with the One-off Plan and want more support? Upgrade within 3 weeks and your One-off fee comes off
          the Reset price.
        </p>
      </div>

      {/* Already have bloods */}
      <div
        className="mt-4 rounded-2xl px-6 py-5 flex items-start gap-3"
        style={{ background: '#fff', border: `1px dashed ${BERRY}` }}
      >
        <svg className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: BERRY }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
        </svg>
        <div>
          <p className="text-sm leading-relaxed" style={{ color: INK_SOFT }}>
            <span className="font-bold" style={{ color: INK }}>Rather get your own bloods done first?</span>{' '}
            My Bloodwork Guide walks you through how to prepare — what to stop taking and when, fasting, and where
            you need to be in your cycle for your hormone markers to mean anything. Bloods done without that prep
            often can&apos;t be read properly, and you end up paying for them twice.
          </p>
          <p className="text-sm leading-relaxed mt-2" style={{ color: INK_SOFT }}>
            Come to me with bloods from the last 3 months, done that way, and you only pay for the analysis —{' '}
            <span className="font-semibold" style={{ color: INK }}>the &ldquo;previously ordered bloods&rdquo; column above, +$199 instead of +$483.</span>
          </p>
          {BLOODWORK_GUIDE_URL && (
            <a
              href={BLOODWORK_GUIDE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block mt-3 px-5 py-2.5 rounded-full text-xs font-bold transition-opacity hover:opacity-90"
              style={{ background: BERRY, color: '#fff' }}
            >
              Download the Bloodwork Guide
            </a>
          )}
        </div>
      </div>

      {/* Scope of practice — sits with the bloods, where the question
          actually arises, rather than as a footnote nobody scrolls to. */}
      <div className="mt-16 pt-16" style={{ borderTop: '1px solid rgba(33,26,23,0.08)' }}>
        <div
          className="mx-auto rounded-[1.5rem] px-7 py-7 md:px-9"
          style={{ background: '#fff', border: `1px solid ${BERRY}`, maxWidth: 720 }}
        >
          <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: BERRY }}>Scope of practice</p>
          <p className="font-bold text-lg mb-3" style={{ fontFamily: HEAD, color: INK }}>{COACHING_SCOPE.title}</p>
          <p className="text-sm leading-relaxed mb-5" style={{ color: INK_SOFT }}>{COACHING_SCOPE.intro}</p>

          <ul className="space-y-3.5">
            {COACHING_SCOPE.points.map((p) => (
              <li key={p.t} className="flex items-start gap-2.5">
                <svg className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: BERRY }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
                <p className="text-sm leading-relaxed" style={{ color: INK_SOFT }}>
                  <span className="font-bold" style={{ color: INK }}>{p.t}</span>{' '}
                  {p.d}
                </p>
              </li>
            ))}
          </ul>

          <p className="text-sm font-semibold leading-relaxed mt-5 pt-5" style={{ color: INK, borderTop: '1px solid rgba(33,26,23,0.08)' }}>
            {COACHING_SCOPE.close}
          </p>
        </div>
      </div>

      {/* Add-ons */}
      <div className="mt-16 pt-16" style={{ borderTop: '1px solid rgba(33,26,23,0.08)' }}>
        <p className="font-bold text-lg mb-2 text-center" style={{ fontFamily: HEAD }}>Add-ons</p>
        <p className="text-sm text-center mb-8" style={{ color: INK_SOFT }}>Available on any option, whenever you need them.</p>
        <div className="grid md:grid-cols-3 gap-5">
          {COACHING_ADDONS.map((a) => (
            <div key={a.title} className="rounded-2xl p-6" style={{ background: '#fff', border: '1px solid rgba(33,26,23,0.08)' }}>
              <p className="font-bold text-base mb-1" style={{ fontFamily: HEAD }}>{a.title}</p>
              {a.rows ? (
                <div className="mb-3 space-y-1.5">
                  {a.rows.map((r) => (
                    <div key={r.label} className="flex items-baseline gap-2">
                      <span className="font-black whitespace-nowrap" style={{ fontFamily: HEAD, fontSize: '1.25rem', color: INK }}>{r.price}</span>
                      <span className="text-xs" style={{ color: INK_SOFT }}>{r.label}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-baseline gap-2 mb-3 flex-wrap">
                  <span className="font-black" style={{ fontFamily: HEAD, fontSize: '1.5rem', color: INK }}>{a.price}</span>
                  <span className="text-xs" style={{ color: INK_SOFT }}>{a.priceNote}</span>
                </div>
              )}
              <p className="text-xs leading-relaxed" style={{ color: INK_SOFT }}>{a.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* How clients move through support — the one decision that matters */}
      <div className="mt-16 pt-16" style={{ borderTop: '1px solid rgba(33,26,23,0.08)' }}>
        <p className="text-[10px] font-bold uppercase tracking-widest mb-2 text-center" style={{ color: BERRY }}>Behind the scenes</p>
        <p className="font-bold text-lg mb-2 text-center" style={{ fontFamily: HEAD }}>How clients move through support</p>
        <p className="text-sm text-center mb-8" style={{ color: INK_SOFT, maxWidth: 580, marginLeft: 'auto', marginRight: 'auto' }}>
          Every option starts the same: symptom form + food log, my analysis, a 1:1 call, then your plan 2 to 3
          business days later.
        </p>

        <div className="mx-auto rounded-[1.5rem] px-7 py-6 text-center mb-5" style={{ background: '#fff', border: '1px solid rgba(33,26,23,0.08)', maxWidth: 620 }}>
          <p className="font-bold" style={{ fontFamily: HEAD, color: INK }}>{SUPPORT_FLOW.question}</p>
          <p className="text-xs leading-relaxed mt-2" style={{ color: 'rgba(33,26,23,0.45)' }}>{SUPPORT_FLOW.aside}</p>
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          {([['No', SUPPORT_FLOW.no, false], ['Yes', SUPPORT_FLOW.yes, true]] as const).map(([answer, branch, isYes]) => (
            <div
              key={answer}
              className="rounded-2xl p-6 flex flex-col"
              style={isYes ? { background: BERRY_DEEP, color: '#fff' } : { background: '#fff', border: '1px solid rgba(33,26,23,0.08)' }}
            >
              <span
                className="inline-block text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full mb-3 self-start"
                style={isYes ? { background: 'rgba(255,255,255,0.15)', color: '#fff' } : { background: 'rgba(29,158,117,0.1)', color: BERRY }}
              >
                {answer}
              </span>
              <p className="font-bold text-base mb-2" style={{ fontFamily: HEAD }}>{branch.title}</p>
              <p className="text-sm leading-relaxed mb-4 flex-1" style={{ color: isYes ? 'rgba(255,255,255,0.8)' : INK_SOFT }}>{branch.body}</p>
              <p
                className="text-xs leading-relaxed rounded-lg px-3 py-2.5"
                style={{ background: isYes ? 'rgba(255,255,255,0.1)' : 'rgba(29,158,117,0.06)', color: isYes ? 'rgba(255,255,255,0.85)' : INK_SOFT }}
              >
                {branch.then}
              </p>
            </div>
          ))}
        </div>

        <p className="text-xs text-center mt-5" style={{ color: 'rgba(33,26,23,0.45)', maxWidth: 580, marginLeft: 'auto', marginRight: 'auto' }}>
          Bloods are optional on every option: no bloods, previously ordered bloods, or I order your bloods for you.
          The steps stay exactly the same.
        </p>
      </div>

      {/* CTA */}
      <div className="text-center mt-16 pt-16" style={{ borderTop: '1px solid rgba(33,26,23,0.08)' }}>
        <p className="text-sm mb-4" style={{ color: INK_SOFT, maxWidth: 520, marginLeft: 'auto', marginRight: 'auto' }}>
          Every journey starts with a discovery call, where we work out the right level of support together based on your goals — not the other way around.
        </p>
        <InquiryButton defaultService="1:1 Nutrition Coaching" className="inline-block px-7 py-3.5 rounded-full text-sm font-bold text-white hover:opacity-90 transition-opacity" style={{ background: BERRY }}>
          Book a discovery call
        </InquiryButton>
      </div>

      <p className="text-xs leading-relaxed mt-12 mx-auto text-center" style={{ color: 'rgba(33,26,23,0.4)', maxWidth: 620 }}>
        {COACHING_DISCLAIMER}
      </p>
    </div>
  )
}

export function MethodPanel() {
  return (
    <div>
      {/* Hero */}
      <div className="text-center" style={{ maxWidth: 640, marginLeft: 'auto', marginRight: 'auto' }}>
        <h3 style={{ fontFamily: HEAD, fontWeight: 800, fontSize: 'clamp(1.5rem,3.5vw,2.1rem)', lineHeight: 1.2, letterSpacing: '-0.02em', marginBottom: 16 }}>
          It was never a willpower problem.
        </h3>
        <p style={{ color: INK_SOFT, fontWeight: 300 }}>
          Most plans tell you what to eat. Almost none teach you why. The Prokol Method is 91 days of short video lessons that explain how your body actually works, one small habit at a time, all inside the Prokol app. One payment from $249. No subscription, no lock-in, and you keep every lesson and resource after you finish.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 mt-7">
          <a
            href="#pricing"
            className="px-7 py-3.5 rounded-full text-sm font-bold text-white hover:opacity-90 transition-opacity"
            style={{ background: BERRY }}
          >
            Start Week 0
          </a>
          {BROCHURE_URL && (
            <a
              href={BROCHURE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="px-7 py-3.5 rounded-full text-sm font-bold transition-colors"
              style={{ border: '1px solid rgba(33,26,23,0.15)', color: INK }}
            >
              Download the brochure
            </a>
          )}
        </div>
        <p className="text-xs mt-4" style={{ color: 'rgba(33,26,23,0.45)' }}>
          About 35 minutes a week. Want my personal feedback? Add weekly replies.
        </p>
      </div>

      {/* Why nothing has stuck */}
      <div
        className="mt-16 mx-auto rounded-[2rem] px-8 py-8 md:px-12 md:py-9"
        style={{ background: 'rgba(29,158,117,0.08)', border: '1px solid rgba(29,158,117,0.18)', maxWidth: 700 }}
      >
        <p className="font-bold text-lg mb-3" style={{ fontFamily: HEAD }}>You were never taught how your body works</p>
        <p style={{ color: INK, fontWeight: 300, lineHeight: 1.65 }}>
          So the moment life gets busy, you’re tired, or you’re starving at 3pm, the plan breaks and you’re back to guessing. Why do you crave sugar after a bad night’s sleep? Why do you hit a wall halfway through a session? Why are you hungrier at certain times of the month? Once you understand that, you stop relying on willpower. You know what to do, and why. That’s what makes it stick.
        </p>
      </div>

      {/* What you get */}
      <div className="mt-16 pt-16" style={{ borderTop: '1px solid rgba(33,26,23,0.08)' }}>
        <p className="font-bold text-lg mb-8 text-center" style={{ fontFamily: HEAD }}>What you get</p>
        <div className="grid md:grid-cols-3 gap-6 max-w-4xl mx-auto">
          {WHATS_INCLUDED.map((item) => (
            <div key={item.label} className="flex flex-col items-center text-center gap-2">
              <span className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(29,158,117,0.1)', color: BERRY }}>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
                </svg>
              </span>
              <p className="font-bold text-sm" style={{ fontFamily: HEAD, color: INK }}>{item.label}</p>
              <p className="text-xs leading-relaxed" style={{ color: INK_SOFT }}>{item.d}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Your 35 minutes a week */}
      <div className="mt-16 pt-16" style={{ borderTop: '1px solid rgba(33,26,23,0.08)' }}>
        <p className="font-bold text-lg mb-2 text-center" style={{ fontFamily: HEAD }}>Every week: your 35 minutes</p>
        <p className="text-sm text-center mb-8" style={{ color: INK_SOFT }}>That’s the whole commitment. Here’s where it goes.</p>
        <div className="max-w-2xl mx-auto space-y-3">
          {WEEKLY_RHYTHM.map((r) => (
            <div key={r.when} className="rounded-xl p-4 flex items-start gap-4" style={{ background: '#fff', border: '1px solid rgba(33,26,23,0.08)' }}>
              <span
                className="text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full flex-shrink-0"
                style={{ background: 'rgba(29,158,117,0.1)', color: BERRY, minWidth: 86, textAlign: 'center' }}
              >
                {r.when}
              </span>
              <p className="text-sm leading-relaxed" style={{ color: INK_SOFT }}>{r.what}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Your 91-day roadmap */}
      <div className="mt-16 pt-16" style={{ borderTop: '1px solid rgba(33,26,23,0.08)' }}>
        <p className="font-bold text-lg mb-2 text-center" style={{ fontFamily: HEAD }}>Your 91-day roadmap</p>
        <p className="text-sm text-center mb-10" style={{ color: INK_SOFT, maxWidth: 560, marginLeft: 'auto', marginRight: 'auto' }}>
          Not a quick fix. 91 days to understand your body, so your results last. Each topic builds on the last: keep the habit you’ve built, add one more.
        </p>

        <div className="max-w-3xl mx-auto space-y-10">
          {ROADMAP.map((group, i) => (
            <div key={group.month}>
              <div className="flex items-baseline gap-3 mb-4">
                <p className="font-bold text-sm" style={{ fontFamily: HEAD, color: INK }}>
                  Month {i + 1}: {group.month}
                </p>
                <span className="text-xs" style={{ color: 'rgba(33,26,23,0.4)' }}>{group.days}</span>
                <span className="flex-1 h-px" style={{ background: 'rgba(33,26,23,0.1)' }} />
              </div>
              <div className="space-y-3">
                {group.topics.map((t) => (
                  <div key={t.label} className="rounded-xl p-4 flex items-start gap-3" style={{ background: '#fff', border: '1px solid rgba(33,26,23,0.08)' }}>
                    <span
                      className="text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-full flex-shrink-0"
                      style={{ background: 'rgba(29,158,117,0.1)', color: BERRY, minWidth: 66, textAlign: 'center' }}
                    >
                      {t.label}
                    </span>
                    <div>
                      <p className="font-bold text-sm" style={{ fontFamily: HEAD, color: INK }}>{t.title}</p>
                      <p className="text-xs italic mt-1" style={{ color: BERRY }}>{t.hook}</p>
                      <p className="text-xs leading-relaxed mt-1" style={{ color: INK_SOFT }}>{t.d}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="text-center mt-8">
          <a
            href={TOPIC_OVERVIEWS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block px-6 py-3 rounded-full text-sm font-bold transition-colors"
            style={{ border: '1px solid rgba(33,26,23,0.15)', color: INK }}
          >
            Full topic overviews →
          </a>
        </div>
      </div>

      {/* Watch every lesson */}
      <div className="mt-16 pt-16" style={{ borderTop: '1px solid rgba(33,26,23,0.08)' }}>
        <div className="rounded-2xl px-7 py-6 max-w-2xl mx-auto" style={{ background: '#fff', borderLeft: `3px solid ${BERRY}` }}>
          <p className="font-bold text-base mb-2" style={{ fontFamily: HEAD }}>My one ask: watch every lesson</p>
          <p className="text-sm leading-relaxed" style={{ color: INK_SOFT }}>
            The lessons are what change things. That’s where you learn the why. Skip them and it’s just another plan you don’t understand, waiting to stop working. When it gets busy, and it will, don’t stop. Do your minimum day, watch the lesson, and keep going.
          </p>
        </div>
      </div>

      {/* Your check-in writes back — the automated tips, on every package,
          and the personal reply that only Guided adds on top. */}
      <div className="mt-16 pt-16" style={{ borderTop: '1px solid rgba(33,26,23,0.08)' }}>
        <p className="font-bold text-lg mb-2 text-center" style={{ fontFamily: HEAD }}>Your check-in writes back</p>
        <p className="text-sm text-center mb-8" style={{ color: INK_SOFT, maxWidth: 620, marginLeft: 'auto', marginRight: 'auto' }}>
          Every week you fill in a short progress check. It isn&apos;t a form that disappears into a folder — your
          answers are read against the things I&apos;d look for myself, and if something stands out you get a tip
          about it straight away.
        </p>

        <div className="mx-auto mb-8" style={{ maxWidth: 720 }}>
          <p className="text-[10px] font-bold uppercase tracking-widest mb-3 text-center" style={{ color: BERRY }}>
            What it watches for
          </p>
          <div className="flex flex-wrap gap-2 justify-center">
            {METHOD_FLAG_WATCHES.map((w) => (
              <span
                key={w}
                className="text-xs rounded-full px-3 py-1.5"
                style={{ background: '#fff', border: '1px solid rgba(33,26,23,0.1)', color: INK_SOFT }}
              >
                {w}
              </span>
            ))}
          </div>
        </div>

        {/* A real one, so "a tip" isn't abstract. */}
        <div className="mx-auto rounded-2xl px-6 py-5 mb-8" style={{ background: '#fff', borderLeft: `3px solid ${BERRY}`, maxWidth: 620 }}>
          <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: BERRY }}>For example</p>
          <p className="text-sm leading-relaxed" style={{ color: INK_SOFT }}>
            &ldquo;Hi Sarah, thanks for checking in. It looks like this week was a bit harder:{' '}
            {METHOD_TIP_EXAMPLE.reason}. That&apos;s okay, as progress is never a straight line.{' '}
            {METHOD_TIP_EXAMPLE.tip}&rdquo;
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          <div className="rounded-2xl p-6" style={{ background: '#fff', border: '1px solid rgba(33,26,23,0.08)' }}>
            <span className="inline-block text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full mb-3" style={{ background: 'rgba(29,158,117,0.1)', color: BERRY }}>
              Every package
            </span>
            <p className="font-bold text-base mb-2" style={{ fontFamily: HEAD }}>An automatic tip, same week</p>
            <p className="text-sm leading-relaxed" style={{ color: INK_SOFT }}>
              Self-guided and Guided both get this. Nothing to ask for and nothing to wait on — if something in your
              answers stands out, the tip lands in your app with your check-in.
            </p>
          </div>
          <div className="rounded-2xl p-6" style={{ background: BERRY_DEEP, color: '#fff' }}>
            <span className="inline-block text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full mb-3" style={{ background: 'rgba(255,255,255,0.15)', color: '#fff' }}>
              Guided only
            </span>
            <p className="font-bold text-base mb-2" style={{ fontFamily: HEAD }}>And then a reply from me</p>
            <p className="text-sm leading-relaxed" style={{ color: 'rgba(255,255,255,0.8)' }}>
              On top of the tip, I read your check-in myself and write back — every week, for all 91 days. A tip can
              tell you stress was high; only I can tell you what to do about it given everything else going on in
              your week.
            </p>
          </div>
        </div>
      </div>

      {/* FAQ */}
      <div className="max-w-3xl mx-auto mt-16 pt-16" style={{ borderTop: '1px solid rgba(33,26,23,0.08)' }}>
        <p className="font-bold text-lg mb-4 text-center" style={{ fontFamily: HEAD }}>Questions</p>
        <div className="space-y-3">
          {EDUCATION_FAQS.map((f) => (
            <details key={f.q} className="group rounded-xl bg-white px-5 py-4" style={{ border: '1px solid rgba(33,26,23,0.08)' }}>
              <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden flex items-center justify-between gap-3 font-semibold text-sm" style={{ color: INK }}>
                {f.q}
                <svg className="w-4 h-4 flex-shrink-0 transition-transform group-open:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </summary>
              <p className="text-sm leading-relaxed mt-3" style={{ color: INK_SOFT }}>{f.a}</p>
            </details>
          ))}
        </div>
      </div>

      {/* Choose your training + pricing — support crossed with training.
          scroll-mt keeps the heading clear of the sticky header when
          someone jumps here from "Start Week 0".

          There used to be a "Your options" pair of cards above this, one
          per support level. They listed the same six things the bubble
          below now lists, so a buyer read the full contents of the course
          three times before reaching a price. The cards are gone; what
          was only on them — the detail of what a Guided reply covers —
          moved onto the Guided row of the matrix. */}
      <div id="pricing" className="mt-16 pt-16 scroll-mt-24" style={{ borderTop: '1px solid rgba(33,26,23,0.08)' }}>
        <p className="text-[10px] font-bold uppercase tracking-widest mb-2 text-center" style={{ color: BERRY }}>Choose your training + pricing</p>
        <p className="font-bold text-lg mb-2 text-center" style={{ fontFamily: HEAD }}>Your pricing</p>
        <p className="text-sm text-center mb-8" style={{ color: INK_SOFT, maxWidth: 580, marginLeft: 'auto', marginRight: 'auto' }}>
          Pick your support (rows), then whether you&apos;d like training alongside it (columns). One payment, 91
          days, no subscription.
        </p>

        {/* The baseline, said once. Everything below it is the same program
            — the rows differ only on whether I reply to your week. */}
        <div
          className="mx-auto rounded-[1.5rem] px-7 py-6 mb-8"
          style={{ background: 'rgba(29,158,117,0.08)', border: '1px solid rgba(29,158,117,0.18)', maxWidth: 720 }}
        >
          <p className="text-[10px] font-bold uppercase tracking-widest mb-3 text-center" style={{ color: BERRY }}>
            Every package includes
          </p>
          <ul className="grid sm:grid-cols-2 gap-x-6 gap-y-2">
            {METHOD_INCLUDED.map((item) => (
              <li key={item} className="flex items-start gap-2 text-sm" style={{ color: INK }}>
                <svg className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: BERRY }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
                {item}
              </li>
            ))}
          </ul>
          <p className="text-xs text-center mt-4" style={{ color: 'rgba(33,26,23,0.5)' }}>
            The only difference between the two rows below is whether I read your week and write back.
          </p>
        </div>

        <div className="-mx-6 px-6 overflow-x-auto">
          <table className="w-full text-left" style={{ minWidth: 680, borderCollapse: 'separate', borderSpacing: 0 }}>
            <thead>
              <tr>
                <th className="p-3 align-bottom" style={{ width: '30%' }}>
                  <span className="text-xs font-bold" style={{ fontFamily: HEAD, color: INK_SOFT }}>
                    Would you like training alongside it?
                  </span>
                </th>
                {TRAINING_OPTIONS.map((o) => (
                  <th key={o.title} className="p-3 align-top" style={{ width: '35%' }}>
                    <p className="text-xs font-bold mb-2" style={{ fontFamily: HEAD, color: INK }}>{o.title}</p>
                    <p className="text-xs font-normal leading-relaxed" style={{ color: INK_SOFT }}>{o.desc}</p>
                    {o.detail && (
                      <p className="text-xs font-normal leading-relaxed mt-1" style={{ color: 'rgba(33,26,23,0.45)' }}>({o.detail})</p>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {METHOD_MATRIX.map((row) => (
                <tr key={row.label}>
                  <th
                    className="p-3 align-middle"
                    style={{ borderTop: '1px solid rgba(33,26,23,0.08)' }}
                  >
                    <p className="text-sm font-bold mb-1.5" style={{ fontFamily: HEAD, color: row.highlight ? BERRY_DEEP : INK }}>
                      {row.label}
                    </p>
                    {/* The one thing that separates the rows, said on the row
                        itself — the prices alone never showed it. */}
                    <span className="flex items-start gap-1.5 text-xs font-normal leading-relaxed" style={{ color: row.replies ? BERRY_DEEP : 'rgba(33,26,23,0.45)' }}>
                      {row.replies ? (
                        <svg className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                        </svg>
                      ) : (
                        <svg className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      )}
                      {row.repliesNote}
                    </span>
                  </th>
                  {row.cells.map((cell, i) => (
                    <td
                      key={TRAINING_OPTIONS[i].title}
                      className="p-3 align-middle"
                      style={{
                        borderTop: '1px solid rgba(33,26,23,0.08)',
                        background: row.highlight ? 'rgba(29,158,117,0.05)' : undefined,
                      }}
                    >
                      <div className="flex items-baseline gap-2 flex-wrap mb-2">
                        <span className="font-black" style={{ fontFamily: HEAD, fontSize: '1.5rem', color: row.highlight ? BERRY_DEEP : INK }}>
                          {cell.price}
                        </span>
                        <span className="text-xs" style={{ color: 'rgba(33,26,23,0.45)' }}>{cell.weekly}</span>
                      </div>
                      {/* Straight to sign-up and payment. The code identifies
                          the package, which decides the price, the autoflows
                          the buyer is enrolled in, and the tag that lands on
                          their record. */}
                      <Link
                        href={`/org/join/${cell.joinCode}`}
                        className="inline-block px-5 py-2.5 rounded-full text-xs font-bold transition-opacity hover:opacity-90"
                        style={row.highlight ? { background: BERRY_DEEP, color: '#fff' } : { background: BERRY, color: '#fff' }}
                      >
                        Start {row.label}{i === 1 ? ' + Training' : ''}
                      </Link>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="text-xs text-center mt-5" style={{ color: 'rgba(33,26,23,0.45)', maxWidth: 580, marginLeft: 'auto', marginRight: 'auto' }}>
          Not sure which fits? Start Self-guided and get in touch any time — you won&apos;t be stuck with the wrong one.
        </p>
      </div>

      {/* Closing banner */}
      <div className="rounded-[2rem] px-8 py-12 mt-16 text-center" style={{ background: BERRY_DEEP }}>
        <h3 style={{ fontFamily: HEAD, fontWeight: 800, fontSize: 'clamp(1.5rem,3.5vw,2.1rem)', color: '#fff', marginBottom: 10 }}>
          Stop starting over.
        </h3>
        <p className="mb-8" style={{ color: 'rgba(255,255,255,0.78)', fontWeight: 300 }}>
          Learn how your body works, once, properly.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <a
            href="#pricing"
            className="px-7 py-3.5 rounded-full text-sm font-bold transition-opacity hover:opacity-90"
            style={{ background: '#fff', color: BERRY_DEEP }}
          >
            Start Week 0
          </a>
          {BROCHURE_URL && (
            <a
              href={BROCHURE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="px-7 py-3.5 rounded-full text-sm font-bold transition-colors"
              style={{ border: '1px solid rgba(255,255,255,0.35)', color: '#fff' }}
            >
              Download the brochure
            </a>
          )}
        </div>
      </div>

      <p className="text-xs text-center mt-8" style={{ color: 'rgba(33,26,23,0.4)' }}>
        The Prokol Method is for education only, not medical advice — check with your GP for anything medical. Want support built entirely around you instead?{' '}
        <Link href="/work-with-me/coaching" className="font-semibold underline" style={{ color: BERRY }}>
          Explore 1:1 coaching
        </Link>
      </p>
    </div>
  )
}

export function GymsPanel() {
  return (
    <div>
      {/* G1. Hero */}
      <div className="text-center" style={{ maxWidth: 660, marginLeft: 'auto', marginRight: 'auto' }}>
        <p className="text-xs font-bold uppercase tracking-widest mb-4" style={{ color: BERRY }}>For gym owners</p>
        <h3 style={{ fontFamily: HEAD, fontWeight: 800, fontSize: 'clamp(1.5rem,3.5vw,2.1rem)', lineHeight: 1.2, letterSpacing: '-0.02em', marginBottom: 16 }}>
          When members stop feeling the benefit, they leave.
        </h3>
        <p style={{ color: INK_SOFT, fontWeight: 300 }}>
          It’s not your training. Results are mostly made in the 23 hours they’re not in your gym. The Prokol Method gives every member a nutritionist on hand, all year, inside your gym’s own branded app. One flat monthly fee, no extra cost to members.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 mt-7">
          <InquiryButton
            defaultService="Gym & Studio Partnerships"
            className="px-7 py-3.5 rounded-full text-sm font-bold text-white hover:opacity-90 transition-opacity"
            style={{ background: BERRY }}
          >
            Book a call
          </InquiryButton>
          {GYM_BROCHURE_URL && (
            <a
              href={GYM_BROCHURE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="px-7 py-3.5 rounded-full text-sm font-bold transition-colors"
              style={{ border: '1px solid rgba(33,26,23,0.15)', color: INK }}
            >
              Download the gym brochure
            </a>
          )}
        </div>
      </div>

      {/* G2. Sound familiar? */}
      <div className="mt-16 pt-16" style={{ borderTop: '1px solid rgba(33,26,23,0.08)' }}>
        <p className="font-bold text-lg mb-2 text-center" style={{ fontFamily: HEAD }}>Sound familiar?</p>
        <p className="text-sm text-center mb-8" style={{ color: INK_SOFT }}>You’re not doing anything wrong. You’re just fixing the wrong thing.</p>
        <div className="grid md:grid-cols-2 gap-5 max-w-3xl mx-auto">
          {GYM_PROBLEM.map((c) => (
            <div
              key={c.t}
              className="rounded-2xl p-6"
              style={'highlight' in c && c.highlight
                ? { background: BERRY_DEEP, color: '#fff' }
                : { background: '#fff', border: '1px solid rgba(33,26,23,0.08)' }}
            >
              <p className="font-bold text-sm mb-2" style={{ fontFamily: HEAD, color: 'highlight' in c && c.highlight ? '#fff' : INK }}>{c.t}</p>
              <p className="text-xs leading-relaxed" style={{ color: 'highlight' in c && c.highlight ? 'rgba(255,255,255,0.8)' : INK_SOFT }}>{c.d}</p>
            </div>
          ))}
        </div>
      </div>

      {/* G3. The fix */}
      <div className="mt-16 pt-16" style={{ borderTop: '1px solid rgba(33,26,23,0.08)' }}>
        <div className="text-center mb-8" style={{ maxWidth: 660, marginLeft: 'auto', marginRight: 'auto' }}>
          <p className="font-bold text-lg mb-3" style={{ fontFamily: HEAD }}>It was never a willpower problem</p>
          <p className="text-sm leading-relaxed" style={{ color: INK_SOFT }}>
            Most members were never taught how their body works. So the moment life gets busy, they’re tired or they’re starving at 3pm, the plan breaks and they’re back to guessing. Once they understand the why, they stop relying on willpower. They know what to do, and why. That’s what makes it stick.
          </p>
        </div>
        <div className="grid md:grid-cols-2 gap-5 max-w-3xl mx-auto">
          {GYM_FIX_CARDS.map((c) => (
            <div key={c.t} className="rounded-2xl p-6" style={{ background: 'rgba(29,158,117,0.08)', border: '1px solid rgba(29,158,117,0.18)' }}>
              <p className="font-bold text-sm mb-2" style={{ fontFamily: HEAD, color: INK }}>{c.t}</p>
              <p className="text-xs leading-relaxed" style={{ color: INK_SOFT }}>{c.d}</p>
            </div>
          ))}
        </div>
      </div>

      {/* G4. What every member gets */}
      <div className="mt-16 pt-16" style={{ borderTop: '1px solid rgba(33,26,23,0.08)' }}>
        <p className="font-bold text-lg mb-6 text-center" style={{ fontFamily: HEAD }}>What every member gets</p>

        <div
          className="text-center mx-auto rounded-[2rem] px-8 py-8 md:px-12 md:py-9"
          style={{ background: 'rgba(29,158,117,0.08)', border: '1px solid rgba(29,158,117,0.18)', maxWidth: 700 }}
        >
          <p style={{ color: INK, fontWeight: 300, fontSize: '1.05rem', lineHeight: 1.6 }}>
            A nutritionist on hand for every member, all year, inside your gym’s own branded app. Their plan, their macros and someone to ask, for as long as they’re a member. Plus 25 short video lessons and 24 guides that teach them the why, one small habit at a time. One flat monthly fee covers everyone, every flag is seen, and it takes zero extra time from your trainers.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-4 mt-10 max-w-2xl mx-auto">
          {GYM_STATS.map((s) => (
            <div key={s.label} className="rounded-2xl text-center py-7 px-3" style={{ background: '#fff', border: '1px solid rgba(33,26,23,0.08)' }}>
              <p className="font-black" style={{ fontFamily: HEAD, fontSize: '2.25rem', lineHeight: 1, color: BERRY }}>{s.n}</p>
              <p className="text-sm mt-2" style={{ color: INK_SOFT }}>{s.label}</p>
            </div>
          ))}
        </div>

        <div className="grid md:grid-cols-2 gap-3 mt-10 max-w-3xl mx-auto">
          {GYM_MEMBER_FEATURES.map((f) => (
            <div key={f.t} className="rounded-xl p-4" style={{ background: '#fff', border: '1px solid rgba(33,26,23,0.08)' }}>
              <p className="font-bold text-sm" style={{ fontFamily: HEAD, color: INK }}>{f.t}</p>
              <p className="text-xs leading-relaxed mt-0.5" style={{ color: INK_SOFT }}>{f.d}</p>
            </div>
          ))}
        </div>

        <div className="text-center mt-8">
          <a
            href={TOPIC_OVERVIEWS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block px-6 py-3 rounded-full text-sm font-bold transition-colors"
            style={{ border: '1px solid rgba(33,26,23,0.15)', color: INK }}
          >
            Full topic overviews →
          </a>
        </div>
      </div>

      {/* G5. What your gym gets */}
      <div className="mt-16 pt-16" style={{ borderTop: '1px solid rgba(33,26,23,0.08)' }}>
        <p className="font-bold text-lg mb-8 text-center" style={{ fontFamily: HEAD }}>What your gym gets</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {GYM_WHATS_INCLUDED.map((item) => (
            <div key={item.label} className="flex flex-col items-center text-center gap-2">
              <span className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(29,158,117,0.1)', color: BERRY }}>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.d} />
                </svg>
              </span>
              <p className="text-xs leading-relaxed" style={{ color: INK_SOFT }}>{item.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* G6. Safety flags */}
      <div className="mt-16 pt-16" style={{ borderTop: '1px solid rgba(33,26,23,0.08)' }}>
        <p className="font-bold text-lg mb-2 text-center" style={{ fontFamily: HEAD }}>41 built-in flags across the progress reviews</p>
        <p className="text-sm text-center mb-8" style={{ color: INK_SOFT, maxWidth: 560, marginLeft: 'auto', marginRight: 'auto' }}>
          Every progress check is screened against 41 built-in flags, so nothing slips through. I see every one.
        </p>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-5 max-w-3xl mx-auto">
          {GYM_FLAG_CATEGORIES.map((c) => (
            <div key={c.n} className="rounded-xl p-4" style={{ background: '#fff', border: '1px solid rgba(33,26,23,0.08)' }}>
              <p className="font-bold text-sm mb-1" style={{ fontFamily: HEAD, color: INK }}>{c.t}</p>
              <p className="text-xs leading-relaxed" style={{ color: INK_SOFT }}>{c.d}</p>
            </div>
          ))}
        </div>

        <div className="grid md:grid-cols-3 gap-5 mt-8 max-w-3xl mx-auto">
          {GYM_FLAG_HANDLING.map((h) => (
            <div key={h.t}>
              <p className="text-[10px] font-bold uppercase tracking-widest mb-1.5" style={{ color: BERRY }}>{h.t}</p>
              <p className="text-xs leading-relaxed" style={{ color: INK_SOFT }}>{h.d}</p>
            </div>
          ))}
        </div>
      </div>

      {/* G7. How it works */}
      <div className="mt-16 pt-16" style={{ borderTop: '1px solid rgba(33,26,23,0.08)' }}>
        <p className="font-bold text-lg mb-8 text-center" style={{ fontFamily: HEAD }}>How it works</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {GYM_HOW_IT_WORKS.map((step) => (
            <div key={step.n}>
              <p className="text-xs font-bold tracking-widest mb-2" style={{ color: BERRY }}>{step.n}</p>
              <p className="font-bold mb-2" style={{ fontFamily: HEAD }}>{step.t}</p>
              <p className="text-sm leading-relaxed" style={{ color: INK_SOFT }}>{step.d}</p>
            </div>
          ))}
        </div>
      </div>

      {/* G8. Pricing */}
      <div className="mt-16 pt-16" style={{ borderTop: '1px solid rgba(33,26,23,0.08)' }}>
        <p className="font-bold text-lg mb-2 text-center" style={{ fontFamily: HEAD }}>One set price for your gym</p>
        <p className="text-sm text-center mb-8" style={{ color: INK_SOFT, maxWidth: 560, marginLeft: 'auto', marginRight: 'auto' }}>
          Every member included. Then add Personal Replies if you want me answering every member myself.
        </p>

        <div className="grid md:grid-cols-2 gap-5">
          {GYM_TIERS.map((t) => (
            <div
              key={t.title}
              className="rounded-2xl p-7 flex flex-col"
              style={t.highlight ? { background: BERRY_DEEP, color: '#fff' } : { background: '#fff', border: '1px solid rgba(33,26,23,0.08)' }}
            >
              <span
                className="inline-block text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full mb-4 self-start"
                style={t.highlight ? { background: 'rgba(255,255,255,0.15)', color: '#fff' } : { background: 'rgba(29,158,117,0.1)', color: BERRY }}
              >
                {t.tag}
              </span>
              <p className="font-bold text-lg" style={{ fontFamily: HEAD }}>{t.title}</p>
              <p className="text-sm font-normal mb-4" style={{ color: t.highlight ? 'rgba(255,255,255,0.8)' : INK_SOFT }}>{t.subtitle}</p>

              <div className="mb-4">
                <p className="text-[10px] font-bold uppercase tracking-widest mb-1.5" style={{ color: t.highlight ? 'rgba(255,255,255,0.85)' : BERRY }}>
                  {t.priceLabel}
                </p>
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="font-black" style={{ fontFamily: HEAD, fontSize: '2rem', lineHeight: 1, color: t.highlight ? '#fff' : INK }}>{t.price}</span>
                  <span className="text-xs" style={{ color: t.highlight ? 'rgba(255,255,255,0.75)' : INK_SOFT }}>{t.priceNote}</span>
                </div>
                <p className="text-xs mt-1.5" style={{ color: t.highlight ? 'rgba(255,255,255,0.55)' : 'rgba(33,26,23,0.4)' }}>{t.priceWeekly}</p>
              </div>

              <p className="text-sm leading-relaxed mb-4" style={{ color: t.highlight ? 'rgba(255,255,255,0.8)' : INK_SOFT }}>{t.desc}</p>
              <ul className="space-y-1.5 mb-5 flex-1">
                {t.points.map((p) => (
                  <li key={p} className="flex items-start gap-2 text-xs" style={{ color: t.highlight ? 'rgba(255,255,255,0.75)' : INK_SOFT }}>
                    <span className="mt-1 w-1 h-1 rounded-full flex-shrink-0" style={{ background: t.highlight ? 'rgba(255,255,255,0.6)' : BERRY }} />
                    {p}
                  </li>
                ))}
              </ul>
              <InquiryButton
                defaultService={t.service}
                className="block w-full text-center px-5 py-3 rounded-full text-sm font-bold transition-opacity hover:opacity-90"
                style={t.highlight ? { background: '#fff', color: BERRY_DEEP } : { background: BERRY, color: '#fff' }}
              >
                {t.button}
              </InquiryButton>
            </div>
          ))}
        </div>

        <p className="text-xs text-center mt-5" style={{ color: 'rgba(33,26,23,0.45)' }}>
          One-off onboarding, then monthly from day one with 30 days’ notice. Over 150 members: +$2 each (+$4 with Personal Replies). AUD ex GST.
        </p>
      </div>

      {/* Member add-ons */}
      <div className="mt-16 pt-16" style={{ borderTop: '1px solid rgba(33,26,23,0.08)' }}>
        <p className="font-bold text-lg mb-2 text-center" style={{ fontFamily: HEAD }}>Member add-ons</p>
        <p className="text-sm text-center mb-8" style={{ color: INK_SOFT }}>Optional extras on top, for members who want more.</p>
        <div className="grid md:grid-cols-2 gap-5 max-w-3xl mx-auto">
          {GYM_ADDONS.map((a) => (
            <div key={a.title} className="rounded-2xl p-6" style={{ background: '#fff', border: '1px solid rgba(33,26,23,0.08)' }}>
              <p className="font-bold text-base mb-1" style={{ fontFamily: HEAD }}>{a.title}</p>
              <div className="flex items-baseline gap-2 mb-3 flex-wrap">
                <span className="font-black" style={{ fontFamily: HEAD, fontSize: '1.5rem', color: INK }}>{a.price}</span>
                <span className="text-xs" style={{ color: INK_SOFT }}>{a.priceNote}</span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: INK_SOFT }}>{a.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* G9. FAQ */}
      <div className="max-w-3xl mx-auto mt-16 pt-16" style={{ borderTop: '1px solid rgba(33,26,23,0.08)' }}>
        <p className="font-bold text-lg mb-4 text-center" style={{ fontFamily: HEAD }}>Questions</p>
        <div className="space-y-3">
          {GYM_FAQS.map((f) => (
            <details key={f.q} className="group rounded-xl bg-white px-5 py-4" style={{ border: '1px solid rgba(33,26,23,0.08)' }}>
              <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden flex items-center justify-between gap-3 font-semibold text-sm" style={{ color: INK }}>
                {f.q}
                <svg className="w-4 h-4 flex-shrink-0 transition-transform group-open:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </summary>
              <p className="text-sm leading-relaxed mt-3" style={{ color: INK_SOFT }}>{f.a}</p>
            </details>
          ))}
        </div>
      </div>

      {/* G10. Closing banner */}
      <div className="rounded-[2rem] px-8 py-12 mt-16 text-center" style={{ background: BERRY_DEEP }}>
        <h3 style={{ fontFamily: HEAD, fontWeight: 800, fontSize: 'clamp(1.5rem,3.5vw,2.1rem)', color: '#fff', marginBottom: 10 }}>
          Stop chasing sign-ups just to stand still.
        </h3>
        <p className="mb-8" style={{ color: 'rgba(255,255,255,0.78)', fontWeight: 300 }}>
          Give every member a nutritionist, and a reason to stay.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <InquiryButton
            defaultService="Gym & Studio Partnerships"
            className="px-7 py-3.5 rounded-full text-sm font-bold transition-opacity hover:opacity-90"
            style={{ background: '#fff', color: BERRY_DEEP }}
          >
            Book a call
          </InquiryButton>
          {GYM_BROCHURE_URL && (
            <a
              href={GYM_BROCHURE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="px-7 py-3.5 rounded-full text-sm font-bold transition-colors"
              style={{ border: '1px solid rgba(255,255,255,0.35)', color: '#fff' }}
            >
              Download the gym brochure
            </a>
          )}
        </div>
      </div>

      <p className="text-xs text-center mt-8" style={{ color: 'rgba(33,26,23,0.4)' }}>
        Education only, not medical advice. Anything medical goes to a GP.
      </p>
    </div>
  )
}

export function SimplePanel({ service }: { service: Exclude<ServiceKey, 'coaching' | 'education' | 'gyms'> }) {
  const panel = SIMPLE_PANELS[service]
  const label = SERVICES.find((s) => s.key === service)!.label
  return (
    <div>
      <div className="rounded-2xl p-8 bg-white max-w-3xl mx-auto" style={{ border: '1px solid rgba(33,26,23,0.08)' }}>
        <div className="flex items-start gap-5">
          <span className="text-3xl flex-shrink-0">{panel.icon}</span>
          <div>
            <div className="flex items-center gap-2.5 mb-2 flex-wrap">
              <p className="font-bold text-xl" style={{ fontFamily: HEAD }}>{label}</p>
              {panel.badge && (
                <span className="text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full" style={{ background: 'rgba(29,158,117,0.1)', color: 'var(--nc-primary)' }}>
                  {panel.badge}
                </span>
              )}
            </div>
            <p className="text-sm leading-relaxed" style={{ color: INK_SOFT }}>{panel.desc}</p>
          </div>
        </div>
      </div>

      <div className="text-center mt-12">
        <InquiryButton defaultService={label} className="inline-block px-7 py-3.5 rounded-full text-sm font-bold text-white hover:opacity-90 transition-opacity" style={{ background: BERRY }}>
          Get in touch
        </InquiryButton>
      </div>

      {panel.note && (
        <p className="text-xs leading-relaxed mt-12 mx-auto text-center" style={{ color: 'rgba(33,26,23,0.4)', maxWidth: 620 }}>
          {panel.note}
        </p>
      )}
    </div>
  )
}
