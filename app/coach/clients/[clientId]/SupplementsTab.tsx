'use client'

import { useState, useEffect, useRef } from 'react'

// ── Supplements Tab ───────────────────────────────────────────────────────────

type LibSupplement = {
  id: string; coach_id: string | null; name: string
  default_dosage: string | null; benefits: string | null; brand_url: string | null; considerations: string | null
  created_at?: string | null
}

type LibrarySort = 'az' | 'newest' | 'oldest'

const LIBRARY_SORTS: { value: LibrarySort; label: string }[] = [
  { value: 'az', label: 'A–Z' },
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
]
type ClientSupplement = {
  id: string; supplement_id: string | null; name: string
  dosage: string | null; benefits: string | null; brand_url: string | null; notes: string | null; considerations: string | null
}

export default function SupplementsTab({ clientId }: { clientId: string }) {
  const [library, setLibrary] = useState<LibSupplement[]>([])
  const [assigned, setAssigned] = useState<ClientSupplement[]>([])
  const [loading, setLoading] = useState(true)
  const [newName, setNewName] = useState('')
  const [newDosage, setNewDosage] = useState('')
  const [newBenefits, setNewBenefits] = useState('')
  const [newBrandUrl, setNewBrandUrl] = useState('')
  const [newConsiderations, setNewConsiderations] = useState('')
  const [librarySearch, setLibrarySearch] = useState('')
  const [librarySort, setLibrarySort] = useState<LibrarySort>('az')
  const [addingCustom, setAddingCustom] = useState(false)
  const [saving, setSaving] = useState(false)
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set())
  const [editingLibId, setEditingLibId] = useState<string | null>(null)
  const [libEdits, setLibEdits] = useState<Partial<LibSupplement>>({})
  const saveTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  function toggleExpanded(id: string) {
    setExpandedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
  }

  function startEditLib(sup: LibSupplement) {
    setEditingLibId(sup.id)
    setLibEdits({ name: sup.name, default_dosage: sup.default_dosage ?? '', benefits: sup.benefits ?? '', brand_url: sup.brand_url ?? '', considerations: sup.considerations ?? '' })
  }

  async function saveLibEdit(id: string) {
    const res = await fetch(`/api/coach/supplements/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(libEdits),
    })
    if (res.ok) {
      const updated = await res.json()
      setLibrary(p => p.map(s => s.id === id ? updated : s))
    }
    setEditingLibId(null)
  }

  async function deleteLib(id: string) {
    await fetch(`/api/coach/supplements/${id}`, { method: 'DELETE' })
    setLibrary(p => p.filter(s => s.id !== id))
  }

  useEffect(() => {
    Promise.all([
      fetch('/api/coach/supplements').then(r => r.json()),
      fetch(`/api/coach/clients/${clientId}/supplements`).then(r => r.json()),
    ]).then(([lib, asgn]) => {
      setLibrary(Array.isArray(lib) ? lib : [])
      setAssigned(Array.isArray(asgn) ? asgn : [])
    }).finally(() => setLoading(false))
  }, [clientId])

  async function assign(sup: LibSupplement) {
    const res = await fetch(`/api/coach/clients/${clientId}/supplements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        supplement_id: sup.id,
        name: sup.name,
        dosage: sup.default_dosage,
        benefits: sup.benefits,
        brand_url: sup.brand_url,
        considerations: sup.considerations,
      }),
    })
    const d = await res.json()
    if (res.ok) setAssigned(p => [...p, d])
  }

  async function addCustom() {
    if (!newName.trim()) return
    setSaving(true)
    const libRes = await fetch('/api/coach/supplements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName.trim(), default_dosage: newDosage, benefits: newBenefits, brand_url: newBrandUrl, considerations: newConsiderations }),
    })
    const libData = await libRes.json()
    if (libRes.ok) setLibrary(p => [...p, libData])
    setNewName(''); setNewDosage(''); setNewBenefits(''); setNewBrandUrl(''); setNewConsiderations('')
    setAddingCustom(false)
    setSaving(false)
  }

  function patchField(id: string, field: string, value: string) {
    setAssigned(p => p.map(s => s.id === id ? { ...s, [field]: value } : s))
    if (saveTimers.current[id]) clearTimeout(saveTimers.current[id])
    saveTimers.current[id] = setTimeout(() => {
      fetch(`/api/coach/clients/${clientId}/supplements/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: value }),
      })
    }, 800)
  }

  async function remove(id: string) {
    setAssigned(p => p.filter(s => s.id !== id))
    await fetch(`/api/coach/clients/${clientId}/supplements/${id}`, { method: 'DELETE' })
  }

  const assignedIds = new Set(assigned.map(a => a.supplement_id).filter(Boolean))

  // Searching the library by name, and by what a supplement is FOR —
  // typing "sleep" should surface magnesium even though the word isn't in
  // its name. Name matches rank above benefit matches so the obvious
  // answer to "magnes" is still the first row.
  // The API orders by created_at, but its dedupe-by-name pass rebuilds the
  // list and scrambles that order on the way through, so the library
  // arrived in no meaningful sequence at all. Sorting here fixes it and
  // gives the coach the choice.
  //
  // A–Z is the default: this is a list you come to looking for a specific
  // supplement. Newest is for finding the one you just added.
  const sortedLibrary = [...library].sort((a, b) => {
    if (librarySort === 'az') return a.name.localeCompare(b.name)
    const at = a.created_at ? Date.parse(a.created_at) : 0
    const bt = b.created_at ? Date.parse(b.created_at) : 0
    // Same-day additions have nothing to separate them, so fall back to
    // name rather than letting them shuffle between renders.
    if (at === bt) return a.name.localeCompare(b.name)
    return librarySort === 'newest' ? bt - at : at - bt
  })

  const q = librarySearch.trim().toLowerCase()
  const visibleLibrary = !q
    ? sortedLibrary
    : sortedLibrary
        .map(sup => {
          const name = sup.name.toLowerCase()
          if (name.startsWith(q)) return { sup, rank: 0 }
          if (name.includes(q)) return { sup, rank: 1 }
          if ((sup.benefits ?? '').toLowerCase().includes(q)) return { sup, rank: 2 }
          return null
        })
        .filter((m): m is { sup: LibSupplement; rank: number } => m !== null)
        .sort((a, b) => a.rank - b.rank)
        .map(m => m.sup)

  if (loading) return <div className="py-10 text-center text-sm text-gray-400">Loading…</div>

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Library */}
        <div className="bg-white rounded-2xl border p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-900">Supplement Library</h3>
            <button onClick={() => setAddingCustom(v => !v)} className="text-xs text-blue-600 hover:text-blue-800 font-medium">
              {addingCustom ? 'Cancel' : '+ Add Custom'}
            </button>
          </div>

          {addingCustom && (
            <div className="space-y-2 bg-blue-50 rounded-xl p-3">
              <input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Supplement name *"
                className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500" />
              <input value={newDosage} onChange={e => setNewDosage(e.target.value)} placeholder="Default dosage"
                className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500" />
              <textarea value={newBenefits} onChange={e => setNewBenefits(e.target.value)} placeholder="Benefits / description" rows={2}
                className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
              <input value={newBrandUrl} onChange={e => setNewBrandUrl(e.target.value)} placeholder="Brand URL (optional)"
                className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500" />
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 space-y-1.5">
                <p className="text-[11px] font-semibold text-amber-700 flex items-center gap-1">
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  Considerations — coach only, not shown to client
                </p>
                <textarea value={newConsiderations} onChange={e => setNewConsiderations(e.target.value)}
                  placeholder="Contraindications, cautions, interactions…" rows={2}
                  className="w-full text-sm border border-amber-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none" />
              </div>
              <button onClick={addCustom} disabled={saving || !newName.trim()}
                className="w-full py-2 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
                {saving ? 'Saving…' : 'Save to Library'}
              </button>
            </div>
          )}

          <div className="relative">
            <svg className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
            </svg>
            <input
              value={librarySearch}
              onChange={e => setLibrarySearch(e.target.value)}
              placeholder="Search by name, or what it's for…"
              className="w-full text-sm border border-gray-200 rounded-lg pl-9 pr-8 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {librarySearch && (
              <button
                onClick={() => setLibrarySearch('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center rounded text-gray-400 hover:text-gray-600 hover:bg-gray-100"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-gray-400">
              {q
                ? (visibleLibrary.length === 0 ? 'No matches' : `${visibleLibrary.length} of ${library.length}`)
                : `${library.length} supplements`}
            </p>
            {/* Sorting is pointless while a search is ranking by relevance,
                so it steps out of the way rather than fighting it. */}
            {!q && (
              <div className="flex items-center gap-1">
                <span className="text-xs text-gray-400">Sort</span>
                <div className="flex rounded-lg border border-gray-200 overflow-hidden">
                  {LIBRARY_SORTS.map(opt => (
                    <button
                      key={opt.value}
                      onClick={() => setLibrarySort(opt.value)}
                      aria-pressed={librarySort === opt.value}
                      className={`px-2.5 py-1 text-xs font-medium transition-colors ${
                        librarySort === opt.value
                          ? 'bg-blue-600 text-white'
                          : 'bg-white text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="divide-y divide-gray-50 max-h-[480px] overflow-y-auto">
            {q && visibleLibrary.length === 0 && (
              <div className="py-8 text-center space-y-2">
                <p className="text-sm text-gray-400">Nothing in the library matches &ldquo;{librarySearch.trim()}&rdquo;.</p>
                <button
                  onClick={() => { setNewName(librarySearch.trim()); setLibrarySearch(''); setAddingCustom(true) }}
                  className="text-xs text-blue-600 hover:text-blue-800 font-medium"
                >
                  + Add it as a custom supplement
                </button>
              </div>
            )}
            {visibleLibrary.map(sup => {
              const isAssigned = assignedIds.has(sup.id)
              const isEditing = editingLibId === sup.id

              if (isEditing) {
                return (
                  <div key={sup.id} className="py-3 space-y-2">
                    <input value={libEdits.name ?? ''} onChange={e => setLibEdits(p => ({ ...p, name: e.target.value }))}
                      placeholder="Name *"
                      className="w-full text-sm font-semibold border border-gray-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    <input value={libEdits.default_dosage ?? ''} onChange={e => setLibEdits(p => ({ ...p, default_dosage: e.target.value }))}
                      placeholder="Default dosage"
                      className="w-full text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    <textarea value={libEdits.benefits ?? ''} onChange={e => setLibEdits(p => ({ ...p, benefits: e.target.value }))}
                      placeholder="Benefits / description" rows={2}
                      className="w-full text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    <input value={libEdits.brand_url ?? ''} onChange={e => setLibEdits(p => ({ ...p, brand_url: e.target.value }))}
                      placeholder="Brand URL"
                      className="w-full text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-2 space-y-1">
                      <p className="text-[10px] font-semibold text-amber-700">Considerations — coach only</p>
                      <textarea value={libEdits.considerations ?? ''} onChange={e => setLibEdits(p => ({ ...p, considerations: e.target.value }))}
                        placeholder="Contraindications, cautions…" rows={2}
                        className="w-full text-xs border border-amber-200 rounded-lg px-2.5 py-1.5 bg-white resize-none focus:outline-none focus:ring-2 focus:ring-amber-400" />
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => saveLibEdit(sup.id)}
                        className="flex-1 py-1.5 bg-gray-900 text-white text-xs font-semibold rounded-lg hover:opacity-90 transition-opacity">
                        Save
                      </button>
                      <button onClick={() => setEditingLibId(null)}
                        className="px-3 py-1.5 text-xs font-semibold text-gray-500 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                        Cancel
                      </button>
                      <button onClick={() => { setEditingLibId(null); deleteLib(sup.id) }}
                        className="px-3 py-1.5 text-xs font-semibold text-red-500 border border-red-100 rounded-lg hover:bg-red-50 transition-colors">
                        Delete
                      </button>
                    </div>
                  </div>
                )
              }

              return (
                <div key={sup.id} className="py-2.5 flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900">{sup.name}</p>
                    {sup.default_dosage && <p className="text-xs text-gray-400 mt-0.5">{sup.default_dosage}</p>}
                    {sup.benefits && <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{sup.benefits}</p>}
                    {sup.considerations && (
                      <p className="text-[11px] text-amber-700 bg-amber-50 rounded px-1.5 py-0.5 mt-1 line-clamp-2">
                        ⚠ {sup.considerations}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <button onClick={() => startEditLib(sup)}
                      className="text-xs text-gray-400 hover:text-gray-700 font-medium px-2 py-1 rounded-lg hover:bg-gray-100 transition-colors">
                      Edit
                    </button>
                    <button
                      onClick={() => !isAssigned && assign(sup)}
                      disabled={isAssigned}
                      className={`text-xs font-semibold px-2.5 py-1 rounded-lg transition-colors ${
                        isAssigned ? 'bg-green-50 text-green-600 cursor-default' : 'bg-blue-50 text-blue-600 hover:bg-blue-100'
                      }`}
                    >
                      {isAssigned ? 'Assigned ✓' : '+ Assign'}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Assigned */}
        <div className="bg-white rounded-2xl border p-5 space-y-3">
          <h3 className="text-sm font-semibold text-gray-900">Assigned to Client</h3>
          {assigned.length === 0 ? (
            <p className="text-sm text-gray-400">No supplements assigned yet. Select from the library.</p>
          ) : (
            <div className="space-y-1.5 max-h-[520px] overflow-y-auto pr-1">
              {assigned.map(s => {
                const isOpen = expandedIds.has(s.id)
                return (
                  <div key={s.id} className="border border-gray-100 rounded-xl overflow-hidden">
                    {/* Header row — always visible */}
                    <div className="flex items-center gap-2 px-3 py-2.5">
                      <button
                        onClick={() => toggleExpanded(s.id)}
                        className="flex-shrink-0 text-gray-400 hover:text-gray-600 transition-colors"
                        aria-label={isOpen ? 'Collapse' : 'Expand'}
                      >
                        <svg className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-90' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </button>
                      <button onClick={() => toggleExpanded(s.id)} className="flex-1 min-w-0 text-left">
                        <p className="text-sm font-semibold text-gray-900 truncate">{s.name || 'Unnamed supplement'}</p>
                        {!isOpen && s.dosage && (
                          <p className="text-xs text-gray-400 truncate">{s.dosage}</p>
                        )}
                      </button>
                      <button onClick={() => remove(s.id)} className="text-gray-300 hover:text-red-400 transition-colors flex-shrink-0" title="Remove">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>

                    {/* Expandable fields */}
                    {isOpen && (
                      <div className="px-3 pb-3 space-y-2 border-t border-gray-50">
                        <div className="pt-2">
                          <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Name</label>
                          <input
                            value={s.name}
                            onChange={e => patchField(s.id, 'name', e.target.value)}
                            className="w-full text-sm font-semibold text-gray-900 border border-gray-200 rounded-lg px-2.5 py-1.5 mt-0.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Dosage</label>
                          <input
                            value={s.dosage ?? ''}
                            onChange={e => patchField(s.id, 'dosage', e.target.value)}
                            placeholder="e.g. 2000 IU daily with food"
                            className="w-full text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 mt-0.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Benefits</label>
                          <textarea
                            value={s.benefits ?? ''}
                            onChange={e => patchField(s.id, 'benefits', e.target.value)}
                            placeholder="Why this supplement…"
                            rows={2}
                            className="w-full text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 mt-0.5 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Brand / Link</label>
                          <input
                            value={s.brand_url ?? ''}
                            onChange={e => patchField(s.id, 'brand_url', e.target.value)}
                            placeholder="https://…"
                            className="w-full text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 mt-0.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Notes for client</label>
                          <textarea
                            value={s.notes ?? ''}
                            onChange={e => patchField(s.id, 'notes', e.target.value)}
                            placeholder="Any extra instructions…"
                            rows={2}
                            className="w-full text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 mt-0.5 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                          />
                        </div>
                        <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 space-y-1">
                          <p className="text-[10px] font-semibold text-amber-700 flex items-center gap-1">
                            <svg className="w-3 h-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                            Considerations — not visible to client
                          </p>
                          <textarea
                            value={s.considerations ?? ''}
                            onChange={e => patchField(s.id, 'considerations', e.target.value)}
                            placeholder="Contraindications, cautions, interactions…"
                            rows={2}
                            className="w-full text-xs border border-amber-200 rounded-lg px-2.5 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

