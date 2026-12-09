'use client'

import { useState, useEffect, useRef, use } from 'react'
import { useRouter } from 'next/navigation'
import { OrgPublisherBanner, CopiedFromOrgSubtitle } from '@/app/components/OrgTemplateBanner'
import type { OrgTemplateContext } from '@/lib/org'
import DeleteTemplateDialog from '@/app/components/DeleteTemplateDialog'
import IconPicker from '@/app/components/IconPicker'
import ProgramLinkPanel from './ProgramLinkPanel'
import { type PathKey, PATH_KEYS, PATH_LABELS, isPerPathObject } from '@/lib/autoflowPaths'
import { URGENT_KEYWORDS, NORMAL_KEYWORDS, FLAG_CATEGORY_LABELS, type QuestionFlag, type FlagCondition, type FlagSeverity, type FlagOperator, type FlagCategory } from '@/lib/checkinFlags'
import { renderTemplate, combineCategorySnippets, type CoachMessageTemplates as MessageTemplates } from '@/lib/checkinMessageTemplates'

// ── Types ─────────────────────────────────────────────────────────────────────

type QuestionType = 'text' | 'textarea' | 'number' | 'scale' | 'yesno' | 'radio' | 'choice' | 'dropdown' | 'file_upload' | 'signature' | 'note' | 'section'

type Question = {
  id: string
  type: QuestionType
  label: string
  required: boolean
  description?: string
  options?: string[]
  // Coach-configured check-in flag rule — see lib/checkinFlags.ts.
  flag?: QuestionFlag | null
  // Marks this question for the Reports page (Check-ins > Reports) —
  // lets a coach pull every client's answer to this one question across
  // a date range, regardless of which autoflow/step it lives on. Purely
  // a display/query concern, no engine behaviour attached.
  reportable?: boolean
}

const FLAG_ELIGIBLE_TYPES = new Set<QuestionType>(['number', 'scale', 'yesno', 'radio', 'choice', 'dropdown'])
const REPORT_ELIGIBLE_TYPES = new Set<QuestionType>(['text', 'textarea', 'number', 'scale', 'yesno', 'radio', 'choice', 'dropdown'])

type Task = {
  id: string
  label: string
  // A client can't submit the step until every task is ticked, so a task
  // they can't truthfully tick would strand them. Mark anything
  // conditional optional — "if you have a cycle", "if bloods are part of
  // your package", "optional weigh-ins" — and it stops being a blocker
  // while still showing on their list.
  optional?: boolean
  link_type?: 'resource' | 'form' | 'url' | null
  link_url?: string | null
  link_label?: string | null
  link_save_to_file?: boolean
  // Set only for link_type 'resource' — the client-facing API resolves
  // this to the resource's current url at read time (see
  // /api/client/autoflows/due and /api/client/autoflows/[flowId]/[step]),
  // rather than freezing a url here, so a resource re-upload or edit
  // stays in sync without re-saving every task that links to it.
  link_resource_id?: string | null
}

type ProtocolSection = { title: string; content: string }
type StepHabit = { name: string; icon: string; unit: string; target: number }
// Either value can instead be authored once per client path (Plan & Swap /
// Track Serves / Protein + Calories) — an unset path falls back to `ps`.
type PerPath<T> = Partial<Record<PathKey, T>>

type Step = {
  step_number: number
  title: string
  description: string
  questions: Question[]
  day_offset: number
  trigger_type: 'day_offset' | 'on_step_complete'
  trigger_step_number: number | null
  resource_ids: string[]
  form_id: string | null
  form_save_to_file: boolean
  tasks: Task[]
  automated_message: string
  // Shown on the client's dashboard only while this step is due — hidden
  // again the moment it's completed or the next step takes over.
  protocol_section: ProtocolSection | PerPath<ProtocolSection> | null
  // Becomes a real, trackable habit on the client's Habits tab the
  // moment this step is due, and is deactivated (not deleted — keeps log
  // history) the moment the step is completed or superseded.
  habit: StepHabit | PerPath<StepHabit> | null
  // Auto-assigns the real training program to the client the moment this
  // step is due (once per client, never re-fires or ends it) — see
  // lib/autoflowStepPrograms.ts.
  program_link: { program_id: string } | null
  // Shows a client-facing TDEE/macro calculator on this step. On submit,
  // the result is saved as the client's real daily target and — if they
  // don't already have an active meal plan — the closest-matching plan
  // from the coach's library is auto-assigned as a starting point. See
  // app/api/client/autoflows/[flowId]/[step]/calculate-targets/route.ts.
  target_calc: { note: string | null } | null
  // Whether this step shows the template's core questions (see the "Core
  // questions" tab) ahead of its own step-specific ones. Defaults to true
  // — turn it off for a step that shouldn't ask the repeated questions
  // (e.g. a baseline/onboarding step or a wrap-up step with its own set).
  include_core_questions: boolean
}

type Template = {
  id: string
  name: string
  description: string
  type: string
  total_steps: number
  core_questions: Question[]
  steps: Step[]
  read_only?: boolean
  org_name?: string | null
  org_context?: OrgTemplateContext
  // How many clients are part-way through this flow. Zero means step
  // numbers can safely be compacted after a delete.
  active_clients?: number
}

type CoachResource = {
  id: string
  name: string
  type: string
  coach_resource_folders: { name: string; icon: string } | null
}

type CoachForm = {
  id: string
  title: string
  type: string
}

type CoachProgram = {
  id: string
  name: string
  week_count: number
}

const TYPE_LABELS: Record<Exclude<QuestionType, 'note' | 'section'>, string> = {
  text: 'Short text',
  textarea: 'Long text',
  number: 'Number',
  scale: 'Scale 1–10',
  yesno: 'Yes / No',
  radio: 'Single choice',
  choice: 'Multiple choice',
  dropdown: 'Dropdown',
  file_upload: 'File upload',
  signature: 'Signature',
}

// ── Question builder ───────────────────────────────────────────────────────────

const DragHandle = () => (
  <div className="cursor-grab active:cursor-grabbing flex-shrink-0 text-gray-300 hover:text-gray-500 mt-0.5 px-0.5" title="Drag to reorder">
    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
      <circle cx="9" cy="6" r="1.5" /><circle cx="15" cy="6" r="1.5" />
      <circle cx="9" cy="12" r="1.5" /><circle cx="15" cy="12" r="1.5" />
      <circle cx="9" cy="18" r="1.5" /><circle cx="15" cy="18" r="1.5" />
    </svg>
  </div>
)

