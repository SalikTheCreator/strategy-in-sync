type ImagePreviewCardProps = {
  src: string
  alt: string
  removeLabel: string
  onRemove: () => void
  replaceLabel?: string
  onReplace?: () => void
}

export function ImagePreviewCard({ src, alt, removeLabel, onRemove, replaceLabel, onReplace }: ImagePreviewCardProps) {
  return (
    <div className="image-preview-card">
      <div className="image-preview-frame">
        <img src={src} alt={alt} />
        <div className="pill-row image-preview-actions">
          {onReplace ? (
            <button className="btn secondary compact" type="button" onClick={onReplace}>
              {replaceLabel ?? 'Replace image'}
            </button>
          ) : null}
          <button className="btn secondary compact image-remove-btn" type="button" onClick={onRemove}>
            {removeLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
