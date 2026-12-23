import { useState } from 'react'
import { TEAMMATES } from '../data'
import { GIFT_ALLOWANCE, giftRemaining, weekKey } from '../lib/checklistSync'
import { useApp } from '../state/context'

export function PointsCard() {
  const { state, persona, now, giftPoints } = useApp()
  const family = persona?.workspace === 'family'
  const viewer = persona?.name ?? state.session?.displayName ?? ''
  const people = family ? ['Alex Rivera', 'Household'] : TEAMMATES.filter((name) => name !== 'Alex Rivera')
  const currentWeek = weekKey(now)
  const ledger = state.workspaceData.pointLedgers.find((entry) => entry.name === viewer)
  const remaining = giftRemaining(ledger, currentWeek)
  const leaders = [...state.workspaceData.pointLedgers]
    .filter((entry) => people.includes(entry.name))
    .sort((a, b) => b.earned - a.earned)
    .slice(0, 5)
  const [to, setTo] = useState(people.find((name) => name !== viewer) ?? '')
  const [amount, setAmount] = useState('10')
  const [note, setNote] = useState('')

  return (
    <div className="item-card points-card">
      <div className="row-between">
        <div>
          <h3>Helper Leaderboard & Gift Points</h3>
          <p className="muted">
            {ledger?.earned ?? 0} earned · {remaining} of {GIFT_ALLOWANCE} pts left to gift this week
          </p>
        </div>
      </div>
      <ol className="leader-list">
        {leaders.map((entry) => (
          <li key={entry.name}>
            <span>{entry.name}</span>
            <strong>{entry.earned} pts</strong>
          </li>
        ))}
      </ol>
      <form
        className="form-grid"
        onSubmit={(event) => {
          event.preventDefault()
          giftPoints(to, Number(amount), note)
          setNote('')
        }}
      >
        <div className="form-split">
          <div className="field">
            <label htmlFor="gift-to">Gift to</label>
            <select id="gift-to" value={to} onChange={(event) => setTo(event.target.value)}>
              {people
                .filter((name) => name !== viewer)
                .map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="gift-amount">Points</label>
            <input id="gift-amount" type="number" min={1} max={remaining} value={amount} onChange={(event) => setAmount(event.target.value)} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="gift-note">Thank-you note</label>
          <input id="gift-note" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Thanks for the handoff" />
        </div>
        <button className="btn secondary" type="submit" disabled={remaining <= 0}>
          Gift Points
        </button>
      </form>
    </div>
  )
}