// Read-only reference for the two rules that stay hardcoded — see
// URGENT_KEYWORDS/NORMAL_KEYWORDS in lib/checkinFlags.ts. Shown so a coach
// always knows they're running, even though there's nothing to configure.
function KeywordWatchlistNote() {
  const [open, setOpen] = useState(false)
  return (
    <div className="border border-amber-200 bg-amber-50 rounded-xl px-3 py-2.5">
      <button type="button" onClick={() => setOpen(v => !v)} className="w-full flex items-center justify-between text-left">
        <p className="text-xs font-medium text-amber-800">
          Written answers are always scanned for safety / wellbeing language — flags automatically, platform-wide
        </p>
        <svg className={`w-3.5 h-3.5 text-amber-600 flex-shrink-0 ml-2 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
      </button>
      {open && (
        <div className="text-[11px] text-amber-700 mt-2 leading-relaxed space-y-1.5">
          <p>This runs on every short/long text answer, not just a specific question, and isn't editable here.</p>
          <p><span className="font-semibold">Urgent</span> (self-harm, disordered eating, acute distress, relationship/domestic safety — triggers the automated Urgent message): {URGENT_KEYWORDS.join(', ')}.</p>
          <p><span className="font-semibold">Normal</span> (compulsive exercise, burnout, bereavement — flags for you only, no automated message): {NORMAL_KEYWORDS.join(', ')}.</p>
        </div>
      )}
    </div>
  )
}

const SEVERITY_LABELS: Record<FlagSeverity, string> = { normal: 'Normal', urgent: 'Urgent', lead: 'Lead' }

// Urgent = red, Normal = amber, Lead = blue — consistent everywhere a
// severity shows: this editor, the check-ins queue, the client-facing
// message's own tier.
const SEVERITY_THEME: Record<FlagSeverity, { border: string; bg: string; text: string; divider: string; chipBorder: string; chipBg: string; chipText: string }> = {
  urgent: { border: 'border-red-200', bg: 'bg-red-50/60', text: 'text-red-700', divider: 'border-red-100', chipBorder: 'border-red-400', chipBg: 'bg-red-100', chipText: 'text-red-700' },
  normal: { border: 'border-amber-200', bg: 'bg-amber-50/60', text: 'text-amber-700', divider: 'border-amber-100', chipBorder: 'border-amber-400', chipBg: 'bg-amber-100', chipText: 'text-amber-700' },
  lead: { border: 'border-blue-200', bg: 'bg-blue-50/60', text: 'text-blue-700', divider: 'border-blue-100', chipBorder: 'border-blue-400', chipBg: 'bg-blue-100', chipText: 'text-blue-700' },
}

function defaultConditionFor(type: QuestionType): FlagCondition {
  if (type === 'number' || type === 'scale') return { kind: 'threshold', operator: '<=', value: 3, consecutive: 1 }
  return { kind: 'match', values: [], consecutive: 1 }
}

// Sample values so a coach can see roughly what the client will read
// without needing their own profile loaded here.
function previewMessage(flag: QuestionFlag, templates: MessageTemplates | null | undefined): string | null {
  if (!templates) return null
  const vars = { first_name: 'Sam', coach_name: 'you' }
  if (flag.severity === 'urgent') return renderTemplate(templates.urgent_template, vars)
  if (flag.severity === 'lead') return renderTemplate(templates.lead_template, vars)
  if (!flag.category) return null
  const { reason, tip } = combineCategorySnippets([flag.category as FlagCategory], templates.category_snippets)
  return renderTemplate(templates.normal_template, { ...vars, flag_reason: reason, flag_tip: tip })
}

// Flag rule editor for one question — available on every autoflow, for
// any question type a rule can actually be evaluated against
// (FLAG_ELIGIBLE_TYPES).
function FlagEditor({ q, onChange, messageTemplates }: { q: Question; onChange: (flag: QuestionFlag | null) => void; messageTemplates?: MessageTemplates | null }) {
  const flag = q.flag ?? null

  if (!flag) {
    return (
      <button
        type="button"
        onClick={() => onChange({ severity: 'normal', condition: defaultConditionFor(q.type) })}
        className="text-xs text-gray-400 hover:text-red-500 transition-colors flex items-center gap-1"
      >
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6h-8.5l-1-1H5a2 2 0 00-2 2zm9-13.5V9" /></svg>
        + Flag this question
      </button>
    )
  }

  const activeFlag: QuestionFlag = flag
  const condition = activeFlag.condition
  const isNumeric = q.type === 'number' || q.type === 'scale'
  const theme = SEVERITY_THEME[activeFlag.severity]

  function updateCondition(patch: Record<string, unknown>) {
    onChange({ ...activeFlag, condition: { ...condition, ...patch } as FlagCondition })
  }

  const preview = previewMessage(activeFlag, messageTemplates)

  return (
    <div className={`border ${theme.border} ${theme.bg} rounded-xl p-3 space-y-2.5`}>
      <div className="flex items-center justify-between">
        <p className={`text-xs font-semibold ${theme.text} flex items-center gap-1.5`}>
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6h-8.5l-1-1H5a2 2 0 00-2 2zm9-13.5V9" /></svg>
          Flag this question
        </p>
        <button type="button" onClick={() => onChange(null)} className="text-xs text-gray-400 hover:text-red-500">Remove</button>
      </div>

      <div className="flex items-center gap-2 text-xs">
        <span className="text-gray-500 font-medium">Severity</span>
        <select
          value={activeFlag.severity}
          onChange={e => onChange({ ...activeFlag, severity: e.target.value as FlagSeverity })}
          className="border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none font-medium"
        >
          {Object.entries(SEVERITY_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>

      {isNumeric && (
        <div className="flex items-center gap-2">
          <select
            value={condition.kind}
            onChange={e => updateCondition(e.target.value === 'trend'
              ? { kind: 'trend', direction: 'either', amount: 1, consecutive: 2 }
              : { kind: 'threshold', operator: '<=', value: 3, consecutive: 1 })}
            className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none"
          >
            <option value="threshold">Answer crosses a value</option>
            <option value="trend">Answer changes by an amount</option>
          </select>
        </div>
      )}

      {condition.kind === 'threshold' && (
        <div className="flex items-center gap-2 flex-wrap text-xs">
          <span className="text-gray-500">Flag when the answer is</span>
          <select
            value={condition.operator}
            onChange={e => updateCondition({ operator: e.target.value as FlagOperator })}
            className="border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none"
          >
            <option value="<=">at or below</option>
            <option value=">=">at or above</option>
            <option value="=">equal to</option>
          </select>
          <input
            type="number"
            value={condition.value}
            onChange={e => updateCondition({ value: parseFloat(e.target.value) || 0 })}
            className="w-16 border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none"
          />
          <span className="text-gray-500">for</span>
          <input
            type="number"
            min={1}
            value={condition.consecutive ?? 1}
            onChange={e => updateCondition({ consecutive: Math.max(1, parseInt(e.target.value) || 1) })}
            className="w-12 border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none"
          />
          <span className="text-gray-500">check-in{(condition.consecutive ?? 1) > 1 ? 's' : ''} in a row</span>
        </div>
      )}

      {condition.kind === 'trend' && (
        <div className="flex items-center gap-2 flex-wrap text-xs">
          <span className="text-gray-500">Flag when it moves</span>
          <select
            value={condition.direction}
            onChange={e => updateCondition({ direction: e.target.value as 'increase' | 'decrease' | 'either' })}
            className="border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none"
          >
            <option value="either">up or down</option>
            <option value="increase">up</option>
            <option value="decrease">down</option>
          </select>
          <span className="text-gray-500">by more than</span>
          <input
            type="number"
            step="0.1"
            value={condition.amount}
            onChange={e => updateCondition({ amount: parseFloat(e.target.value) || 0 })}
            className="w-16 border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none"
          />
          <span className="text-gray-500">per check-in, for</span>
          <input
            type="number"
            min={2}
            value={condition.consecutive}
            onChange={e => updateCondition({ consecutive: Math.max(2, parseInt(e.target.value) || 2) })}
            className="w-12 border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none"
          />
          <span className="text-gray-500">check-ins running</span>
        </div>
      )}

      {condition.kind === 'match' && (
        <div className="space-y-1.5">
          <p className="text-xs text-gray-500">Flag when the answer is any of:</p>
          <div className="flex flex-wrap gap-1.5">
            {(q.options ?? (q.type === 'yesno' ? ['Yes', 'No'] : [])).map(opt => {
              const active = condition.values.includes(opt)
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => updateCondition({
                    values: active ? condition.values.filter(v => v !== opt) : [...condition.values, opt],
                  })}
                  className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${active ? `${theme.chipBorder} ${theme.chipBg} ${theme.chipText}` : 'border-gray-200 text-gray-500 hover:border-gray-300'}`}
                >
                  {opt}
                </button>
              )
            })}
            {(q.options ?? []).length === 0 && q.type !== 'yesno' && (
              <p className="text-[11px] text-gray-400">Add options to this question first.</p>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs pt-0.5">
            <span className="text-gray-500">for</span>
            <input
              type="number"
              min={1}
              value={condition.consecutive ?? 1}
              onChange={e => updateCondition({ consecutive: Math.max(1, parseInt(e.target.value) || 1) })}
              className="w-12 border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none"
            />
            <span className="text-gray-500">check-in{(condition.consecutive ?? 1) > 1 ? 's' : ''} in a row</span>
          </div>
        </div>
      )}

      <div className={`pt-2 border-t ${theme.divider}`}>
        <label className="block text-[11px] font-medium text-gray-500 mb-1">
          Note for you — shown in your check-ins queue when this fires, never sent to the client
        </label>
        <input
          value={activeFlag.reason ?? ''}
          onChange={e => onChange({ ...activeFlag, reason: e.target.value || null })}
          placeholder="Leave blank to auto-write one from the question and answer"
          className="w-full text-xs border border-gray-200 rounded-lg px-3 py-1.5 bg-white focus:outline-none text-gray-600"
        />
      </div>

      <div className={`pt-2 border-t ${theme.divider} space-y-2`}>
        <label className="flex items-start gap-2 text-xs text-gray-600 cursor-pointer">
          <input
            type="checkbox"
            checked={activeFlag.sendAutomatedMessage ?? false}
            onChange={e => onChange({ ...activeFlag, sendAutomatedMessage: e.target.checked })}
            className="rounded mt-0.5"
          />
          <span>Send an automated message to the client when this fires</span>
        </label>
        {activeFlag.sendAutomatedMessage && (
          <div className="pl-5 space-y-2">
            <p className="text-[11px] text-gray-400 leading-relaxed">
              At most one automated message sends per check-in — Urgent beats Normal beats Lead. Whichever doesn't send still gets recorded in your flagged queue for you to follow up.
              {activeFlag.severity === 'normal' && ' If more than one Normal flag fires at once, up to 2 combine into a single message — a step-specific question always ranks ahead of a core question, and within that, by priority order (under-fuelling → mood/energy → stress → weight change → habit → missed check-ins).'}
              {' '}Editable at{' '}
              <a href="/coach/check-ins/message-templates" target="_blank" rel="noopener noreferrer" className="underline hover:no-underline">
                Check-ins → Message templates
              </a>.
            </p>
            {activeFlag.severity === 'normal' && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500">Category</span>
                <select
                  value={activeFlag.category ?? ''}
                  onChange={e => onChange({ ...activeFlag, category: (e.target.value || null) as QuestionFlag['category'] })}
                  className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none"
                >
                  <option value="">— Select a category —</option>
                  {/* messageTemplates.custom_categories is the coach's full editable
                      category list (built-ins + their own, merged server-side) — see
                      lib/checkinMessages.ts. Falls back to the built-in labels only
                      while that hasn't loaded yet, to avoid an empty dropdown flash. */}
                  {messageTemplates
                    ? messageTemplates.custom_categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)
                    : Object.entries(FLAG_CATEGORY_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
                {!activeFlag.category && <span className="text-[11px] text-amber-600">Pick one or this won&apos;t send.</span>}
              </div>
            )}
            {preview && (
              <div className="bg-white border border-gray-200 rounded-lg px-3 py-2">
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Message preview (sample client)</p>
                <p className="text-xs text-gray-700 italic whitespace-pre-line">&quot;{preview}&quot;</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function QuestionCard({
  q,
  onChange,
  onDelete,
  showFlagEditor,
  messageTemplates,
}: {
  q: Question
  onChange: (q: Question) => void
  onDelete: () => void
  showFlagEditor?: boolean
  messageTemplates?: MessageTemplates | null
}) {
  const isNote = q.type === 'note'

  if (isNote) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2">
        <div className="flex items-start gap-3">
          <DragHandle />
          <div className="flex-1 space-y-1.5">
            <p className="text-xs font-medium text-gray-500">Note (optional)</p>
            <textarea
              value={q.label}
              onChange={e => onChange({ ...q, label: e.target.value })}
              placeholder="Write your note here…"
              rows={3}
              className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none bg-white resize-none"
            />
          </div>
          <button onClick={onDelete} className="text-gray-300 hover:text-red-400 transition-colors flex-shrink-0 mt-0.5">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
          </button>
        </div>
      </div>
    )
  }

  if (q.type === 'section') {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2">
        <div className="flex items-start gap-3">
          <DragHandle />
          <div className="flex-1 space-y-2">
            <p className="text-xs font-medium text-gray-500">Section heading</p>
            <input
              value={q.label}
              onChange={e => onChange({ ...q, label: e.target.value })}
              placeholder="Section title…"
              className="w-full text-sm font-semibold border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none"
            />
            <input
              value={q.description ?? ''}
              onChange={e => onChange({ ...q, description: e.target.value || undefined })}
              placeholder="Optional subtitle or instructions…"
              className="w-full text-xs border border-gray-200 rounded-xl px-3 py-2 focus:outline-none text-gray-500"
            />
          </div>
          <button onClick={onDelete} className="text-gray-300 hover:text-red-400 transition-colors flex-shrink-0 mt-0.5">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
      <div className="flex items-start gap-3">
        <DragHandle />
        <div className="flex-1 space-y-2">
          <input
            value={q.label}
            onChange={e => onChange({ ...q, label: e.target.value })}
            placeholder="Question text…"
            className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none"
          />
          <div className="flex items-center gap-3">
            <select
              value={q.type}
              onChange={e => onChange({ ...q, type: e.target.value as QuestionType })}
              className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none"
            >
              {Object.entries(TYPE_LABELS).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
            <label className="flex items-center gap-1.5 text-xs text-gray-500 cursor-pointer">
              <input
                type="checkbox"
                checked={q.required}
                onChange={e => onChange({ ...q, required: e.target.checked })}
                className="rounded"
              />
              Required
            </label>
            {REPORT_ELIGIBLE_TYPES.has(q.type) && (
              <label
                className="flex items-center gap-1.5 text-xs text-gray-500 cursor-pointer"
                title="Lets you pull every client's answer to this question across a date range later, from Check-ins > Reports — e.g. 'What's your main goal?' or a monthly reflection question."
              >
                <input
                  type="checkbox"
                  checked={q.reportable ?? false}
                  onChange={e => onChange({ ...q, reportable: e.target.checked })}
                  className="rounded"
                />
                Include in reports
              </label>
            )}
          </div>
          {/* Optional description / helper text */}
          <input
            value={q.description ?? ''}
            onChange={e => onChange({ ...q, description: e.target.value || undefined })}
            placeholder="Description (optional) — shown below the question…"
            className="w-full text-xs border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none text-gray-500"
          />
          {(q.type === 'choice' || q.type === 'radio' || q.type === 'dropdown') && (
            <div className="space-y-1.5 pl-1">
              {(q.options ?? []).map((opt, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    value={opt}
                    onChange={e => {
                      const opts = [...(q.options ?? [])]
                      opts[i] = e.target.value
                      onChange({ ...q, options: opts })
                    }}
                    placeholder={`Option ${i + 1}`}
                    className="flex-1 text-xs border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none"
                  />
                  <button
                    onClick={() => onChange({ ...q, options: (q.options ?? []).filter((_, j) => j !== i) })}
                    className="text-gray-300 hover:text-red-400 transition-colors"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                </div>
              ))}
              <button
                onClick={() => onChange({ ...q, options: [...(q.options ?? []), ''] })}
                className="text-xs text-gray-500 hover:text-gray-800 transition-colors"
              >
                + Add option
              </button>
            </div>
          )}

          {showFlagEditor && FLAG_ELIGIBLE_TYPES.has(q.type) && (
            <FlagEditor q={q} onChange={flag => onChange({ ...q, flag })} messageTemplates={messageTemplates} />
          )}
        </div>
        <button onClick={onDelete} className="text-gray-300 hover:text-red-400 transition-colors flex-shrink-0 mt-0.5">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
        </button>
      </div>
    </div>
  )
}

function QuestionList({
  questions,
  onChange,
  emptyText,
  showFlagEditor,
  messageTemplates,
}: {
  questions: Question[]
  onChange: (qs: Question[]) => void
  emptyText: string
  showFlagEditor?: boolean
  messageTemplates?: MessageTemplates | null
}) {
  const dragIndex = useRef<number | null>(null)
  const [dropTarget, setDropTarget] = useState<number | null>(null)

  const addQuestion = () => {
    onChange([...questions, { id: crypto.randomUUID(), type: 'text', label: '', required: false }])
  }
  const addNote = () => {
    onChange([...questions, { id: crypto.randomUUID(), type: 'note', label: '', required: false }])
  }
  const addSection = () => {
    onChange([...questions, { id: crypto.randomUUID(), type: 'section', label: '', required: false }])
  }

  function handleDragStart(i: number) {
    dragIndex.current = i
  }

  function handleDragOver(e: React.DragEvent, i: number) {
    e.preventDefault()
    setDropTarget(i)
  }

  function handleDrop(i: number) {
    const from = dragIndex.current
    if (from === null || from === i) { setDropTarget(null); return }
    const qs = [...questions]
    const [moved] = qs.splice(from, 1)
    qs.splice(i, 0, moved)
    onChange(qs)
    dragIndex.current = null
    setDropTarget(null)
  }

  function handleDragEnd() {
    dragIndex.current = null
    setDropTarget(null)
  }

  return (
    <div className="space-y-2">
      {questions.length === 0 && (
        <p className="text-xs text-gray-400 py-2">{emptyText}</p>
      )}
      {questions.map((q, i) => (
        <div
          key={q.id}
          draggable
          onDragStart={() => handleDragStart(i)}
          onDragOver={e => handleDragOver(e, i)}
          onDrop={() => handleDrop(i)}
          onDragEnd={handleDragEnd}
          className={`transition-opacity ${dragIndex.current === i ? 'opacity-40' : 'opacity-100'} ${dropTarget === i && dragIndex.current !== i ? 'ring-2 ring-blue-400 ring-offset-1 rounded-xl' : ''}`}
        >
          <QuestionCard
            q={q}
            onChange={updated => {
              const qs = [...questions]
              qs[i] = updated
              onChange(qs)
            }}
            onDelete={() => onChange(questions.filter((_, j) => j !== i))}
            showFlagEditor={showFlagEditor}
            messageTemplates={messageTemplates}
          />
        </div>
      ))}
      <div className="flex gap-2">
        <button
          onClick={addQuestion}
          className="flex-1 text-xs text-gray-500 border border-dashed border-gray-200 rounded-xl py-2.5 hover:border-gray-400 hover:text-gray-700 transition-colors"
        >
          + Add question
        </button>
        <button
          onClick={addNote}
          className="flex-1 text-xs text-gray-500 border border-dashed border-gray-200 rounded-xl py-2.5 hover:border-gray-400 hover:text-gray-700 transition-colors"
        >
          + Add note
        </button>
        <button
          onClick={addSection}
          className="flex-1 text-xs text-gray-500 border border-dashed border-gray-200 rounded-xl py-2.5 hover:border-gray-400 hover:text-gray-700 transition-colors"
        >
          + Add section
        </button>
      </div>
    </div>
  )
}

// ── Task card ─────────────────────────────────────────────────────────────────

const LINK_TYPE_META = {
  resource: { label: '📚 Resource', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  form:     { label: '📋 Form',     color: 'bg-amber-50 text-amber-700 border-amber-200' },
  url:      { label: '🔗 Link',     color: 'bg-gray-50 text-gray-600 border-gray-200' },
} as const

// Toggles a Protocol note or Habit between one value for every client and
// a value authored separately per path (Plan & Swap / Track Serves /
// Protein + Calories) — an unset path's variant falls back to `ps` on the
// client side, so an author can fill in just `ps` and leave the rest blank.
function PathModeSection<T>({ value, onChange, empty, renderFields }: {
  value: T | PerPath<T>
  onChange: (next: T | PerPath<T>) => void
  empty: () => T
  renderFields: (v: T, set: (next: T) => void) => React.ReactNode
}) {
  if (isPerPathObject<T>(value)) {
    const ps = value.ps ?? empty()
    return (
      <div className="space-y-3">
        <button type="button" onClick={() => onChange(ps)} className="text-[11px] text-blue-600 hover:underline">
          ← Use the same content for everyone
        </button>
        {PATH_KEYS.map(key => (
          <div key={key} className="border border-gray-100 rounded-xl p-2.5 bg-gray-50/60 space-y-2">
            <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">
              {PATH_LABELS[key]}{key !== 'ps' && !value[key] ? ' — using Plan & Swap' : ''}
            </p>
            {renderFields(value[key] ?? ps, next => onChange({ ...value, [key]: next }))}
          </div>
        ))}
      </div>
    )
  }
  return (
    <div className="space-y-2">
      {renderFields(value, onChange)}
      <button type="button" onClick={() => onChange({ ps: value })} className="text-[11px] text-gray-400 hover:text-blue-600 hover:underline">
        Different per path (Plan &amp; Swap / Track Serves / Protein + Calories)?
      </button>
    </div>
  )
}

function TaskCard({ task, onChange, onDelete, onMoveUp, onMoveDown, canMoveUp, canMoveDown, resources, forms }: {
  task: Task
  onChange: (t: Task) => void
  onDelete: () => void
  onMoveUp: () => void
  onMoveDown: () => void
  canMoveUp: boolean
  canMoveDown: boolean
  resources: CoachResource[]
  forms: CoachForm[]
}) {
  const [showPicker, setShowPicker] = useState(false)
  const [linkMode, setLinkMode] = useState<'resource' | 'form' | 'url'>('url')
  const [urlInput, setUrlInput] = useState(task.link_type === 'url' ? (task.link_url ?? '') : '')

  const hasLink = !!task.link_type

  function removeLink() {
    onChange({ ...task, link_type: null, link_url: null, link_label: null, link_resource_id: null })
    setShowPicker(false)
    setUrlInput('')
  }

  return (
    <div className="border border-gray-200 rounded-xl p-3 space-y-2 bg-white">
      <div className="flex items-center gap-2">
        <div className="flex flex-col flex-shrink-0 -my-1">
          <button
            onClick={onMoveUp}
            disabled={!canMoveUp}
            className="text-gray-300 hover:text-gray-600 disabled:opacity-25 disabled:hover:text-gray-300 transition-colors p-0.5"
            title="Move up"
          >
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 15l7-7 7 7" /></svg>
          </button>
          <button
            onClick={onMoveDown}
            disabled={!canMoveDown}
            className="text-gray-300 hover:text-gray-600 disabled:opacity-25 disabled:hover:text-gray-300 transition-colors p-0.5"
            title="Move down"
          >
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" /></svg>
          </button>
        </div>
        <span className="text-gray-400 text-sm flex-shrink-0">☐</span>
        <input
          value={task.label}
          onChange={e => onChange({ ...task, label: e.target.value })}
          placeholder="Task description…"
          className="flex-1 text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none"
        />
        <label
          className="flex items-center gap-1.5 text-xs text-gray-500 cursor-pointer flex-shrink-0"
          title="Clients must tick every task before they can submit the step. Tick this for anything that won't apply to everyone, so it never blocks them."
        >
          <input
            type="checkbox"
            checked={task.optional ?? false}
            onChange={e => onChange({ ...task, optional: e.target.checked })}
            className="rounded"
          />
          Optional
        </label>
        <button onClick={onDelete} className="text-gray-300 hover:text-red-400 transition-colors flex-shrink-0">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      </div>

      {/* Existing link */}
      {hasLink && !showPicker && (
        <div className="pl-5 space-y-1.5">
          <div className="flex items-center gap-2">
            <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${LINK_TYPE_META[task.link_type!].color}`}>
              {LINK_TYPE_META[task.link_type!].label}
            </span>
            <span className="text-xs text-gray-600 truncate flex-1">{task.link_label || task.link_url}</span>
            <button onClick={removeLink} className="text-gray-300 hover:text-red-400 flex-shrink-0">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
          {task.link_type === 'form' && (
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <div
                onClick={() => onChange({ ...task, link_save_to_file: !task.link_save_to_file })}
                className={`relative w-7 h-4 rounded-full transition-colors flex-shrink-0 ${task.link_save_to_file ? 'bg-blue-600' : 'bg-gray-200'}`}
              >
                <span className={`absolute top-0.5 left-0.5 w-3 h-3 bg-white rounded-full shadow transition-transform ${task.link_save_to_file ? 'translate-x-3' : ''}`} />
              </div>
              <span className="text-xs text-gray-600">Save to client files on completion</span>
            </label>
          )}
        </div>
      )}

      {/* Attach button */}
      {!hasLink && !showPicker && (
        <button
          onClick={() => setShowPicker(true)}
          className="pl-5 text-xs text-gray-400 hover:text-blue-500 transition-colors"
        >
          + Attach resource, form, or link
        </button>
      )}

      {/* Picker */}
      {showPicker && (
        <div className="pl-5 space-y-2">
          <div className="flex gap-1">
            {(['resource', 'form', 'url'] as const).map(m => (
              <button
                key={m}
                onClick={() => setLinkMode(m)}
                className={`text-xs px-2.5 py-1 rounded-lg font-medium transition-colors ${linkMode === m ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
              >
                {m === 'resource' ? '📚 Resource' : m === 'form' ? '📋 Form' : '🔗 URL'}
              </button>
            ))}
          </div>

          {linkMode === 'resource' && (
            resources.length === 0 ? (
              <p className="text-xs text-gray-400">No resources yet. <a href="/coach/resources" target="_blank" className="text-blue-500 underline">Add some →</a></p>
            ) : (
              <select
                defaultValue=""
                onChange={e => {
                  const r = resources.find(r => r.id === e.target.value)
                  if (!r) return
                  onChange({ ...task, link_type: 'resource', link_resource_id: r.id, link_url: null, link_label: r.name })
                  setShowPicker(false)
                }}
                className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none bg-white"
              >
                <option value="" disabled>Select a resource…</option>
                {resources.map(r => (
                  <option key={r.id} value={r.id}>
                    {r.type === 'link' ? '🔗' : r.type === 'video' ? '🎬' : r.type === 'pdf' ? '📄' : '📝'} {r.name}
                    {r.coach_resource_folders ? ` · ${r.coach_resource_folders.name}` : ''}
                  </option>
                ))}
              </select>
            )
          )}

          {linkMode === 'form' && (
            forms.length === 0 ? (
              <p className="text-xs text-gray-400">No forms yet. <a href="/coach/forms" target="_blank" className="text-blue-500 underline">Create one →</a></p>
            ) : (
              <select
                defaultValue=""
                onChange={e => {
                  const f = forms.find(f => f.id === e.target.value)
                  if (!f) return
                  onChange({ ...task, link_type: 'form', link_url: `/forms/${f.id}`, link_label: f.title })
                  setShowPicker(false)
                }}
                className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none bg-white"
              >
                <option value="" disabled>Select a form…</option>
                {forms.map(f => <option key={f.id} value={f.id}>{f.title}</option>)}
              </select>
            )
          )}

          {linkMode === 'url' && (
            <div className="flex gap-2">
              <input
                type="url"
                value={urlInput}
                onChange={e => setUrlInput(e.target.value)}
                placeholder="https://…"
                className="flex-1 text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none"
              />
              <button
                onClick={() => {
                  if (!urlInput.trim()) return
                  onChange({ ...task, link_type: 'url', link_url: urlInput.trim(), link_label: null })
                  setShowPicker(false)
                }}
                className="text-xs bg-blue-600 text-white px-3 py-1.5 rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50"
                disabled={!urlInput.trim()}
              >
                Attach
              </button>
            </div>
          )}

          <button onClick={() => setShowPicker(false)} className="text-xs text-gray-400 hover:text-gray-600">
            Cancel
          </button>
        </div>
      )}
    </div>
  )
}

// ── Main editor ────────────────────────────────────────────────────────────────

export default function AutoflowTemplatePage({ params }: { params: Promise<{ templateId: string }> }) {
  const { templateId } = use(params)
  const router = useRouter()
  const isNew = templateId === 'new'

  const [template, setTemplate] = useState<Template | null>(null)
  const [activeStep, setActiveStep] = useState<number>(1)
  const [tab, setTab] = useState<'core' | 'steps'>('core')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [pushToClients, setPushToClients] = useState(true)
  const [loading, setLoading] = useState(!isNew)
  const [resources, setResources] = useState<CoachResource[]>([])
  const [forms, setForms] = useState<CoachForm[]>([])
  const [programs, setPrograms] = useState<CoachProgram[]>([])
  const [messageTemplates, setMessageTemplates] = useState<MessageTemplates | null>(null)
  const [archiveDialogOpen, setArchiveDialogOpen] = useState(false)

  // Snapshot of `template` as last loaded/saved, so isDirty can be derived
  // by comparison rather than hand-threading setIsDirty(true) through every
  // single edit path (step edits, question edits, reorder, duplicate,
  // etc.) — too easy for a future edit function to forget that.
  const savedSnapshotRef = useRef<string | null>(null)

  // New template state
  const [newName, setNewName] = useState('')
  const [newType, setNewType] = useState('weekly_checkin')
  const [newSteps, setNewSteps] = useState('12')
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    if (!isNew) {
      fetch(`/api/coach/autoflows/${templateId}`)
        .then(r => r.json())
        .then(d => {
        if (!d.error) {
          const loaded = {
            ...d,
            steps: (d.steps ?? []).map((s: Step) => ({
              ...s,
              resource_ids: s.resource_ids ?? [],
              form_id: s.form_id ?? null,
              form_save_to_file: s.form_save_to_file ?? false,
              tasks: s.tasks ?? [],
              automated_message: s.automated_message ?? '',
              protocol_section: s.protocol_section ?? null,
              habit: s.habit ?? null,
              program_link: s.program_link ?? null,
              target_calc: s.target_calc ?? null,
              include_core_questions: s.include_core_questions ?? true,
            })),
          }
          setTemplate(loaded)
          savedSnapshotRef.current = JSON.stringify(loaded)
        }
      })
        .finally(() => setLoading(false))
    }
    // Load resources + forms + programs for step linking, plus the coach's
    // own automated-message wording (for the flag editor's live preview).
    Promise.all([
      fetch('/api/coach/resources').then(r => r.json()),
      fetch('/api/forms').then(r => r.json()),
      fetch('/api/coach/programs').then(r => r.json()),
      fetch('/api/coach/message-templates').then(r => r.json()),
    ]).then(([res, frm, progRes, tpl]) => {
      setResources(Array.isArray(res) ? res : [])
      setForms(Array.isArray(frm) ? frm : [])
      setPrograms(Array.isArray(progRes) ? progRes : [])
      if (!tpl?.error) setMessageTemplates(tpl)
    })
  }, [templateId, isNew])

  async function createTemplate() {
    if (!newName.trim()) return
    setCreating(true)
    const res = await fetch('/api/coach/autoflows', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName, type: newType, total_steps: parseInt(newSteps) || 12 }),
    })
    const d = await res.json()
    if (d.id) router.replace(`/coach/autoflows/${d.id}`)
    else setCreating(false)
  }

  const readOnly = template?.read_only ?? false

  async function handleMakeCopy() {
    if (!template) return
    const res = await fetch('/api/coach/templates/clone', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ table: 'autoflow_templates', source_id: template.id }),
    })
    if (res.ok) {
      const { id } = await res.json()
      router.push(`/coach/autoflows/${id}`)
    }
  }

  async function save() {
    if (!template || readOnly) return
    setSaving(true)
    await fetch(`/api/coach/autoflows/${template.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: template.name,
        description: template.description,
        core_questions: template.core_questions,
        steps: template.steps,
        push_to_clients: pushToClients,
      }),
    })
    savedSnapshotRef.current = JSON.stringify(template)
    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const isDirty = template != null && savedSnapshotRef.current != null && JSON.stringify(template) !== savedSnapshotRef.current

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

  function confirmLeave(href: string) {
    if (!isDirty || confirm('You have unsaved changes. Leave without saving?')) {
      window.location.href = href
    }
  }

  async function duplicateTemplate() {
    if (!template) return
    const res = await fetch(`/api/coach/autoflows/${template.id}/duplicate`, { method: 'POST' })
    const d = await res.json()
    if (d.id) router.push(`/coach/autoflows/${d.id}`)
  }

  // Archive-or-delete now flows through DeleteTemplateDialog (state +
  // mount in JSX below). The button just opens the dialog.

  function updateStep(stepNum: number, patch: Partial<Step>) {
    if (!template) return
    setTemplate({
      ...template,
      steps: template.steps.map(s =>
        s.step_number === stepNum
          ? { ...s, resource_ids: s.resource_ids ?? [], form_id: s.form_id ?? null, tasks: s.tasks ?? [], ...patch }
          : s
      ),
    })
  }

  // Duplicate the step identified by step_number. Gives the copy a fresh
  // step_number (max + 1, appended to the end) so existing per-client
  // overrides for the source step stay attached to the original. The copy
  // gets fresh ids on its questions and tasks. Coach can rename + move
  // afterwards.
  function duplicateStep(stepNum: number) {
    if (!template) return
    const source = template.steps.find(s => s.step_number === stepNum)
    if (!source) return
    const nextNum = Math.max(0, ...template.steps.map(s => s.step_number)) + 1
    const copy: Step = {
      ...source,
      step_number: nextNum,
      title: source.title ? `${source.title} (copy)` : `Step ${nextNum}`,
      questions: source.questions.map(q => ({ ...q, id: crypto.randomUUID() })),
      tasks: (source.tasks ?? []).map(t => ({ ...t, id: crypto.randomUUID() })),
      // Preserve trigger semantics but if the source was on_step_complete
      // pointing at itself, that's nonsensical for the copy — reset to
      // day_offset trigger so the coach picks a sensible source.
      trigger_step_number: source.trigger_step_number === stepNum ? null : source.trigger_step_number,
      // Don't carry over program_link — duplicating a step that
      // auto-starts a program shouldn't silently create a second
      // automatic assignment of the same program the moment the copy
      // also goes due. The coach re-links it deliberately if that's
      // actually what they want.
      program_link: null,
      // Same reasoning as program_link — don't silently duplicate a
      // "calculate my targets" step.
      target_calc: null,
    }
    setTemplate({
      ...template,
      total_steps: nextNum,
      steps: [...template.steps, copy],
    })
    setActiveStep(nextNum)
    setTab('steps')
  }

  // Remove a step from the template. Trigger references to the deleted
  // step are reset to a day-offset trigger so we don't leave orphan
  // 'on_step_complete' edges. The step's id ceases to exist; saving the
  // template propagates to the DB (cascade in the PUT handler deletes
  // the autoflow_template_steps row + any client_autoflow_step_overrides
  // / responses keyed on that step_number).
  function deleteStep(stepNum: number) {
    if (!template) return
    const remaining = template.steps.filter(s => s.step_number !== stepNum)
    const repaired = remaining.map(s => (
      s.trigger_step_number === stepNum
        ? { ...s, trigger_type: 'day_offset' as const, trigger_step_number: null }
        : s
    ))

    // Close the gap the delete leaves, so the steps read 1, 2, 3 rather
    // than 1, 2, 4. Only safe while nobody is on the flow: step_number is
    // the key a client's answers, habits and calendar events hang off, so
    // shifting the numbers under a live flow would reattach their history
    // to whatever step now holds that number.
    const canRenumber = (template.active_clients ?? 0) === 0
    const ordered = [...repaired].sort((a, b) => a.step_number - b.step_number)
    const renumbered = canRenumber
      ? (() => {
          const map = new Map(ordered.map((s, i) => [s.step_number, i + 1]))
          return ordered.map((s, i) => ({
            ...s,
            step_number: i + 1,
            trigger_step_number: s.trigger_step_number != null
              ? map.get(s.trigger_step_number) ?? null
              : null,
          }))
        })()
      : repaired

    setTemplate({
      ...template,
      total_steps: renumbered.length,
      steps: renumbered,
    })
    if (canRenumber) {
      const stillThere = renumbered.some(s => s.step_number === activeStep)
      if (!stillThere) setActiveStep(renumbered[0]?.step_number ?? 1)
    }
    // If the deleted step was the active one, fall back to the lowest
    // remaining step (or 1 if none left).
    if (activeStep === stepNum) {
      const next = renumbered[0]?.step_number ?? 1
      setActiveStep(next)
    }
  }

  // Swap the step at sorted index `idx` with the neighbour at `idx + dir`.
  // We swap their step_number values (instead of resequencing) so per-client
  // overrides keyed on step_number stay attached to the same step. Any
  // trigger_step_number references in OTHER steps are remapped so they still
  // point at the same conceptual step after the swap.
  function moveStep(idx: number, dir: -1 | 1) {
    if (!template) return
    const sorted = [...template.steps].sort((a, b) => a.step_number - b.step_number)
    const target = idx + dir
    if (target < 0 || target >= sorted.length) return
    const a = sorted[idx]
    const b = sorted[target]
    const aNum = a.step_number
    const bNum = b.step_number
    const swapped = template.steps.map(s => {
      let newStepNum = s.step_number
      if (s.step_number === aNum) newStepNum = bNum
      else if (s.step_number === bNum) newStepNum = aNum
      let newTrigger = s.trigger_step_number
      if (newTrigger === aNum) newTrigger = bNum
      else if (newTrigger === bNum) newTrigger = aNum
      return { ...s, step_number: newStepNum, trigger_step_number: newTrigger }
    })
    setTemplate({ ...template, steps: swapped })
    // Follow the active step if the user moved it
    if (activeStep === aNum) setActiveStep(bNum)
    else if (activeStep === bNum) setActiveStep(aNum)
  }

  // Illustrative "Program: X — Week N of M" preview for the step list —
  // template-level only (no real client yet), computed from day_offset
  // deltas against the nearest earlier step that starts a program. Once a
  // real client is on this template, the actual week comes from their own
  // client_programs.start_date instead (see the per-client Flows tab).
  function activeProgramBadge(step: Step): string | null {
    if (!template) return null
    const starts = template.steps
      .filter(s => s.program_link?.program_id && s.day_offset <= step.day_offset)
      .sort((a, b) => b.day_offset - a.day_offset)
    for (const start of starts) {
      const program = programs.find(p => p.id === start.program_link!.program_id)
      if (!program) continue
      const weekIdx = Math.floor((step.day_offset - start.day_offset) / 7)
      if (weekIdx < program.week_count) {
        return `${program.name} — Week ${weekIdx + 1} of ${program.week_count}`
      }
    }
    return null
  }

  // ── New template creation form ────────────────────────────────────────────────
  if (isNew) {
    return (
      <div className="flex-1 flex flex-col">
        <div className="bg-white border-b px-6 py-4 flex items-center gap-3">
          <a href="/coach/autoflows" className="text-gray-400 hover:text-gray-700 transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
          </a>
          <h1 className="text-lg font-bold text-gray-900">New Autoflow</h1>
        </div>
        <main className="max-w-lg mx-auto w-full p-6 space-y-5">
          <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Flow name</label>
              <input
                value={newName}
                onChange={e => setNewName(e.target.value)}
                placeholder="e.g. 12-Week Check-in, New Client Onboarding"
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Type</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { value: 'weekly_checkin', label: 'Weekly Check-in', desc: 'Repeating weekly or fortnightly check-ins with progress questions' },
                  { value: 'onboarding', label: 'Onboarding', desc: 'Multi-stage onboarding flow (day 0, 3, 7, 14…)' },
                ].map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => {
                      setNewType(opt.value)
                      setNewSteps(opt.value === 'onboarding' ? '4' : '12')
                    }}
                    className={`text-left rounded-xl border p-3 transition-colors ${newType === opt.value ? 'border-gray-900 bg-gray-50' : 'border-gray-200 hover:border-gray-400'}`}
                  >
                    <p className="text-sm font-semibold text-gray-900">{opt.label}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{opt.desc}</p>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Number of {newType === 'onboarding' ? 'stages' : 'weeks'}
              </label>
              <input
                type="number"
                min={1}
                max={52}
                value={newSteps}
                onChange={e => setNewSteps(e.target.value)}
                className="w-24 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
              />
              <p className="text-xs text-gray-400 mt-1">
                {newType === 'onboarding'
                  ? 'Stages are spaced at days 0, 3, 7, 14 by default — you can customise offsets after creation.'
                  : 'Steps will be spaced 7 days apart. You can adjust offsets after creation.'}
              </p>
            </div>
            <button
              onClick={createTemplate}
              disabled={!newName.trim() || creating}
              className="w-full bg-blue-600 text-white py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {creating ? 'Creating…' : 'Create & edit →'}
            </button>
          </div>
        </main>
      </div>
    )
  }

  // ── Loading ───────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <p className="text-sm text-gray-400">Loading…</p>
      </div>
    )
  }

  if (!template) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <p className="text-sm text-gray-400">Template not found.</p>
      </div>
    )
  }

  const currentStep = template.steps.find(s => s.step_number === activeStep)

  // ── Editor ────────────────────────────────────────────────────────────────────
  return (
    <div className="flex-1 flex flex-col">
      {readOnly && (
        <div className="bg-blue-50 border-b border-blue-100 px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <svg className="w-5 h-5 text-blue-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
            <p className="text-sm text-gray-700">
              <span className="font-semibold">View only.</span> {template.org_name ? `Shared by ${template.org_name}.` : 'Shared by your organisation.'} Make a copy to customise.
            </p>
          </div>
          <button
            onClick={handleMakeCopy}
            className="flex-shrink-0 bg-blue-600 text-white px-4 py-1.5 rounded-lg text-xs font-semibold hover:bg-blue-700 transition-colors"
          >
            Make a copy
          </button>
        </div>
      )}
      {template.org_context && (
        <OrgPublisherBanner
          ctx={template.org_context}
          pushClientsLabel="Toggle Push to clients to also update active client flows."
        />
      )}
      {/* Header */}
      <div className="bg-white border-b px-6 py-4 flex items-center justify-between gap-4">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <button onClick={() => confirmLeave('/coach/autoflows')} className="text-gray-400 hover:text-gray-700 transition-colors mt-1">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
          </button>
          <div className="flex flex-col min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <input
                value={template.name}
                onChange={e => setTemplate({ ...template, name: e.target.value })}
                placeholder="Flow name"
                className="text-lg font-bold text-gray-900 bg-transparent border-none focus:outline-none focus:ring-0 min-w-0 placeholder:text-gray-300"
              />
              <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full capitalize flex-shrink-0">
                {template.type === 'weekly_checkin' ? 'Weekly check-in' : 'Onboarding'} · {template.steps.length} steps
              </span>
            </div>
            <input
              value={template.description ?? ''}
              onChange={e => setTemplate({ ...template, description: e.target.value })}
              placeholder="Add a short description shown on the flows list…"
              className="text-xs text-gray-500 bg-transparent border-none focus:outline-none focus:ring-0 mt-0.5 -ml-0 placeholder:text-gray-300"
              disabled={readOnly}
            />
            {template.org_context && <CopiedFromOrgSubtitle ctx={template.org_context} />}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {!isNew && <ProgramLinkPanel autoflowId={templateId} />}
          <a
            href="/coach/check-ins/message-templates"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-gray-400 hover:text-gray-700 transition-colors px-2 flex items-center gap-1"
            title="Edit the wording for automated flag messages"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6h-8.5l-1-1H5a2 2 0 00-2 2zm9-13.5V9" /></svg>
            Message templates
          </a>
          <button
            onClick={duplicateTemplate}
            className="text-xs text-gray-400 hover:text-gray-700 transition-colors px-2 flex items-center gap-1"
            title="Duplicate this flow"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
            Duplicate
          </button>
          <button
            onClick={() => setArchiveDialogOpen(true)}
            className="text-xs text-gray-400 hover:text-red-500 transition-colors px-2"
            title="Archive or delete this autoflow"
          >
            Delete
          </button>
          <label className="flex items-center gap-1.5 cursor-pointer select-none" title="When on, saving will update active client flows using this template">
            <button
              type="button"
              onClick={() => setPushToClients(v => !v)}
              className={`relative w-8 h-4 rounded-full transition-colors flex-shrink-0 ${pushToClients ? 'bg-blue-600' : 'bg-gray-200'}`}
            >
              <span className={`absolute top-0.5 left-0.5 w-3 h-3 bg-white rounded-full shadow transition-transform ${pushToClients ? 'translate-x-4' : ''}`} />
            </button>
            <span className="text-xs text-gray-500 hidden sm:block">Push to clients</span>
          </label>
          {isDirty && !saving && (
            <span className="text-xs text-amber-600 font-medium hidden sm:block" title="You have unsaved changes">
              Unsaved changes
            </span>
          )}
          <button
            onClick={save}
            disabled={saving}
            className="bg-blue-600 text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {saving ? 'Saving…' : saved ? 'Saved!' : 'Save'}
          </button>
        </div>
      </div>

      <div className="flex-1 flex min-h-0">
        {/* Left: tab selector */}
        {/* Stays put while the step editor scrolls — a step with tasks,
            resources and questions runs well past a screen, and the step list
            used to scroll away with it, so switching steps meant scrolling
            back to the top first.
            self-start matters: a flex child stretches to full height by
            default, which leaves sticky nothing to travel against. The list
            gets its own scrollbar for templates with many steps. */}
        <aside className="w-56 bg-white border-r flex-shrink-0 p-3 space-y-0.5 sticky top-0 self-start max-h-screen overflow-y-auto">
          <button
            onClick={() => setTab('core')}
            className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors ${tab === 'core' ? 'bg-gray-100 text-gray-900' : 'text-gray-500 hover:bg-gray-50'}`}
          >
            Core questions
            <p className="text-xs font-normal text-gray-400 mt-0.5">{template.core_questions.length} questions — shown every step</p>
          </button>
          <div className="pt-2 pb-1">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide px-3">Steps</p>
          </div>
          {[...template.steps].sort((a, b) => a.step_number - b.step_number).map((s, i, arr) => (
            <div
              key={s.step_number}
              className={`group relative w-full rounded-lg transition-colors ${tab === 'steps' && activeStep === s.step_number ? 'bg-gray-100' : 'hover:bg-gray-50'}`}
            >
              <button
                onClick={() => { setActiveStep(s.step_number); setTab('steps') }}
                className={`w-full text-left pl-3 pr-12 py-2 text-sm ${tab === 'steps' && activeStep === s.step_number ? 'text-gray-900 font-medium' : 'text-gray-500'}`}
              >
                {s.title || `Step ${s.step_number}`}
                <span className="text-[11px] text-gray-400 ml-1">
                  {s.trigger_type === 'on_step_complete'
                    ? `· after step ${s.trigger_step_number ?? '?'}`
                    : `· day ${s.day_offset}`}
                </span>
                {activeProgramBadge(s) && (
                  <span className="block text-[10px] text-blue-500 mt-0.5 truncate">{activeProgramBadge(s)}</span>
                )}
              </button>
              {!readOnly && (
                <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); duplicateStep(s.step_number) }}
                    className="text-gray-300 hover:text-blue-600 p-0.5"
                    title="Duplicate this step"
                  >
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                  </button>
                  <div className="flex flex-col">
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); moveStep(i, -1) }}
                      disabled={i === 0}
                      className="text-gray-300 hover:text-gray-700 disabled:opacity-30 disabled:hover:text-gray-300 p-0.5"
                      title="Move up"
                    >
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 15l7-7 7 7" /></svg>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); moveStep(i, 1) }}
                      disabled={i === arr.length - 1}
                      className="text-gray-300 hover:text-gray-700 disabled:opacity-30 disabled:hover:text-gray-300 p-0.5"
                      title="Move down"
                    >
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" /></svg>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      const label = s.title || `Step ${s.step_number}`
                      if (!confirm(`Remove "${label}" from this autoflow?\n\nThis affects every client on this template — their responses for this step will be deleted when you save. Use the per-client editor instead to remove the step for just one client.`)) return
                      deleteStep(s.step_number)
                    }}
                    disabled={arr.length <= 1}
                    className="text-gray-300 hover:text-red-500 disabled:opacity-30 disabled:hover:text-gray-300 p-0.5"
                    title={arr.length <= 1 ? 'Can\'t delete the only step' : 'Delete this step'}
                  >
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                  </button>
                </div>
              )}
            </div>
          ))}
          <button
            onClick={() => {
              const nextNum = template.steps.length + 1
              const lastStep = template.steps[template.steps.length - 1]
              const newStep: Step = {
                step_number: nextNum,
                title: `Step ${nextNum}`,
                description: '',
                questions: [],
                day_offset: lastStep ? lastStep.day_offset + 7 : 0,
                trigger_type: 'day_offset',
                trigger_step_number: null,
                resource_ids: [],
                form_id: null,
                form_save_to_file: false,
                tasks: [],
                automated_message: '',
                protocol_section: null,
                habit: null,
                program_link: null,
                target_calc: null,
                include_core_questions: true,
              }
              setTemplate({
                ...template,
                total_steps: nextNum,
                steps: [...template.steps, newStep],
              })
              setActiveStep(nextNum)
              setTab('steps')
            }}
            className="w-full text-left px-3 py-2 rounded-lg text-xs text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors flex items-center gap-1.5 mt-1"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
            Add step
          </button>
        </aside>

        {/* Right: editor panel */}
        <main className="flex-1 overflow-y-auto p-6">
          {tab === 'core' && (
            <div className="max-w-2xl space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-gray-900">Core questions</h2>
                <p className="text-xs text-gray-500 mt-0.5">These appear on every step of this flow that has "Include core questions" switched on, before that step's own questions.</p>
              </div>
              <KeywordWatchlistNote />
              <QuestionList
                questions={template.core_questions}
                onChange={qs => setTemplate({ ...template, core_questions: qs })}
                emptyText="No core questions yet. Add questions that apply to every check-in."
                showFlagEditor
                messageTemplates={messageTemplates}
              />
            </div>
          )}

          {tab === 'steps' && currentStep && (
            <div className="max-w-2xl space-y-5">
              <div className="flex items-start gap-4">
                <div className="flex-1 space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Step title</label>
                    <input
                      value={currentStep.title}
                      onChange={e => updateStep(activeStep, { title: e.target.value })}
                      placeholder={`Step ${activeStep}`}
                      className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Description (optional)</label>
                    <textarea
                      value={currentStep.description ?? ''}
                      onChange={e => updateStep(activeStep, { description: e.target.value })}
                      placeholder="Optional intro text shown to the client…"
                      rows={2}
                      className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none resize-none"
                    />
                  </div>
                  {/* Step trigger */}
                  <div className="space-y-2.5">
                    <label className="block text-xs font-medium text-gray-700">Step trigger</label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => updateStep(activeStep, { trigger_type: 'day_offset' })}
                        className={`flex-1 text-xs font-medium px-3 py-2 rounded-xl border transition-colors ${(currentStep.trigger_type ?? 'day_offset') === 'day_offset' ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-600 hover:border-gray-300'}`}
                      >
                        On day X
                      </button>
                      <button
                        type="button"
                        onClick={() => updateStep(activeStep, { trigger_type: 'on_step_complete' })}
                        className={`flex-1 text-xs font-medium px-3 py-2 rounded-xl border transition-colors ${currentStep.trigger_type === 'on_step_complete' ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-600 hover:border-gray-300'}`}
                      >
                        After step completes
                      </button>
                    </div>

                    {currentStep.trigger_type === 'on_step_complete' ? (
                      <div>
                        <label className="block text-xs text-gray-500 mb-1">Unlock when this step is completed:</label>
                        <select
                          value={currentStep.trigger_step_number ?? ''}
                          onChange={e => updateStep(activeStep, { trigger_step_number: e.target.value ? parseInt(e.target.value) : null })}
                          className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none bg-white"
                        >
                          <option value="">— Select a step —</option>
                          {template.steps
                            .filter(s => s.step_number !== activeStep)
                            .map(s => (
                              <option key={s.step_number} value={s.step_number}>
                                Step {s.step_number}{s.title ? ` — ${s.title}` : ''}
                              </option>
                            ))}
                        </select>
                        <p className="text-[11px] text-gray-400 mt-1">This step becomes available immediately once the selected step is submitted.</p>
                      </div>
                    ) : (
                      <div>
                        <label className="block text-xs text-gray-500 mb-1">Days from flow start date:</label>
                        <input
                          type="number"
                          min={0}
                          value={currentStep.day_offset}
                          onChange={e => updateStep(activeStep, { day_offset: parseInt(e.target.value) || 0 })}
                          className="w-24 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {template.core_questions.length > 0 && (
                <label className="flex items-start gap-2.5 text-xs text-gray-600 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={currentStep.include_core_questions}
                    onChange={e => updateStep(activeStep, { include_core_questions: e.target.checked })}
                    className="rounded mt-0.5"
                  />
                  <span>
                    <span className="font-medium text-gray-800">Include core questions on this step</span>
                    <span className="block text-gray-400 mt-0.5">When off, this step only asks the step-specific questions below — useful for a baseline or wrap-up step that shouldn't repeat the weekly questions.</span>
                  </span>
                </label>
              )}

              <div>
                <h3 className="text-sm font-semibold text-gray-900 mb-1">Step-specific questions</h3>
                <p className="text-xs text-gray-500 mb-3">
                  These are unique to this step.{' '}
                  {currentStep.include_core_questions ? 'Core questions always appear above these.' : 'Core questions are turned off for this step.'}
                </p>
                <QuestionList
                  questions={currentStep.questions}
                  onChange={qs => updateStep(activeStep, { questions: qs })}
                  emptyText={currentStep.include_core_questions ? 'No step-specific questions. Core questions will still appear.' : 'No questions on this step yet.'}
                  showFlagEditor
                  messageTemplates={messageTemplates}
                />
              </div>

              {/* Tasks checklist */}
              <div className="border border-gray-200 rounded-2xl p-4 space-y-3 bg-white">
                <div>
                  <h3 className="text-sm font-semibold text-gray-900">Tasks</h3>
                  <p className="text-xs text-gray-500 mt-0.5">Checklist items the client ticks off as part of this step.</p>
                </div>
                <div className="space-y-2">
                  {(currentStep.tasks ?? []).map((task, i) => {
                    const taskList = currentStep.tasks ?? []
                    function moveTask(from: number, to: number) {
                      if (to < 0 || to >= taskList.length) return
                      const tasks = [...taskList]
                      const [moved] = tasks.splice(from, 1)
                      tasks.splice(to, 0, moved)
                      updateStep(activeStep, { tasks })
                    }
                    return (
                      <TaskCard
                        key={task.id}
                        task={task}
                        resources={resources}
                        forms={forms}
                        canMoveUp={i > 0}
                        canMoveDown={i < taskList.length - 1}
                        onMoveUp={() => moveTask(i, i - 1)}
                        onMoveDown={() => moveTask(i, i + 1)}
                        onChange={updated => {
                          const tasks = [...taskList]
                          tasks[i] = updated
                          updateStep(activeStep, { tasks })
                        }}
                        onDelete={() => updateStep(activeStep, { tasks: taskList.filter((_, j) => j !== i) })}
                      />
                    )
                  })}
                  <button
                    onClick={() => updateStep(activeStep, { tasks: [...(currentStep.tasks ?? []), { id: crypto.randomUUID(), label: '' }] })}
                    className="text-xs text-gray-500 hover:text-gray-800 border border-dashed border-gray-200 rounded-xl py-2 px-3 w-full transition-colors">
                    + Add task
                  </button>
                </div>
              </div>

              {/* Resources */}
              <div className="border border-gray-200 rounded-2xl p-4 space-y-3 bg-white">
                <div>
                  <h3 className="text-sm font-semibold text-gray-900">Resources</h3>
                  <p className="text-xs text-gray-500 mt-0.5">Resources from your library to share with the client in this step — shown in this order, top first.</p>
                </div>
                {resources.length === 0 ? (
                  <p className="text-xs text-gray-400">No resources in your library yet. <a href="/coach/resources" target="_blank" className="text-blue-500 underline">Add resources →</a></p>
                ) : (() => {
                  const selectedIds = currentStep.resource_ids ?? []
                  const resourceById = Object.fromEntries(resources.map(r => [r.id, r]))
                  const selectedResources = selectedIds.map(id => resourceById[id]).filter(Boolean) as CoachResource[]
                  const unselected = resources.filter(r => !selectedIds.includes(r.id))

                  function moveResource(resourceId: string, direction: -1 | 1) {
                    const from = selectedIds.indexOf(resourceId)
                    const to = from + direction
                    if (from === -1 || to < 0 || to >= selectedIds.length) return
                    const ids = [...selectedIds]
                    const [moved] = ids.splice(from, 1)
                    ids.splice(to, 0, moved)
                    updateStep(activeStep, { resource_ids: ids })
                  }
                  function removeResource(id: string) {
                    updateStep(activeStep, { resource_ids: selectedIds.filter(rid => rid !== id) })
                  }
                  function addResource(id: string) {
                    updateStep(activeStep, { resource_ids: [...selectedIds, id] })
                  }

                  return (
                    <>
                      {selectedResources.length > 0 && (
                        <div className="space-y-1.5">
                          {selectedResources.map((r) => {
                            const trueIndex = selectedIds.indexOf(r.id)
                            return (
                            <div key={r.id} className="flex items-center gap-2 rounded-xl border border-blue-400 bg-blue-50 px-3 py-2">
                              <div className="flex flex-col flex-shrink-0 -my-1">
                                <button
                                  onClick={() => moveResource(r.id, -1)}
                                  disabled={trueIndex === 0}
                                  className="text-blue-300 hover:text-blue-600 disabled:opacity-25 disabled:hover:text-blue-300 transition-colors p-0.5"
                                  title="Move up — shows earlier to the client"
                                >
                                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 15l7-7 7 7" /></svg>
                                </button>
                                <button
                                  onClick={() => moveResource(r.id, 1)}
                                  disabled={trueIndex === selectedIds.length - 1}
                                  className="text-blue-300 hover:text-blue-600 disabled:opacity-25 disabled:hover:text-blue-300 transition-colors p-0.5"
                                  title="Move down — shows later to the client"
                                >
                                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" /></svg>
                                </button>
                              </div>
                              <span className="text-sm">{r.type === 'link' ? '🔗' : r.type === 'video' ? '🎬' : r.type === 'pdf' ? '📄' : '📝'}</span>
                              <span className="text-sm font-medium text-gray-900 flex-1 truncate">{r.name}</span>
                              {r.coach_resource_folders && (
                                <span className="text-xs text-gray-400 flex-shrink-0">{r.coach_resource_folders.icon} {r.coach_resource_folders.name}</span>
                              )}
                              <button onClick={() => removeResource(r.id)} className="text-gray-300 hover:text-red-400 transition-colors flex-shrink-0">
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                              </button>
                            </div>
                            )
                          })}
                        </div>
                      )}

                      {unselected.length > 0 && (
                        <details className="group">
                          <summary className="text-xs text-gray-500 hover:text-gray-800 cursor-pointer select-none border border-dashed border-gray-200 rounded-xl py-2 px-3 list-none">
                            + Add a resource
                          </summary>
                          <div className="space-y-1.5 mt-2">
                            {unselected.map(r => (
                              <button
                                key={r.id}
                                onClick={() => addResource(r.id)}
                                className="w-full flex items-center gap-2.5 rounded-xl border border-gray-200 hover:border-gray-300 px-3 py-2 text-left transition-colors"
                              >
                                <span className="text-sm">{r.type === 'link' ? '🔗' : r.type === 'video' ? '🎬' : r.type === 'pdf' ? '📄' : '📝'}</span>
                                <span className="text-sm font-medium text-gray-900 flex-1 truncate">{r.name}</span>
                                {r.coach_resource_folders && (
                                  <span className="text-xs text-gray-400 flex-shrink-0">{r.coach_resource_folders.icon} {r.coach_resource_folders.name}</span>
                                )}
                              </button>
                            ))}
                          </div>
                        </details>
                      )}
                    </>
                  )
                })()}
              </div>

              {/* Linked form */}
              <div className="border border-gray-200 rounded-2xl p-4 space-y-3 bg-white">
                <div>
                  <h3 className="text-sm font-semibold text-gray-900">Linked form</h3>
                  <p className="text-xs text-gray-500 mt-0.5">Attach a form for the client to fill out as part of this step.</p>
                </div>
                {forms.length === 0 ? (
                  <p className="text-xs text-gray-400">No forms yet. <a href="/coach/forms" target="_blank" className="text-blue-500 underline">Create a form →</a></p>
                ) : (
                  <>
                    <select
                      value={currentStep.form_id ?? ''}
                      onChange={e => updateStep(activeStep, { form_id: e.target.value || null })}
                      className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none bg-white"
                    >
                      <option value="">No form linked</option>
                      {forms.map(f => <option key={f.id} value={f.id}>{f.title}</option>)}
                    </select>
                    {currentStep.form_id && (
                      <label className="flex items-center gap-3 cursor-pointer select-none">
                        <div
                          onClick={() => updateStep(activeStep, { form_save_to_file: !currentStep.form_save_to_file })}
                          className={`relative w-9 h-5 rounded-full transition-colors flex-shrink-0 ${currentStep.form_save_to_file ? 'bg-blue-600' : 'bg-gray-200'}`}
                        >
                          <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${currentStep.form_save_to_file ? 'translate-x-4' : ''}`} />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-gray-800">Save to client files on completion</p>
                          <p className="text-xs text-gray-500">Completed responses will be saved to the client&apos;s file for the coach to review.</p>
                        </div>
                      </label>
                    )}
                  </>
                )}
              </div>

              {/* Protocol note for this step */}
              <div className="border border-gray-200 rounded-2xl p-4 space-y-3 bg-white">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900">Protocol note</h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Shown on the client&apos;s dashboard only while this step is due — disappears once it&apos;s completed or the next step takes over.
                    </p>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer select-none flex-shrink-0">
                    <div
                      onClick={() => updateStep(activeStep, { protocol_section: currentStep.protocol_section ? null : { title: '', content: '' } })}
                      className={`relative w-9 h-5 rounded-full transition-colors ${currentStep.protocol_section ? 'bg-blue-600' : 'bg-gray-200'}`}
                    >
                      <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${currentStep.protocol_section ? 'translate-x-4' : ''}`} />
                    </div>
                  </label>
                </div>
                {currentStep.protocol_section && (
                  <PathModeSection<ProtocolSection>
                    value={currentStep.protocol_section}
                    onChange={next => updateStep(activeStep, { protocol_section: next })}
                    empty={() => ({ title: '', content: '' })}
                    renderFields={(v, set) => (
                      <>
                        <input
                          value={v.title}
                          onChange={e => set({ ...v, title: e.target.value })}
                          placeholder="e.g. Sleep, Stress Management, Lifestyle…"
                          className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
                        />
                        <textarea
                          value={v.content}
                          onChange={e => set({ ...v, content: e.target.value })}
                          placeholder="Notes, guidelines, or instructions for this step…"
                          rows={3}
                          className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </>
                    )}
                  />
                )}
              </div>

              {/* Trackable habit for this step */}
              <div className="border border-gray-200 rounded-2xl p-4 space-y-3 bg-white">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900">Habit</h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Added as a real, trackable habit on the client&apos;s Habits tab the moment this step is due — deactivated automatically once it&apos;s completed or the next step takes over.
                    </p>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer select-none flex-shrink-0">
                    <div
                      onClick={() => updateStep(activeStep, { habit: currentStep.habit ? null : { name: '', icon: '✓', unit: 'times', target: 1 } })}
                      className={`relative w-9 h-5 rounded-full transition-colors ${currentStep.habit ? 'bg-blue-600' : 'bg-gray-200'}`}
                    >
                      <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${currentStep.habit ? 'translate-x-4' : ''}`} />
                    </div>
                  </label>
                </div>
                {currentStep.habit && (
                  <PathModeSection<StepHabit>
                    value={currentStep.habit}
                    onChange={next => updateStep(activeStep, { habit: next })}
                    empty={() => ({ name: '', icon: '✓', unit: 'times', target: 1 })}
                    renderFields={(v, set) => (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div className="col-span-2 sm:col-span-1">
                          <label className="block text-[11px] text-gray-500 mb-1">Icon</label>
                          <IconPicker value={v.icon} onChange={icon => set({ ...v, icon })} />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                          <label className="block text-[11px] text-gray-500 mb-1">Name</label>
                          <input
                            value={v.name}
                            onChange={e => set({ ...v, name: e.target.value })}
                            placeholder="e.g. Cold Shower"
                            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-gray-500 mb-1">Target</label>
                          <input
                            type="number"
                            min={1}
                            value={v.target}
                            onChange={e => set({ ...v, target: parseInt(e.target.value) || 1 })}
                            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-gray-500 mb-1">Unit</label>
                          <input
                            value={v.unit}
                            onChange={e => set({ ...v, unit: e.target.value })}
                            placeholder="times"
                            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none"
                          />
                        </div>
                      </div>
                    )}
                  />
                )}
              </div>

              {/* Start a program here */}
              <div className="border border-gray-200 rounded-2xl p-4 space-y-3 bg-white">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900">Start a program here</h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Assigns the real program to the client the moment this step is due — not just a label, an
                      actual assignment, same as doing it by hand. Runs alongside anything else already active.
                    </p>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer select-none flex-shrink-0">
                    <div
                      onClick={() => updateStep(activeStep, { program_link: currentStep.program_link ? null : { program_id: '' } })}
                      className={`relative w-9 h-5 rounded-full transition-colors ${currentStep.program_link ? 'bg-blue-600' : 'bg-gray-200'}`}
                    >
                      <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${currentStep.program_link ? 'translate-x-4' : ''}`} />
                    </div>
                  </label>
                </div>
                {currentStep.program_link && (
                  programs.length === 0 ? (
                    <p className="text-xs text-gray-400">No programs in your library yet. <a href="/coach/programs" target="_blank" className="text-blue-500 underline">Create one →</a></p>
                  ) : (
                    <select
                      value={currentStep.program_link.program_id}
                      onChange={e => updateStep(activeStep, { program_link: { program_id: e.target.value } })}
                      className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none bg-white"
                    >
                      <option value="">Choose a program…</option>
                      {programs.map(p => (
                        <option key={p.id} value={p.id}>{p.name} ({p.week_count} week{p.week_count === 1 ? '' : 's'})</option>
                      ))}
                    </select>
                  )
                )}
              </div>

              {/* Calculate targets + assign a meal plan */}
              <div className="border border-gray-200 rounded-2xl p-4 space-y-3 bg-white">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900">Calculate targets</h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Shows the client a TDEE/macro calculator on this step. On submit, their result becomes
                      their real daily target, and — if they don&apos;t already have an active meal plan — the
                      closest-matching plan from your library is auto-assigned as a starting point.
                    </p>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer select-none flex-shrink-0">
                    <div
                      onClick={() => updateStep(activeStep, { target_calc: currentStep.target_calc ? null : { note: '' } })}
                      className={`relative w-9 h-5 rounded-full transition-colors ${currentStep.target_calc ? 'bg-blue-600' : 'bg-gray-200'}`}
                    >
                      <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${currentStep.target_calc ? 'translate-x-4' : ''}`} />
                    </div>
                  </label>
                </div>
                {currentStep.target_calc && (
                  <div>
                    <label className="block text-[11px] text-gray-500 mb-1">Note shown under the result (optional)</label>
                    <textarea
                      value={currentStep.target_calc.note ?? ''}
                      onChange={e => updateStep(activeStep, { target_calc: { note: e.target.value } })}
                      placeholder="e.g. This is a guide based on your data and goals — your coach can fine-tune it anytime."
                      rows={2}
                      className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                )}
              </div>

              {/* Automated message */}
              <div className="border border-gray-200 rounded-2xl p-4 space-y-3 bg-white">
                <div>
                  <h3 className="text-sm font-semibold text-gray-900">Automated message</h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    A message automatically sent to the client in chat when this step becomes available.
                    Leave blank to send nothing.
                  </p>
                </div>
                <textarea
                  value={currentStep.automated_message ?? ''}
                  onChange={e => updateStep(activeStep, { automated_message: e.target.value })}
                  placeholder="e.g. Hi! Your Week 1 check-in is now ready. Tap the link in your dashboard to get started 💪"
                  rows={3}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          )}
        </main>
      </div>

      {archiveDialogOpen && template && (
        <DeleteTemplateDialog
          table="autoflow_templates"
          templateId={template.id}
          templateName={template.name}
          hardDeleteUrl={`/api/coach/autoflows/${template.id}`}
          onClose={() => setArchiveDialogOpen(false)}
          onRemoved={() => {
            setArchiveDialogOpen(false)
            router.push('/coach/autoflows')
          }}
        />
      )}
    </div>
  )
}
