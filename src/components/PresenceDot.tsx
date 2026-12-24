import { isPresenceOnline, presenceLabel, presenceStamp } from '../lib/presence'
import { useApp } from '../state/context'

export function PresenceDot({ name, showLabel = false }: { name: string; showLabel?: boolean }) {
  const { state, now } = useApp()
  if (!name) return null
  const stamp = presenceStamp(state.workspaceData.presenceByUser, name)
  const online = isPresenceOnline(stamp, now)
  const label = presenceLabel(stamp, now)
  return (
    <span className={`presence${online ? ' online' : ''}`} title={label} aria-label={label}>
      <span className="presence-dot" aria-hidden="true">
        ●
      </span>
      {showLabel ? <span className="presence-label">{online ? 'Online' : label}</span> : null}
    </span>
  )
}
