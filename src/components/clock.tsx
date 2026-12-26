'use client'
import { useEffect } from 'react'

/** Counts study time only while the tab is visible and something happened in the last two minutes. */
export function StudyClock({ activity, refId = null }: { activity: 'lesson' | 'practice' | 'exam' | 'flashcards' | 'practical'; refId?: string | null }) {
  useEffect(() => {
    let active = 0; let touched = Date.now(); let last = Date.now(); const touch = () => { touched = Date.now() }
    const anchor = () => { const hs = [...document.querySelectorAll<HTMLElement>('.read h2[id]')].filter((h) => h.getBoundingClientRect().top < 160); return hs.at(-1)?.id ?? null }
    const send = () => { const s = Math.min(120, Math.round(active)); if (s < 1) return; active = 0; void fetch('/api/heartbeat', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ activity, ref: refId, seconds: s, anchor: activity === 'lesson' ? anchor() : null }) }).catch(() => { active += s }) }
    const tick = () => { const now = Date.now(); if (document.visibilityState === 'visible' && now - touched < 120_000) active += Math.min(15, (now - last) / 1000); last = now; if (active >= 45) send() }
    const id = setInterval(tick, 5000); const hide = () => { if (document.visibilityState === 'hidden') { tick(); send() } }; const evs = ['pointerdown', 'keydown', 'scroll', 'pointermove'] as const; evs.forEach((e) => addEventListener(e, touch, { passive: true })); document.addEventListener('visibilitychange', hide)
    return () => { clearInterval(id); tick(); send(); evs.forEach((e) => removeEventListener(e, touch)); document.removeEventListener('visibilitychange', hide) }
  }, [activity, refId])
  return null
}
