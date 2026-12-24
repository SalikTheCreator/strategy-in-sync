import { useEffect, useRef, useState } from 'react'
import { MAIN_TABS, subTabsFor } from '../data'
import { unreadCountFor } from '../lib/messages'
import { useWorkspacePeople } from '../lib/roster'
import { checklistVisibleTo } from '../lib/visibility'
import { useApp } from '../state/context'
import type { MainTabId } from '../types'

const ICONS: Record<string, string> = {
  checklists: '☑',
  calendar: '▦',
  schedule: '☰',
  'active-work': '▣',
  help: '?',
  overflow: '⋯',
  knowledge: '☰',
  social: '♡',
  archive: '▤',
  settings: '⚙',
  more: '•••',
}

const BUILT_IN_LISTS = new Set(['today', 'midday', 'afternoon', 'standup'])

const PRIMARY_MOBILE_TABS = MAIN_TABS.filter((tab) =>
  ['checklists', 'calendar', 'schedule', 'active-work'].includes(tab.id),
)

const MORE_TABS: { id: MainTabId; label: string }[] = [
  { id: 'help', label: 'Ask for Help' },
  { id: 'overflow', label: 'Overflow' },
  { id: 'knowledge', label: 'Knowledge' },
  { id: 'social', label: 'Social' },
  { id: 'archive', label: 'Archive' },
  { id: 'settings', label: 'Settings' },
]

const MORE_TAB_IDS = new Set<MainTabId>(MORE_TABS.map((tab) => tab.id))

export function MainTabs() {
  const { state, persona, setMainTab } = useApp()
  const workspace = persona?.workspace ?? 'team'
  const docsCount = state.workspaceData.helpTickets.filter(
    (ticket) => ticket.workspace === workspace && ticket.status === 'needs-docs',
  ).length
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
          {tab.id === 'help' && docsCount ? <span className="nav-count">{docsCount}</span> : null}
        </button>
      ))}
    </nav>
  )
}

export function BottomTabs() {
  const { state, persona, setMainTab, signOut } = useApp()
  const [moreOpen, setMoreOpen] = useState(false)
  const moreActive = MORE_TAB_IDS.has(state.mainTab)
  const workspace = persona?.workspace ?? 'team'
  const docsCount = state.workspaceData.helpTickets.filter(
    (ticket) => ticket.workspace === workspace && ticket.status === 'needs-docs',
  ).length

  useEffect(() => {
    if (!moreOpen) return
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setMoreOpen(false)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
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
                  <span>
                    {tab.label}
                    {tab.id === 'help' && docsCount ? ` (${docsCount})` : ''}
                  </span>
                </button>
              ))}
            </div>
            <button
              className="btn secondary more-sheet-signout"
              type="button"
              onClick={() => {
                setMoreOpen(false)
                signOut()
              }}
            >
              Sign Out / Switch Account
            </button>
          </div>
        </div>
      ) : null}
    </>
  )
}

export function SubTabs({ tab }: { tab: MainTabId }) {
  const { state, persona, setSubTab } = useApp()
  const stripRef = useRef<HTMLDivElement>(null)
  const workspace = persona?.workspace ?? 'team'
  const viewer = persona?.name ?? state.session?.displayName
  const roster = useWorkspacePeople()
  const unreadMessages = unreadCountFor(
    state.workspaceData.chatChannels ?? [],
    state.workspaceData.chatMessages ?? [],
    state.workspaceData.chatReads ?? [],
    viewer ?? '',
    workspace,
    roster,
  )
  const liveLists = state.workspaceData.checklists.filter(
    (entry) => entry.workspace === workspace && checklistVisibleTo(entry, viewer),
  )
  const liveIds = new Set(liveLists.map((entry) => entry.id))
  const base = subTabsFor(workspace)[tab] ?? []
  const docsCount = state.workspaceData.helpTickets.filter(
    (ticket) => ticket.workspace === workspace && ticket.status === 'needs-docs',
  ).length
  const items =
    tab === 'checklists'
      ? [
          ...base.filter((item) => item.id !== 'new' && liveIds.has(item.id)),
          ...liveLists.filter((entry) => !BUILT_IN_LISTS.has(entry.id)).map((entry) => ({ id: entry.id, label: entry.name })),
          { id: 'new', label: '+ New Checklist' },
        ]
      : tab === 'help'
        ? base.map((item) => (item.id === 'docs' && docsCount ? { ...item, label: `${item.label} (${docsCount})` } : item))
        : base
  const current = state.subTabs[tab] ?? items[0]?.id
  useEffect(() => {
    stripRef.current?.scrollTo({ left: 0 })
  }, [tab])
  if (!items.length) return null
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
          {tab === 'social' && item.id === 'messages' && unreadMessages ? <span className="nav-count">{unreadMessages}</span> : null}
        </button>
      ))}
    </div>
  )
}
