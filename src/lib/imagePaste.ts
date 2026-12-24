import { IMAGE_SIZE_PRESETS, dataUrlBytes, normalizeImageSizePreset } from './storageGuard'
import type { ImageSizePreset } from '../types'

let activePreset: ImageSizePreset = 'standard'
let compressNotice: ((message: string) => void) | null = null

export function setActiveImageSizePreset(preset: ImageSizePreset) {
  activePreset = normalizeImageSizePreset(preset)
}

export function setImageCompressNotice(handler: ((message: string) => void) | null) {
  compressNotice = handler
}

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

function bestEncoding(canvas: HTMLCanvasElement, quality: number): string {
  const candidates = [encode(canvas, 'image/webp', quality), encode(canvas, 'image/jpeg', quality)].filter((value) =>
    value.startsWith('data:image/'),
  )
  return candidates.sort((left, right) => dataUrlBytes(left) - dataUrlBytes(right))[0] ?? ''
}

export async function compressImage(source: Blob, presetId: ImageSizePreset = activePreset): Promise<string> {
  const preset = IMAGE_SIZE_PRESETS[normalizeImageSizePreset(presetId)]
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
    if (width > preset.maxWidth) {
      height = Math.max(1, Math.round((height * preset.maxWidth) / width))
      width = preset.maxWidth
    }

    const draw = (nextWidth: number, nextHeight: number) => {
      canvas.width = nextWidth
      canvas.height = nextHeight
      context.drawImage(image, 0, 0, nextWidth, nextHeight)
    }
    draw(width, height)

    let quality = 0.82
    let best = bestEncoding(canvas, quality) || original
    while (dataUrlBytes(best) > preset.maxBytes && quality > 0.46) {
      quality = Math.max(0.46, quality - 0.08)
      const next = bestEncoding(canvas, quality)
      if (next) best = next
    }
    while (dataUrlBytes(best) > preset.maxBytes && canvas.width > 480) {
      const nextWidth = Math.max(480, Math.round(canvas.width * 0.85))
      const nextHeight = Math.max(1, Math.round(canvas.height * (nextWidth / canvas.width)))
      draw(nextWidth, nextHeight)
      const next = bestEncoding(canvas, Math.min(quality, 0.7))
      if (next) best = next
    }

    const originalFits = dataUrlBytes(original) <= preset.maxBytes && (image.naturalWidth || image.width) <= preset.maxWidth
    if (originalFits && dataUrlBytes(original) <= dataUrlBytes(best)) return original
    return best
  } catch {
    return original
  }
}

export async function compressedImageFromFile(file: Blob): Promise<string> {
  const preset = IMAGE_SIZE_PRESETS[activePreset]
  const compressed = await compressImage(file, activePreset)
  if (!compressed || dataUrlBytes(compressed) > preset.maxBytes) {
    throw new Error(`That image is still too large for the ${preset.label} limit after compression.`)
  }
  if (file.size > preset.maxBytes) {
    compressNotice?.(`That image was compressed to fit the ${preset.label} limit.`)
  }
  return compressed
}

export async function compressedImageFromTransfer(data: DataTransfer | null | undefined): Promise<string | null> {
  const file = imageFilesFromTransfer(data)[0]
  if (!file) return null
  return compressedImageFromFile(file)
}
