'use client'

import { useState } from 'react'

export default function DuplicateFormButton({ formId }: { formId: string }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  return (
    <button
      onClick={async () => {
        setBusy(true)
        setError(null)
        try {
          const res = await fetch(`/api/coach/forms/${formId}/duplicate`, { method: 'POST' })
          if (!res.ok) {
            const data = await res.json().catch(() => ({}))
            throw new Error(data.error || 'Could not duplicate this form.')
          }
          const { id } = await res.json()
          // Straight into the copy — duplicating is nearly always the first
          // step of editing it.
          window.location.href = `/coach/forms/${id}/edit`
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Could not duplicate this form.')
          setBusy(false)
        }
      }}
      disabled={busy}
      title={error ?? 'Make a copy of this form, questions and all'}
      className={`text-xs font-medium border px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50 ${
        error
          ? 'text-red-600 border-red-200 hover:bg-red-50'
          : 'text-gray-600 border-gray-200 hover:bg-gray-50'
      }`}
    >
      {busy ? 'Duplicating…' : error ? 'Failed — retry' : 'Duplicate'}
    </button>
  )
}
