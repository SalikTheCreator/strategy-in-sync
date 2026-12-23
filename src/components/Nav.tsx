import { useEffect, useRef, useState } from 'react'
import { MAIN_TABS, subTabsFor } from '../data'
import { useApp } from '../state/context'
import type { MainTabId } from '../types'

const ICONS: Record<string, string> = {
  checklists: '☑',
  calendar: '▦',
  events: '★',
  'active-work': '▣',
  help: '?',
  overflow: '⋯',
  knowledge: '☰',
  settings: '⚙',
  more: '•••',
}

const PRIMARY_MOBILE_TABS = MAIN_TABS.filter((tab) =>
  ['checklists', 'calendar', 'events', 'active-work'].includes(tab.id),
)

const MORE_TABS: { id: MainTabId; label: string }[] = [
  { id: 'help', label: 'Ask for Help' },
  { id: 'overflow', label: 'Overflow' },
  { id: 'knowledge', label: 'Knowledge' },
  { id: 'settings', label: 'Settings' },
]

const MORE_TAB_IDS = new Set<MainTabId>(MORE_TABS.map((tab) => tab.id))

export function MainTabs() {
  const { state, setMainTab } = useApp()
  return (
    <nav className="main-tabs" aria-label="Main">
      {MAIN_TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          aria-current={state.mainTab === tab.id ? 'page' : undefined}
          onClick={() => setMainTab(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </nav>
  )
}

export function BottomTabs() {
  const { state, setMainTab } = useApp()
  const [moreOpen, setMoreOpen] = useState(false)
  const moreActive = MORE_TAB_IDS.has(state.mainTab)

  useEffect(() => {
    if (!moreOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMoreOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [moreOpen])

  return (
    <>
      <nav className="bottom-nav" aria-label="Main">
        {PRIMARY_MOBILE_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-current={state.mainTab === tab.id ? 'page' : undefined}
            onClick={() => {
              setMoreOpen(false)
              setMainTab(tab.id)
            }}
          >
            <span className="nav-ico" aria-hidden="true">
              {ICONS[tab.id]}
            </span>
            {tab.label}
          </button>
        ))}
        <button
          type="button"
          aria-current={moreActive ? 'page' : undefined}
          aria-expanded={moreOpen}
          aria-haspopup="dialog"
          onClick={() => setMoreOpen((open) => !open)}
        >
          <span className="nav-ico" aria-hidden="true">
            {ICONS.more}
          </span>
          More
        </button>
      </nav>

      {moreOpen ? (
        <div className="more-sheet-layer">
          <button
            className="more-sheet-backdrop"
            type="button"
            aria-label="Close more menu"
            onClick={() => setMoreOpen(false)}
          />
          <div className="more-sheet" role="dialog" aria-label="More">
            <div className="more-sheet-handle" aria-hidden="true" />
            <p className="more-sheet-title">More</p>
            <div className="more-sheet-list">
              {MORE_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-current={state.mainTab === tab.id ? 'page' : undefined}
                  onClick={() => {
                    setMainTab(tab.id)
                    setMoreOpen(false)
                  }}
                >
                  <span className="nav-ico" aria-hidden="true">
                    {ICONS[tab.id]}
                  </span>
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}

export function SubTabs({ tab }: { tab: MainTabId }) {
  const { state, persona, setSubTab } = useApp()
  const stripRef = useRef<HTMLDivElement>(null)
  const base = subTabsFor(persona?.workspace ?? 'team')[tab] ?? []
  const items =
    tab === 'checklists'
      ? [
          ...base.filter((item) => item.id !== 'new'),
          ...state.customChecklists.map((entry) => ({ id: entry.id, label: entry.name })),
          { id: 'new', label: '+ New Checklist' },
        ]
      : base
  const current = state.subTabs[tab] ?? items[0]?.id
  useEffect(() => {
    stripRef.current?.scrollTo({ left: 0 })
  }, [tab])
  return (
    <div className="subtabs" role="tablist" aria-label="Section" ref={stripRef}>
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          aria-current={current === item.id ? 'page' : undefined}
          onClick={() => setSubTab(tab, item.id)}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}
