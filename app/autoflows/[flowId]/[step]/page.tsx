'use client'

import { useState, useEffect, useMemo, use } from 'react'
import TargetCalculatorWidget, { type TargetCalcData } from './TargetCalculatorWidget'
import { PATH_KEYS, PATH_LABELS, type PathKey } from '@/lib/autoflowPaths'

type QuestionType = 'text' | 'textarea' | 'number' | 'scale' | 'yesno' | 'radio' | 'choice' | 'dropdown' | 'file_upload' | 'signature' | 'note' | 'section'

type Question = {
  id: string
  type: QuestionType
  label: string
  required: boolean
  description?: string
  options?: string[]
}

type Resource = {
  id: string
  name: string
  description: string | null
  type: 'link' | 'video' | 'pdf' | 'document' | 'image'
  url: string | null
}

type Task = {
  id: string
  label: string
  // Set by the coach on tasks that won't apply to everyone ("if you have
  // a cycle", "optional weigh-ins"). Those still show, but they don't
  // hold the step shut — see `outstandingTasks`.
  optional?: boolean
  link_type?: 'resource' | 'form' | 'url' | null
  link_url?: string | null
  link_label?: string | null
}

type StepData = {
  flow_id: string
  flow_name: string
  selected_path: PathKey | null
  step_number: number
  total_steps: number
  type: string
  title: string
  description: string | null
  core_questions: Question[]
  questions: Question[]
  resources: Resource[]
  tasks: Task[]
  linked_form: { id: string; title: string } | null
  protocol_section: { title: string; content: string } | null
  habit: { name: string; icon: string; unit: string; target: number } | null
  target_calc: TargetCalcData | null
  existing_submission: { id: string; answers: Record<string, string>; submitted_at: string } | null
  next_step_available: boolean
}

type LockedData = {
  locked: true
  reason: 'not_yet' | 'complete_previous_step'
  available_from?: string
  required_step?: number
}

const RESOURCE_TYPE_META: Record<string, { icon: string; label: string; color: string }> = {
  link:     { icon: '🔗', label: 'Link',     color: 'bg-blue-50 border-blue-200 text-blue-800' },
  video:    { icon: '🎬', label: 'Video',    color: 'bg-teal-50 border-teal-200 text-teal-800' },
  pdf:      { icon: '📄', label: 'PDF',      color: 'bg-red-50 border-red-200 text-red-800' },
  document: { icon: '📝', label: 'Document', color: 'bg-gray-50 border-gray-200 text-gray-800' },
  image:    { icon: '🖼️', label: 'Image',    color: 'bg-gray-50 border-gray-200 text-gray-800' },
}

// Converts a Loom share link to its embeddable form; returns null for any
// other video URL (an uploaded file), which renders as a plain <video> tag.
function loomEmbedUrl(url: string): string | null {
  const match = url.match(/loom\.com\/share\/([a-zA-Z0-9]+)/)
  if (match) return `https://www.loom.com/embed/${match[1]}`
  if (url.includes('loom.com/embed/')) return url
  return null
}

function ScaleInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex items-center gap-2 flex-wrap">
      {Array.from({ length: 10 }, (_, i) => String(i + 1)).map(n => (
        <button
          key={n}
          onClick={() => onChange(n)}
          className={`w-9 h-9 rounded-lg text-sm font-semibold border transition-colors ${value === n ? 'bg-gray-900 text-white border-gray-900' : 'border-gray-200 text-gray-600 hover:border-gray-400'}`}
        >
          {n}
        </button>
      ))}
    </div>
  )
}

