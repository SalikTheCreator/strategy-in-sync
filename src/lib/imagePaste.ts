const MAX_WIDTH = 1400
const QUALITY = 0.82
const MAX_DATA_URL = 350_000

export function imageFilesFromTransfer(data: DataTransfer | null | undefined): File[] {
  if (!data) return []
  const files: File[] = []
  for (const item of Array.from(data.items ?? [])) {
    if (item.kind === 'file' && item.type.startsWith('image/')) {
      const file = item.getAsFile()
      if (file) files.push(file)
    }
  }
  if (files.length) return files
  return Array.from(data.files ?? []).filter((file) => file.type.startsWith('image/'))
}

function readAsDataUrl(source: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(reader.error ?? new Error('Could not read that image.'))
    reader.readAsDataURL(source)
  })
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Could not open that image.'))
    image.src = src
  })
}

function encode(canvas: HTMLCanvasElement, type: string, quality: number): string {
  try {
    return canvas.toDataURL(type, quality)
  } catch {
    return ''
  }
}

export async function compressImage(source: Blob): Promise<string> {
  const original = await readAsDataUrl(source)
  if (typeof document === 'undefined') return original
  try {
    const image = await loadImage(original)
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')
    if (!context) return original

    let width = image.naturalWidth || image.width
    let height = image.naturalHeight || image.height
    if (!width || !height) return original
    if (width > MAX_WIDTH) {
      height = Math.max(1, Math.round((height * MAX_WIDTH) / width))
      width = MAX_WIDTH
    }

    const draw = (nextWidth: number, nextHeight: number) => {
      canvas.width = nextWidth
      canvas.height = nextHeight
      context.drawImage(image, 0, 0, nextWidth, nextHeight)
    }
    draw(width, height)

    const candidates = [
      encode(canvas, 'image/webp', QUALITY),
      encode(canvas, 'image/jpeg', QUALITY),
      encode(canvas, 'image/png', QUALITY),
    ].filter((value) => value.startsWith('data:image/'))

    let best = candidates.find((value) => value.length <= MAX_DATA_URL) ?? candidates[0] ?? original
    let quality = QUALITY
    while (best.length > MAX_DATA_URL && quality > 0.5) {
      quality -= 0.1
      const next = encode(canvas, best.startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg', quality)
      if (next.startsWith('data:image/')) best = next
    }
    while (best.length > MAX_DATA_URL && canvas.width > 640) {
      const nextWidth = Math.round(canvas.width * 0.8)
      const nextHeight = Math.max(1, Math.round(canvas.height * 0.8))
      draw(nextWidth, nextHeight)
      const next = encode(canvas, 'image/jpeg', 0.72)
      if (next.startsWith('data:image/')) best = next
    }
    return best.length <= original.length || best.length <= MAX_DATA_URL ? best : original
  } catch {
    return original
  }
}

export async function compressedImageFromFile(file: Blob): Promise<string> {
  const compressed = await compressImage(file)
  if (!compressed || compressed.length > MAX_DATA_URL) {
    throw new Error('That image is still too large to keep in this browser after compression.')
  }
  return compressed
}

export async function compressedImageFromTransfer(data: DataTransfer | null | undefined): Promise<string | null> {
  const file = imageFilesFromTransfer(data)[0]
  if (!file) return null
  return compressedImageFromFile(file)
}
