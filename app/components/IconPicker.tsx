'use client'

import { useEffect, useRef, useState } from 'react'

// Habit icons were a bare text input, which is fine on a phone (the emoji
// keyboard is one tap away) but awkward on a laptop, where you have to know
// the OS emoji shortcut. This keeps the input — typing and pasting still
// work — and adds a picker of the emoji actually used for coaching habits.
const GROUPS: { label: string; icons: string[] }[] = [
  {
    label: 'Food',
    icons: ['🍗', '🥩', '🐟', '🥚', '🥛', '🧀', '🥦', '🥗', '🍎', '🍌', '🫐', '🥑', '🍚', '🍞', '🥜', '🍽️'],
  },
  {
    label: 'Drinks',
    icons: ['💧', '🥤', '☕', '🍵', '🧃', '🍺', '🍷', '🚫'],
  },
  {
    label: 'Training',
    icons: ['🏋️', '💪', '🏃', '🚶', '👟', '🚴', '🏊', '🧘', '🤸', '🥊', '⚡', '🔥'],
  },
  {
    label: 'Rest',
    icons: ['😴', '🛌', '🌙', '🌅', '🛁', '🧊', '☀️', '⏰'],
  },
  {
    label: 'Mind',
    icons: ['🧠', '📓', '✍️', '🙏', '😊', '🎯', '🧩', '🌿'],
  },
  {
    label: 'Health',
    icons: ['❤️', '🩺', '💊', '🩸', '🦷', '🌸', '🤰', '⚖️'],
  },
  {
    label: 'Tracking',
    icons: ['✓', '✅', '⭐', '🏆', '📈', '📊', '📅', '🔁'],
  },
]

export default function IconPicker({
  value,
  onChange,
  className = '',
}: {
  value: string
  onChange: (icon: string) => void
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function onPointerDown(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <div className="flex">
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          maxLength={4}
          aria-label="Icon"
          className="w-full border border-gray-200 rounded-l-xl border-r-0 px-2 py-2 text-sm text-center focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label="Choose an icon"
          aria-expanded={open}
          title="Choose an icon"
          className="px-2 border border-gray-200 rounded-r-xl text-gray-400 hover:text-gray-700 hover:bg-gray-50 transition-colors flex-shrink-0"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      </div>

      {open && (
        <div className="absolute z-30 mt-1 left-0 w-64 max-h-72 overflow-y-auto bg-white border border-gray-200 rounded-2xl shadow-lg p-3 space-y-3">
          {GROUPS.map((group) => (
            <div key={group.label}>
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1.5">{group.label}</p>
              <div className="grid grid-cols-8 gap-1">
                {group.icons.map((icon) => (
                  <button
                    key={icon}
                    type="button"
                    onClick={() => { onChange(icon); setOpen(false) }}
                    className={`h-7 rounded-lg text-base leading-none hover:bg-blue-50 transition-colors ${
                      value === icon ? 'bg-blue-100 ring-1 ring-blue-400' : ''
                    }`}
                  >
                    {icon}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <p className="text-[10px] text-gray-400 pt-1 border-t">
            Or type any emoji straight into the box.
          </p>
        </div>
      )}
    </div>
  )
}