function QuestionInput({
  q,
  value,
  onChange,
}: {
  q: Question
  value: string
  onChange: (v: string) => void
}) {
  if (q.type === 'textarea') {
    return (
      <textarea
        value={value}
        onChange={e => onChange(e.target.value)}
        rows={4}
        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none resize-none"
      />
    )
  }
  if (q.type === 'scale') {
    return <ScaleInput value={value} onChange={onChange} />
  }
  if (q.type === 'yesno') {
    return (
      <div className="flex gap-2">
        {['Yes', 'No'].map(opt => (
          <button
            key={opt}
            onClick={() => onChange(opt)}
            className={`px-5 py-2 rounded-xl text-sm font-medium border transition-colors ${value === opt ? 'bg-gray-900 text-white border-gray-900' : 'border-gray-200 text-gray-600 hover:border-gray-400'}`}
          >
            {opt}
          </button>
        ))}
      </div>
    )
  }
  if (q.type === 'number') {
    return (
      <input
        type="number"
        value={value}
        onChange={e => onChange(e.target.value)}
        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
      />
    )
  }
  if (q.type === 'radio') {
    return (
      <div className="space-y-2">
        {(q.options ?? []).map(opt => (
          <button
            key={opt}
            onClick={() => onChange(opt)}
            className={`w-full text-left px-3 py-2 rounded-xl text-sm border transition-colors flex items-center gap-2 ${value === opt ? 'bg-gray-900 text-white border-gray-900' : 'border-gray-200 text-gray-700 hover:border-gray-400'}`}
          >
            <span className={`w-4 h-4 rounded-full border-2 flex-shrink-0 ${value === opt ? 'border-white bg-white' : 'border-gray-400'}`}>
              {value === opt && <span className="block w-2 h-2 rounded-full bg-gray-900 m-auto" />}
            </span>
            {opt}
          </button>
        ))}
      </div>
    )
  }
  if (q.type === 'choice') {
    return (
      <div className="flex flex-col gap-1.5">
        {(q.options ?? []).map(opt => (
          <button
            key={opt}
            onClick={() => onChange(opt)}
            className={`text-left px-3 py-2 rounded-xl text-sm border transition-colors ${value === opt ? 'bg-gray-900 text-white border-gray-900' : 'border-gray-200 text-gray-700 hover:border-gray-400'}`}
          >
            {opt}
          </button>
        ))}
      </div>
    )
  }
  if (q.type === 'dropdown') {
    return (
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none bg-white"
      >
        <option value="">Select an option…</option>
        {(q.options ?? []).map(opt => (
          <option key={opt} value={opt}>{opt}</option>
        ))}
      </select>
    )
  }
  if (q.type === 'file_upload') {
    return (
      <input
        type="file"
        onChange={e => { const f = e.target.files?.[0]; if (f) onChange(f.name) }}
        className="w-full text-sm text-gray-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-gray-100 file:text-gray-700 hover:file:bg-gray-200 cursor-pointer"
      />
    )
  }
  if (q.type === 'signature') {
    return (
      <div className="border border-gray-200 rounded-xl px-3 py-6 text-center text-sm text-gray-400">
        Signature capture not available in autoflow steps — use the Forms builder for signatures.
      </div>
    )
  }
  return (
    <input
      type="text"
      value={value}
      onChange={e => onChange(e.target.value)}
      className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
    />
  )
}

