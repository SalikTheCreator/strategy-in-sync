import type { ImageSizePreset, KnowledgePage, MessageAutoDelete, WorkspaceData } from '../types'

export const IMAGE_SIZE_PRESETS: Record<
  ImageSizePreset,
  { label: string; maxWidth: number; maxBytes: number; hint: string }
> = {
  compact: {
    label: 'Compact',
    maxWidth: 800,
    maxBytes: 150 * 1024,
    hint: 'Max 800px wide, target <= 150 KB. Best for free-tier databases and busy chat.',
  },
  standard: {
    label: 'Standard',
    maxWidth: 1200,
    maxBytes: 300 * 1024,
    hint: 'Max 1200px wide, target <= 300 KB.',
  },
  high: {
    label: 'High',
    maxWidth: 1600,
    maxBytes: 600 * 1024,
    hint: 'Max 1600px wide, target <= 600 KB.',
  },
}

export const MESSAGE_AUTO_DELETE_OPTIONS: { id: MessageAutoDelete; label: string; short: string }[] = [
  { id: '24h', label: '24 Hours', short: '24h' },
  { id: '7d', label: '7 Days', short: '7d' },
  { id: '30d', label: '30 Days', short: '30d' },
  { id: 'never', label: 'Never', short: 'Never' },
]

export function normalizeImageSizePreset(value: unknown): ImageSizePreset {
  return value === 'compact' || value === 'high' ? value : 'standard'
}

export function normalizeMessageAutoDelete(value: unknown): MessageAutoDelete {
  return value === '24h' || value === '7d' || value === 'never' ? value : '30d'
}

export function dataUrlBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(',')
  const payload = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl
  const padding = payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0
  return Math.max(0, Math.floor((payload.length * 3) / 4) - padding)
}

export function formatWorkspaceSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function countPageImages(pages: KnowledgePage[] | undefined): number {
  return (pages ?? []).reduce((sum, page) => {
    const current = (page.blocks ?? []).filter((block) => block.type === 'image' && block.src).length
    return sum + current
  }, 0)
}

export function countWorkspaceImages(workspace: WorkspaceData): number {
  const chat = (workspace.chatMessages ?? []).filter((message) => message.photoUrl && !message.deletedAt).length
  const posts = (workspace.socialPosts ?? []).filter((post) => post.photoUrl).length
  return chat + posts + countPageImages(workspace.knowledgePages) + countPageImages(workspace.archivedKnowledgePages)
}

export function workspaceStorageSummary(workspace: WorkspaceData): { bytes: number; images: number; label: string } {
  const bytes = new TextEncoder().encode(JSON.stringify(workspace)).length
  const images = countWorkspaceImages(workspace)
  return {
    bytes,
    images,
    label: `Current workspace size: ${formatWorkspaceSize(bytes)} · Images: ${images}`,
  }
}

export function retentionMs(value: MessageAutoDelete): number | null {
  if (value === 'never') return null
  if (value === '24h') return 24 * 60 * 60 * 1000
  if (value === '7d') return 7 * 24 * 60 * 60 * 1000
  return 30 * 24 * 60 * 60 * 1000
}
