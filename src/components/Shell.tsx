import { ActiveWorkPage } from '../pages/ActiveWorkPage'
import { ArchivePage } from '../pages/ArchivePage'
import { ChecklistsPage } from '../pages/ChecklistsPage'
import { CalendarPage } from '../pages/CalendarPage'
import { SettingsPage } from '../pages/SettingsPage'
import { SchedulePage } from '../pages/SchedulePage'
import { HelpPage } from '../pages/HelpPage'
import { KnowledgePage } from '../pages/KnowledgePage'
import { OverflowPage } from '../pages/OverflowPage'
import { SocialPage } from '../pages/SocialPage'
import { useApp } from '../state/context'
import { Header } from './Header'
import { BottomTabs, MainTabs, SubTabs } from './Nav'
import { PeopleProfileDrawer } from './PeopleProfileDrawer'
import { ReminderAlertHost } from './ReminderAlertHost'

export function Shell() {
  const { state, toast, dismissToast, undoLastArchive } = useApp()
  const tab = state.mainTab

  return (
    <div className="shell">
      <ReminderAlertHost />
      <PeopleProfileDrawer />
      <Header />
      <MainTabs />
      <SubTabs tab={tab} />
      <div className="page">
        {tab === 'checklists' ? <ChecklistsPage /> : null}
        {tab === 'calendar' ? <CalendarPage /> : null}
        {tab === 'schedule' ? <SchedulePage /> : null}
        {tab === 'active-work' ? <ActiveWorkPage /> : null}
        {tab === 'help' ? <HelpPage /> : null}
        {tab === 'overflow' ? <OverflowPage /> : null}
        {tab === 'knowledge' ? <KnowledgePage /> : null}
        {tab === 'social' ? <SocialPage /> : null}
        {tab === 'archive' ? <ArchivePage /> : null}
        {tab === 'settings' ? <SettingsPage /> : null}
      </div>
      {toast ? (
        <div className="toast" role="status">
          <span>{toast.message}</span>
          {toast.undo ? (
            <button className="btn secondary compact" type="button" onClick={undoLastArchive}>
              Undo
            </button>
          ) : null}
          <button className="icon-btn" type="button" aria-label="Dismiss" onClick={dismissToast}>
            ×
          </button>
        </div>
      ) : null}
      <BottomTabs />
    </div>
  )
}