export default function AutoflowStepPage({ params }: { params: Promise<{ flowId: string; step: string }> }) {
  const { flowId, step } = use(params)

  const [data, setData] = useState<StepData | null>(null)
  const [locked, setLocked] = useState<LockedData | null>(null)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [checkedTasks, setCheckedTasks] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isDirty, setIsDirty] = useState(false)
  const [pathSaving, setPathSaving] = useState(false)

  async function changePath(path: PathKey) {
    if (!data || path === data.selected_path) return
    setPathSaving(true)
    const res = await fetch(`/api/client/autoflows/${flowId}/path`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path }),
    })
    if (res.ok) setData(d => d ? { ...d, selected_path: path } : d)
    setPathSaving(false)
  }

  // Warn on tab close / refresh when there are unsaved changes
  useEffect(() => {
    if (!isDirty) return
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [isDirty])

  useEffect(() => {
    fetch(`/api/client/autoflows/${flowId}/${step}`)
      .then(async r => {
        const d = await r.json()
        if (r.status === 403 && d.locked) { setLocked(d); return }
        if (d.error) { setError(d.error); return }
        setData(d)
        if (d.existing_submission) {
          const saved = d.existing_submission.answers ?? {}
          setAnswers(saved)
          // Restore checked tasks from saved answers
          const checked = new Set<string>()
          for (const [k, v] of Object.entries(saved)) {
            if (k.startsWith('task_') && v === 'done') checked.add(k.slice(5))
          }
          setCheckedTasks(checked)
        }
      })
      .finally(() => setLoading(false))
  }, [flowId, step])

  function setAnswer(id: string, value: string) {
    setAnswers(prev => ({ ...prev, [id]: value }))
    setIsDirty(true)
  }

  function toggleTask(id: string, checked: boolean) {
    setCheckedTasks(prev => {
      const next = new Set(prev)
      if (checked) next.add(id); else next.delete(id)
      return next
    })
    setIsDirty(true)
  }

  // Required tasks still waiting to be ticked. Gates the submit button
  // and names the count under it, so the rule is visible before someone
  // hits a wall rather than only after.
  const outstandingTasks = useMemo(
    () => (data?.tasks ?? []).filter(t => !t.optional && !checkedTasks.has(t.id)),
    [data?.tasks, checkedTasks],
  )

  function confirmLeave(href: string) {
    if (!isDirty || confirm('You have unsaved answers. Leave without submitting?')) {
      window.location.href = href
    }
  }

  async function submit() {
    if (!data) return
    const allQuestions = [...data.core_questions, ...data.questions]
    const NON_ANSWERABLE = new Set(['note', 'section', 'file_upload', 'signature'])
    const missing = allQuestions.filter(q => !NON_ANSWERABLE.has(q.type) && q.required && !answers[q.id]?.trim())
    if (missing.length > 0) {
      setError(`Please answer all required questions (${missing.length} remaining).`)
      return
    }
    // Tasks are the work of the step, not a checklist to breeze past —
    // a step used to submit happily with every box unticked. Optional
    // tasks are excluded, since a client they don't apply to could
    // never truthfully tick them and would be stuck here forever.
    if (outstandingTasks.length > 0) {
      setError(
        outstandingTasks.length === 1
          ? 'One task is still unticked — tick it off once you’ve done it.'
          : `${outstandingTasks.length} tasks are still unticked — tick them off once you’ve done them.`,
      )
      return
    }
    setError(null)
    setSubmitting(true)
    // Merge task completion into answers
    const taskAnswers: Record<string, string> = {}
    for (const task of (data.tasks ?? [])) {
      taskAnswers[`task_${task.id}`] = checkedTasks.has(task.id) ? 'done' : 'skipped'
    }
    const res = await fetch(`/api/client/autoflows/${flowId}/${step}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answers: { ...answers, ...taskAnswers } }),
    })
    setSubmitting(false)
    if (res.ok) {
      setIsDirty(false)
      setSubmitted(true)
    } else {
      const d = await res.json()
      setError(d.error ?? 'Failed to submit.')
    }
  }

  const stepNum = parseInt(step)

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-sm text-gray-400">Loading…</p>
      </div>
    )
  }

  if (locked) {
    const isDateLock = locked.reason === 'not_yet' && locked.available_from
    const availableDate = isDateLock
      ? new Date(locked.available_from! + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
      : null

    return (
      <div className="min-h-screen bg-gray-50">
        <div className="bg-white border-b px-4 py-4">
          <a href="/dashboard" className="text-xs text-gray-400 hover:text-gray-700 transition-colors">← Dashboard</a>
        </div>
        <div className="max-w-lg mx-auto p-6 pt-12 text-center">
          <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
            <svg className="w-7 h-7 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m0 0v2m0-2h2m-2 0H10m2-6V7a4 4 0 00-8 0v4H3a1 1 0 00-1 1v7a1 1 0 001 1h14a1 1 0 001-1v-7a1 1 0 00-1-1h-1V7a4 4 0 00-4-4z" />
            </svg>
          </div>
          <h1 className="text-xl font-bold text-gray-900">Not available yet</h1>
          {isDateLock ? (
            <p className="text-sm text-gray-500 mt-2">
              This step unlocks on <span className="font-semibold text-gray-700">{availableDate}</span>.
            </p>
          ) : (
            <p className="text-sm text-gray-500 mt-2">
              Complete step {locked.required_step} first to unlock this step.
            </p>
          )}
          <a href="/dashboard" className="inline-block mt-6 px-5 py-2.5 bg-gray-900 text-white rounded-xl text-sm font-medium hover:bg-gray-700 transition-colors">
            Back to dashboard
          </a>
        </div>
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <p className="text-sm text-gray-500">{error}</p>
      </div>
    )
  }

  if (submitted) {
    const nextStep = stepNum + 1
    const hasNext = data && nextStep <= data.total_steps && data.next_step_available
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
        <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mb-4">
          <svg className="w-6 h-6 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h1 className="text-xl font-bold text-gray-900">Submitted!</h1>
        <p className="text-sm text-gray-500 mt-2">
          {data?.flow_name} — Step {stepNum} of {data?.total_steps}
        </p>
        <div className="flex gap-3 mt-6">
          <a href="/dashboard" className="px-4 py-2 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors">
            Back to dashboard
          </a>
          {hasNext && (
            <a
              href={`/autoflows/${flowId}/${nextStep}`}
              className="px-4 py-2 bg-gray-900 text-white rounded-xl text-sm font-medium hover:bg-gray-700 transition-colors"
            >
              Next step →
            </a>
          )}
        </div>
      </div>
    )
  }

  if (!data) return null

  const allQuestions = [...data.core_questions, ...data.questions]
  const isResubmit = !!data.existing_submission

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      {/* Header */}
      <div className="bg-white border-b px-4 py-4">
        <button
          onClick={() => confirmLeave('/dashboard')}
          className="text-xs text-gray-400 hover:text-gray-700 transition-colors"
        >
          ← Dashboard
        </button>
        <div className="mt-2 flex items-start justify-between gap-2">
          <div>
            <p className="text-xs text-gray-500">{data.flow_name}</p>
            {data.title?.startsWith('Bonus') && (
              <span className="inline-block text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-pink-50 text-pink-700 border border-pink-200 mb-1">
                🎁 Bonus
              </span>
            )}
            <h1 className="text-lg font-bold text-gray-900">{data.title || `Step ${data.step_number}`}</h1>
          </div>
        </div>
        {data.selected_path && (
          <div className="mt-3 flex items-center justify-between gap-3 bg-gray-50 border border-gray-100 rounded-xl px-3 py-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">Your path</p>
              <p className="text-[11px] text-gray-400 truncate">Sets which protocol &amp; habit notes you see below</p>
            </div>
            <select
              value={data.selected_path}
              onChange={e => changePath(e.target.value as PathKey)}
              disabled={pathSaving}
              className="text-xs font-medium border border-gray-200 rounded-lg px-2 py-1.5 bg-white text-gray-700 disabled:opacity-50 flex-shrink-0"
              title="Change your path anytime"
            >
              {PATH_KEYS.map(k => <option key={k} value={k}>{PATH_LABELS[k]}</option>)}
            </select>
          </div>
        )}
        {/* Progress dots */}
        <div className="flex items-center gap-1.5 mt-3">
          {Array.from({ length: data.total_steps }, (_, i) => (
            <div
              key={i}
              className={`h-1.5 rounded-full transition-all ${i + 1 === stepNum ? 'w-4 bg-gray-900' : i + 1 < stepNum ? 'w-1.5 bg-gray-400' : 'w-1.5 bg-gray-200'}`}
            />
          ))}
          <span className="text-[11px] text-gray-400 ml-1">{stepNum}/{data.total_steps}</span>
        </div>
      </div>

      <main className="max-w-lg mx-auto p-4 space-y-4 pt-5">
        {data.description && (
          <p className="text-sm text-gray-600 bg-white rounded-xl border border-gray-100 px-4 py-3 whitespace-pre-wrap leading-relaxed">{data.description}</p>
        )}

        {isResubmit && (
          <p className="text-xs text-gray-500 bg-white border border-gray-200 rounded-xl px-3 py-2">
            You&apos;ve already submitted this step. Submitting again will update your response.
          </p>
        )}

        {/* Protocol note — informational, shown only while this step is due */}
        {data.protocol_section && (
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="flex items-start justify-between gap-2 mb-1">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                {data.protocol_section.title || 'Protocol'}
              </p>
              {data.selected_path && (
                <span className="text-[10px] text-gray-400 flex-shrink-0">for your path: {PATH_LABELS[data.selected_path]}</span>
              )}
            </div>
            <p className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed">{data.protocol_section.content}</p>
          </div>
        )}

        {/* Habit — a real, trackable habit added for the duration of this step */}
        {data.habit && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-start gap-3">
            <span className="text-xl flex-shrink-0">{data.habit.icon}</span>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wide mb-0.5">
                This week&apos;s habit{data.selected_path && <span className="font-normal"> · {PATH_LABELS[data.selected_path]}</span>}
              </p>
              <p className="text-sm font-semibold text-emerald-900">
                {data.habit.name} — {data.habit.target} {data.habit.unit}
              </p>
              <p className="text-xs text-emerald-800 mt-1 leading-relaxed">
                Added to your Habits tab for as long as this step is active — track it there day to day.
              </p>
              {data.selected_path === 'ps' && (
                <p className="text-xs text-emerald-800 mt-2 leading-relaxed bg-emerald-100/60 rounded-lg px-2.5 py-2">
                  Feeling overwhelmed? Keep eating as you are. Change only one thing this week: {data.habit.name}. Keep last week&apos;s habit going. That&apos;s it.
                </p>
              )}
              <a href="/dashboard" className="inline-block mt-2 text-xs font-semibold text-emerald-800 underline hover:text-emerald-900">
                Go to Habits →
              </a>
            </div>
          </div>
        )}

        {/* Target calculator — a TDEE/macro calculator, optionally assigning
            a matching meal plan on submit. See TargetCalculatorWidget. */}
        {data.target_calc && (
          <TargetCalculatorWidget
            flowId={flowId}
            step={step}
            data={data.target_calc}
            onResult={result => setData(d => d ? { ...d, target_calc: d.target_calc ? { ...d.target_calc, result } : null } : d)}
          />
        )}

        {/* Video slot(s) — embedded player when a video is attached and has a
            URL; a slot with no URL yet simply renders nothing rather than a
            broken player or an error. Loom share links are converted to
            their embeddable form. */}
        {data.resources && data.resources.some(r => r.type === 'video' && r.url) && (
          <div className="space-y-3">
            {data.resources.filter(r => r.type === 'video' && r.url).map(r => {
              const loomSrc = loomEmbedUrl(r.url!)
              const label = /walkthrough/i.test(r.name) ? 'App walkthrough' : 'Lesson video'
              return (
                <div key={r.id} className="space-y-1">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide px-1">{label}</p>
                  <div className="rounded-xl overflow-hidden border border-gray-200 bg-black">
                    {loomSrc ? (
                      <iframe
                        src={loomSrc}
                        className="w-full aspect-video"
                        allow="fullscreen; picture-in-picture"
                        allowFullScreen
                      />
                    ) : (
                      <video src={r.url!} controls className="w-full aspect-video bg-black" />
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Resources — direct client to the resources section */}
        {data.resources && data.resources.some(r => r.type !== 'video') && (
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Resources</p>
              <a href="/resources" className="text-xs font-medium text-blue-600 hover:text-blue-800 underline">
                View all →
              </a>
            </div>
            {data.resources.filter(r => r.type !== 'video').map(r => {
              const meta = RESOURCE_TYPE_META[r.type] ?? RESOURCE_TYPE_META.document
              if (r.type === 'image' && r.url) {
                return (
                  <a key={r.id} href={r.url} target="_blank" rel="noopener noreferrer" className="block rounded-xl border border-gray-200 overflow-hidden hover:opacity-90 transition-opacity">
                    <img src={r.url} alt={r.name} className="w-full object-cover max-h-56" />
                    {(r.name || r.description) && (
                      <div className="px-3.5 py-3 bg-white">
                        <p className="text-sm font-semibold text-gray-800">{r.name}</p>
                        {r.description && <p className="text-xs text-gray-500 mt-0.5 whitespace-pre-wrap">{r.description}</p>}
                      </div>
                    )}
                  </a>
                )
              }
              return (
                <a key={r.id} href="/resources" className={`bg-white rounded-xl border p-3.5 flex items-start gap-3 ${meta.color} hover:opacity-90 transition-opacity`}>
                  <span className="text-xl flex-shrink-0">{meta.icon}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold">{r.name}</p>
                    {r.description && <p className="text-xs mt-0.5 opacity-75 whitespace-pre-wrap">{r.description}</p>}
                    <p className="text-xs font-semibold mt-1.5 opacity-80">Open in Resources →</p>
                  </div>
                </a>
              )
            })}
          </div>
        )}

        {/* Linked form */}
        {data.linked_form && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
            <span className="text-xl flex-shrink-0">📋</span>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide mb-0.5">Form to complete</p>
              <p className="text-sm font-semibold text-amber-900">{data.linked_form.title}</p>
              <p className="text-xs text-amber-800 mt-1 leading-relaxed">
                Open the form, fill it in, and tap <strong>Submit</strong>. You&apos;ll then return here to finish this step.
              </p>
              <a
                href={`/forms/${data.linked_form.id}?return=${encodeURIComponent(`/autoflows/${flowId}/${step}`)}`}
                className="inline-block mt-2 text-xs font-semibold text-amber-800 underline hover:text-amber-900"
              >
                Open form →
              </a>
            </div>
          </div>
        )}

        {/* Tasks */}
        {data.tasks && data.tasks.length > 0 && (
          <div className="rounded-xl border border-yellow-300 p-4 space-y-3" style={{ backgroundColor: '#fefce8' }}>
            <p className="text-xs font-semibold text-yellow-700 uppercase tracking-wide">To-do list</p>
            <div className="space-y-2">
              {data.tasks.map(task => (
                <div key={task.id} className="space-y-1">
                  <label className="flex items-center gap-3 cursor-pointer group">
                    <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-colors ${checkedTasks.has(task.id) ? 'bg-gray-900 border-gray-900' : 'border-gray-300 group-hover:border-gray-500'}`}>
                      {checkedTasks.has(task.id) && (
                        <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </div>
                    <input type="checkbox" checked={checkedTasks.has(task.id)} className="sr-only"
                      onChange={e => toggleTask(task.id, e.target.checked)} />
                    <span className={`text-sm transition-colors ${checkedTasks.has(task.id) ? 'line-through text-gray-400' : 'text-gray-800'}`}>
                      {task.label}
                      {task.optional && !checkedTasks.has(task.id) && (
                        <span className="ml-1.5 text-xs text-gray-400">(optional)</span>
                      )}
                    </span>
                  </label>
                  {task.link_type && task.link_url && (
                    <div className="pl-8">
                      <a
                        href={
                          task.link_type === 'form'
                            ? `${task.link_url}${task.link_url.includes('?') ? '&' : '?'}return=${encodeURIComponent(`/autoflows/${flowId}/${step}`)}`
                            : task.link_url
                        }
                        target={task.link_type === 'form' ? '_self' : '_blank'}
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-800 underline"
                      >
                        {task.link_type === 'resource' ? '📚' : task.link_type === 'form' ? '📋' : '🔗'}
                        {task.link_label || task.link_url}
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Questions + Notes */}
        {(() => {
          let questionIndex = 0
          return allQuestions.map(q => {
            if (q.type === 'note') {
              return (
                <div key={q.id} className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex gap-2.5">
                  <span className="text-base flex-shrink-0 mt-0.5">💬</span>
                  <p className="text-sm text-amber-900 whitespace-pre-wrap">{q.label || <em className="opacity-50">No note text.</em>}</p>
                </div>
              )
            }
            if (q.type === 'section') {
              return (
                <div key={q.id} className="pt-2 pb-1">
                  {q.label && <p className="text-base font-semibold text-gray-900">{q.label}</p>}
                  {q.description && <p className="text-sm text-gray-500 mt-0.5 whitespace-pre-wrap">{q.description}</p>}
                  <div className="border-b border-gray-200 mt-2" />
                </div>
              )
            }
            questionIndex++
            const idx = questionIndex
            return (
              <div key={q.id} className="bg-white rounded-xl border border-gray-200 p-4 space-y-2">
                <label className="block text-sm font-medium text-gray-900">
                  {idx}. {q.label}
                  {q.required && <span className="text-red-400 ml-0.5">*</span>}
                </label>
                {q.description && (
                  <p className="text-xs text-gray-500 whitespace-pre-wrap">{q.description}</p>
                )}
                <QuestionInput
                  q={q}
                  value={answers[q.id] ?? ''}
                  onChange={v => setAnswer(q.id, v)}
                />
              </div>
            )
          })
        })()}

        {allQuestions.length === 0 && !data.tasks?.length && !data.resources?.length && !data.linked_form && !data.protocol_section && !data.habit && !data.target_calc && (
          <div className="bg-white rounded-xl border border-gray-200 p-6 text-center">
            <p className="text-sm text-gray-400">No content for this step yet.</p>
          </div>
        )}

        {error && (
          <p className="text-xs text-red-500 px-1">{error}</p>
        )}

        <button
          onClick={submit}
          disabled={submitting || outstandingTasks.length > 0}
          className="w-full bg-gray-900 text-white py-3 rounded-xl text-sm font-semibold hover:bg-gray-700 disabled:opacity-50 disabled:hover:bg-gray-900 disabled:cursor-not-allowed transition-colors"
        >
          {submitting ? 'Submitting…' : isResubmit ? 'Update response' : allQuestions.some(q => q.type !== 'note' && q.type !== 'section') || (data.tasks ?? []).length > 0 ? 'Submit' : 'Mark as done'}
        </button>

        {(data.tasks ?? []).length > 0 && (
          <p className={`text-xs text-center px-2 -mt-1 ${outstandingTasks.length > 0 ? 'text-gray-700 font-medium' : 'text-gray-500'}`}>
            {outstandingTasks.length > 0
              ? `Tick off all your tasks above to submit — ${outstandingTasks.length} still to go.`
              : 'All tasks ticked — you’re good to submit.'}
          </p>
        )}

        {!isResubmit && (
          <p className="text-xs text-gray-500 text-center px-2 -mt-1">
            Only submit once you&apos;ve worked through everything above — this step won&apos;t be available again afterwards. Any resources from this step are saved to your{' '}
            <a href="/resources" className="underline hover:text-gray-700">Resources tab</a> so you can revisit them anytime.
          </p>
        )}
      </main>
    </div>
  )
}
