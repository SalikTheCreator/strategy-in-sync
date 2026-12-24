import { useState } from 'react'
import { Modal } from './Modal'

export function DelegateModal({
  title,
  people,
  demoOverride,
  onClose,
  onSubmit,
}: {
  title: string
  people: string[]
  demoOverride: boolean
  onClose: () => void
  onSubmit: (names: string[], note: string) => void
}) {
  const [selected, setSelected] = useState<string[]>([])
  const [note, setNote] = useState('')

  return (
    <Modal title="Delegate" onClose={onClose}>
      <p className="muted">Add one or more teammates to help with {title}.</p>
      {demoOverride ? <p className="demo-override">Demo Override</p> : null}
      <div className="assignee-picks" style={{ marginTop: 12 }}>
        {people.map((name) => (
          <label key={name} className="choice-row">
            <input
              type="checkbox"
              checked={selected.includes(name)}
              onChange={() =>
                setSelected((current) => (current.includes(name) ? current.filter((entry) => entry !== name) : [...current, name]))
              }
            />
            {name}
          </label>
        ))}
      </div>
      <div className="field" style={{ marginTop: 12 }}>
        <label htmlFor="delegate-note">Manager Note</label>
        <textarea
          id="delegate-note"
          rows={3}
          value={note}
          placeholder="Can you help validate Store 14 exceptions before 3 PM?"
          onChange={(event) => setNote(event.target.value)}
        />
      </div>
      <div className="pill-row">
        <button className="btn" type="button" disabled={!selected.length} onClick={() => onSubmit(selected, note)}>
          Delegate
        </button>
        <button className="btn secondary" type="button" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Modal>
  )
}
