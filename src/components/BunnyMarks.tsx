import type { ReactElement } from 'react'

type CharmKind = 'bunny' | 'unicorn' | 'boba' | 'kitty' | 'star' | 'heart'

function BunnySvg() {
  return (
    <svg viewBox="0 0 32 32" width="18" height="18" aria-hidden="true">
      <ellipse cx="11" cy="8" rx="3.2" ry="7" fill="#ffd6ea" stroke="#c45b8c" strokeWidth="1.2" />
      <ellipse cx="21" cy="8" rx="3.2" ry="7" fill="#ffd6ea" stroke="#c45b8c" strokeWidth="1.2" />
      <ellipse cx="11" cy="9" rx="1.4" ry="4.2" fill="#ff9ec8" />
      <ellipse cx="21" cy="9" rx="1.4" ry="4.2" fill="#ff9ec8" />
      <circle cx="16" cy="19" r="9" fill="#fff7fb" stroke="#c45b8c" strokeWidth="1.2" />
      <circle cx="12.6" cy="18.2" r="1.15" fill="#5a3148" />
      <circle cx="19.4" cy="18.2" r="1.15" fill="#5a3148" />
      <ellipse cx="16" cy="21.2" rx="1.5" ry="1.1" fill="#ff8fbe" />
      <path d="M13.2 23.4c1.2 1.3 4.4 1.3 5.6 0" fill="none" stroke="#c45b8c" strokeWidth="1.1" strokeLinecap="round" />
    </svg>
  )
}

function UnicornSvg() {
  return (
    <svg viewBox="0 0 32 32" width="22" height="22" aria-hidden="true">
      <path d="M16 2.2 18.1 8.2 15.2 7.4Z" fill="#f6d27a" stroke="#c4922d" strokeWidth="0.8" />
      <path d="M24.6 5.2 25.3 7.1 27.3 7.3 25.7 8.5 26.2 10.4 24.6 9.3 23 10.4 23.5 8.5 21.9 7.3 23.9 7.1Z" fill="#c9b6ff" />
      <ellipse cx="10.5" cy="9" rx="3" ry="6.6" fill="#ffe4f2" stroke="#b45d9a" strokeWidth="1.2" />
      <ellipse cx="20.2" cy="8.4" rx="3" ry="6.6" fill="#e7ddff" stroke="#8d74d6" strokeWidth="1.2" />
      <circle cx="16" cy="19.2" r="9" fill="#fff7fb" stroke="#b45d9a" strokeWidth="1.2" />
      <circle cx="12.7" cy="18.4" r="1.15" fill="#4d2d55" />
      <circle cx="19.3" cy="18.4" r="1.15" fill="#4d2d55" />
      <ellipse cx="16" cy="21.3" rx="1.5" ry="1.1" fill="#ff8fbe" />
      <path d="M13.3 23.5c1.2 1.2 4.2 1.2 5.4 0" fill="none" stroke="#b45d9a" strokeWidth="1.1" strokeLinecap="round" />
    </svg>
  )
}

function BobaSvg() {
  return (
    <svg viewBox="0 0 32 32" width="18" height="18" aria-hidden="true">
      <path d="M18.5 3.5h2.2l-1.4 8.2" fill="none" stroke="#8d74d6" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M8.5 11.5h15l-1.6 15.2a3 3 0 0 1-3 2.6h-5.8a3 3 0 0 1-3-2.6Z" fill="#ffe4f2" stroke="#c45b8c" strokeWidth="1.2" />
      <path d="M9.4 15.2h13.2" stroke="#f6d27a" strokeWidth="2.2" />
      <circle cx="12.4" cy="24.6" r="1.15" fill="#6b3f2a" />
      <circle cx="16" cy="25.4" r="1.15" fill="#6b3f2a" />
      <circle cx="19.5" cy="24.4" r="1.15" fill="#6b3f2a" />
      <circle cx="13.2" cy="18.6" r="0.9" fill="#5a3148" />
      <circle cx="18.8" cy="18.6" r="0.9" fill="#5a3148" />
      <path d="M13.6 21.2c1 1 3.8 1 4.8 0" fill="none" stroke="#c45b8c" strokeWidth="1" strokeLinecap="round" />
    </svg>
  )
}

function KittySvg() {
  return (
    <svg viewBox="0 0 32 32" width="18" height="18" aria-hidden="true">
      <path d="M7.5 12.5 9.2 5.8 13.4 10.2Z" fill="#ffe4f2" stroke="#c45b8c" strokeWidth="1.1" />
      <path d="M24.5 12.5 22.8 5.8 18.6 10.2Z" fill="#ffe4f2" stroke="#c45b8c" strokeWidth="1.1" />
      <circle cx="16" cy="18.2" r="8.4" fill="#fff7fb" stroke="#c45b8c" strokeWidth="1.2" />
      <circle cx="12.8" cy="17.6" r="1.05" fill="#5a3148" />
      <circle cx="19.2" cy="17.6" r="1.05" fill="#5a3148" />
      <path d="M16 19.4v1.3" stroke="#c45b8c" strokeWidth="1" strokeLinecap="round" />
      <path d="M13.4 22c1.1 1.1 4.1 1.1 5.2 0" fill="none" stroke="#c45b8c" strokeWidth="1" strokeLinecap="round" />
      <path d="M6.2 17.2h4.2M6.6 19.4h3.8M21.6 17.2h4.2M21.6 19.4h3.8" stroke="#c45b8c" strokeWidth="0.9" strokeLinecap="round" />
    </svg>
  )
}

function StarSvg() {
  return (
    <svg viewBox="0 0 32 32" width="14" height="14" aria-hidden="true">
      <path d="M16 4.5 18.4 12.2 26.4 12.4 20.1 17.1 22.3 24.8 16 20.4 9.7 24.8 11.9 17.1 5.6 12.4 13.6 12.2Z" fill="#f6d27a" stroke="#d7a63a" strokeWidth="1" />
    </svg>
  )
}

function HeartSvg() {
  return (
    <svg viewBox="0 0 32 32" width="14" height="14" aria-hidden="true">
      <path d="M16 26.2S5.8 19.6 5.8 12.8A5.4 5.4 0 0 1 16 10.2a5.4 5.4 0 0 1 10.2 2.6C26.2 19.6 16 26.2 16 26.2Z" fill="#ff9ec8" stroke="#c45b8c" strokeWidth="1.1" />
    </svg>
  )
}

const MARKS: Record<CharmKind, () => ReactElement> = {
  bunny: BunnySvg,
  unicorn: UnicornSvg,
  boba: BobaSvg,
  kitty: KittySvg,
  star: StarSvg,
  heart: HeartSvg,
}

export function BunnyCharm({ kind }: { kind: CharmKind }) {
  const Mark = MARKS[kind]
  return (
    <span className="bunny-charm" aria-hidden="true">
      <Mark />
    </span>
  )
}

export function BunnyCharmRow({ kinds = ['bunny', 'boba', 'kitty', 'star', 'heart'] }: { kinds?: CharmKind[] }) {
  return (
    <span className="bunny-charm-row" aria-hidden="true">
      {kinds.map((kind) => (
        <BunnyCharm key={kind} kind={kind} />
      ))}
    </span>
  )
}
