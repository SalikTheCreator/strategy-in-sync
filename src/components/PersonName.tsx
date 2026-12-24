import { useApp } from '../state/context'

export function PersonName({ name, className }: { name: string; className?: string }) {
  const { openProfile } = useApp()
  if (!name) return null
  return (
    <button className={`person-name ${className ?? ''}`} type="button" onClick={() => openProfile(name)}>
      {name}
    </button>
  )
}
