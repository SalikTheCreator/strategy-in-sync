import { ChecklistsPage } from '../pages/ChecklistsPage'
import { CalendarPage } from '../pages/CalendarPage'
import { SettingsPage } from '../pages/SettingsPage'
import { ActiveWorkPage, EventsPage, HelpPage, KnowledgePage, OverflowPage } from '../pages/StarterPages'
import { useApp } from '../state/context'
import { Header } from './Header'
import { BottomTabs, MainTabs, SubTabs } from './Nav'

export function Shell() {
  const { state } = useApp()
  const tab = state.mainTab

  return (
    <div className="shell">
      <Header />
      <MainTabs />
      <SubTabs tab={tab} />
      <div className="page">
        {tab === 'checklists' ? <ChecklistsPage /> : null}
        {tab === 'calendar' ? <CalendarPage /> : null}
        {tab === 'events' ? <EventsPage /> : null}
        {tab === 'active-work' ? <ActiveWorkPage /> : null}
        {tab === 'help' ? <HelpPage /> : null}
        {tab === 'overflow' ? <OverflowPage /> : null}
        {tab === 'knowledge' ? <KnowledgePage /> : null}
        {tab === 'settings' ? <SettingsPage /> : null}
      </div>
      <BottomTabs />
    </div>
  )
}
