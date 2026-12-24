const PRESETS = [0, 10, 15]

export function BountyField({
  id,
  value,
  remaining,
  onChange,
}: {
  id: string
  value: number
  remaining: number
  onChange: (value: number) => void
}) {
  function clamp(next: number) {
    if (!Number.isFinite(next)) return 0
    return Math.max(0, Math.min(remaining, Math.round(next)))
  }

  return (
    <div className="field">
      <label htmlFor={id}>Point bounty ({remaining} left to gift this week)</label>
      <div className="pill-row bounty-presets">
        {PRESETS.map((amount) => (
          <button
            key={amount}
            className="storage-pill"
            type="button"
            aria-pressed={value === amount}
            disabled={amount > remaining}
            onClick={() => onChange(amount)}
          >
            {amount}
          </button>
        ))}
      </div>
      <input
        id={id}
        type="number"
        min={0}
        max={remaining}
        value={value}
        onChange={(event) => onChange(clamp(Number(event.target.value)))}
      />
    </div>
  )
}
