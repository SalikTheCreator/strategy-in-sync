import type { ChatChannel, ChatMessage, ChatRead, MessageAutoDelete, WorkspaceData, WorkspaceKind } from '../types'
import { isPresenceOnline, presenceStamp } from './presence'
import { normalizeMessageAutoDelete, retentionMs } from './storageGuard'

export const GENERAL_CHANNEL_ID = 'channel-general'
export const FAMILY_GENERAL_CHANNEL_ID = 'channel-general-family'

export function generalChannelId(workspace: WorkspaceKind): string {
  return workspace === 'family' ? FAMILY_GENERAL_CHANNEL_ID : GENERAL_CHANNEL_ID
}

export function dmChannelId(a: string, b: string): string {
  return `dm:${[a, b].sort((left, right) => left.localeCompare(right)).join('|')}`
}

export function seedChatChannels(): ChatChannel[] {
  const stamp = Date.parse('2026-12-22T18:30:00')
  return [
    {
      id: GENERAL_CHANNEL_ID,
      name: '#general',
      kind: 'group',
      memberNames: [],
      workspace: 'team',
      createdAt: stamp,
      createdBy: 'Northstar Ops',
      updatedAt: stamp,
      open: true,
    },
    {
      id: FAMILY_GENERAL_CHANNEL_ID,
      name: '#general',
      kind: 'group',
      memberNames: [],
      workspace: 'family',
      createdAt: stamp,
      createdBy: 'Alex Rivera',
      updatedAt: stamp,
      open: true,
    },
  ]
}

export function channelVisibleTo(channel: ChatChannel, viewer: string, roster: string[]): boolean {
  if (channel.open || channel.id === GENERAL_CHANNEL_ID || channel.id === FAMILY_GENERAL_CHANNEL_ID) return true
  if (channel.memberNames.includes(viewer)) return true
  return channel.kind === 'group' && channel.memberNames.length === 0 && roster.includes(viewer)
}

export function unreadCountFor(
  channels: ChatChannel[],
  messages: ChatMessage[],
  reads: ChatRead[],
  viewer: string,
  workspace: WorkspaceKind,
  roster: string[],
): number {
  const visible = channels.filter((channel) => channel.workspace === workspace && channelVisibleTo(channel, viewer, roster))
  return visible.reduce((sum, channel) => {
    const lastRead = reads.find((entry) => entry.viewer === viewer && entry.channelId === channel.id)?.lastReadAt ?? 0
    return (
      sum +
      messages.filter(
        (message) =>
          message.channelId === channel.id &&
          message.workspace === workspace &&
          message.author !== viewer &&
          !message.deletedAt &&
          message.createdAt > lastRead,
      ).length
    )
  }, 0)
}

export type ChatThreadItem =
  | { kind: 'message'; message: ChatMessage }
  | { kind: 'deleted'; author: string; count: number; firstAt: number; lastAt: number; ids: string[] }

export function groupChatThread(messages: ChatMessage[]): ChatThreadItem[] {
  const items: ChatThreadItem[] = []
  for (const message of messages) {
    if (!message.deletedAt) {
      items.push({ kind: 'message', message })
      continue
    }
    const previous = items[items.length - 1]
    if (previous?.kind === 'deleted' && previous.author === (message.deletedBy || message.author)) {
      previous.count += 1
      previous.lastAt = message.deletedAt
      previous.ids.push(message.id)
      continue
    }
    items.push({
      kind: 'deleted',
      author: message.deletedBy || message.author,
      count: 1,
      firstAt: message.deletedAt,
      lastAt: message.deletedAt,
      ids: [message.id],
    })
  }
  return items
}

export function deletedNoticeLabel(author: string, count: number, firstAt: number, lastAt: number, format: (value: number) => string): string {
  const when = format(firstAt) === format(lastAt) ? format(firstAt) : `${format(firstAt)} – ${format(lastAt)}`
  if (count === 1) return `${author} deleted a message · ${when}`
  return `${author} deleted ${count} messages · ${when}`
}

let channelVisitKey = ''
let channelVisitBaselineAt = 0

export function channelVisitBaseline(visitKey: string, lastReadAt: number): number {
  if (channelVisitKey !== visitKey) {
    channelVisitKey = visitKey
    channelVisitBaselineAt = lastReadAt
  }
  return channelVisitBaselineAt
}

export function channelAutoDelete(channel: ChatChannel | undefined, workspaceDefault: MessageAutoDelete | undefined): MessageAutoDelete {
  return normalizeMessageAutoDelete(channel?.autoDelete ?? workspaceDefault)
}

export function pruneExpiredChatMessages(workspace: WorkspaceData, now = Date.now()): WorkspaceData {
  const fallback = normalizeMessageAutoDelete(workspace.defaultMessageAutoDelete)
  const channels = new Map((workspace.chatChannels ?? []).map((channel) => [channel.id, channel]))
  const current = workspace.chatMessages ?? []
  const kept = current.filter((message) => {
    if ((message.savedBy ?? []).length) return true
    const retention = retentionMs(channelAutoDelete(channels.get(message.channelId), fallback))
    if (retention == null) return true
    return now - message.createdAt <= retention
  })
  if (kept.length === current.length) return workspace
  return { ...workspace, chatMessages: kept }
}

export function savedByLabel(savedBy: string[] | undefined): string {
  const names = [...new Set((savedBy ?? []).filter(Boolean))]
  if (!names.length) return ''
  return `Saved by ${names.join(', ')}`
}

export function channelUnreadCount(
  channelId: string,
  messages: ChatMessage[],
  reads: ChatRead[],
  viewer: string,
): number {
  const lastRead = reads.find((entry) => entry.viewer === viewer && entry.channelId === channelId)?.lastReadAt ?? 0
  return messages.filter(
    (message) =>
      message.channelId === channelId &&
      message.author !== viewer &&
      !message.deletedAt &&
      message.createdAt > lastRead,
  ).length
}

export function latestUnreadAt(channelId: string, messages: ChatMessage[], reads: ChatRead[], viewer: string): number {
  const lastRead = reads.find((entry) => entry.viewer === viewer && entry.channelId === channelId)?.lastReadAt ?? 0
  return messages.reduce((latest, message) => {
    if (message.channelId !== channelId || message.author === viewer || message.deletedAt || message.createdAt <= lastRead) {
      return latest
    }
    return Math.max(latest, message.createdAt)
  }, 0)
}

export function sortChannelsByUnread(
  channels: ChatChannel[],
  messages: ChatMessage[],
  reads: ChatRead[],
  viewer: string,
): ChatChannel[] {
  return channels.slice().sort((left, right) => {
    const leftUnread = channelUnreadCount(left.id, messages, reads, viewer)
    const rightUnread = channelUnreadCount(right.id, messages, reads, viewer)
    if (Boolean(leftUnread) !== Boolean(rightUnread)) return rightUnread - leftUnread
    if (leftUnread && rightUnread) {
      const unreadDelta = latestUnreadAt(right.id, messages, reads, viewer) - latestUnreadAt(left.id, messages, reads, viewer)
      if (unreadDelta) return unreadDelta
    }
    return right.updatedAt - left.updatedAt
  })
}

export function formatReceiptTime(value: number): string {
  return new Date(value).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

export function readReceiptLabel(message: ChatMessage, channel: ChatChannel | undefined, viewer: string): string {
  if (message.author !== viewer || message.deletedAt) return ''
  const readers = Object.entries(message.readBy ?? {})
    .filter(([name, stamp]) => name && name !== viewer && typeof stamp === 'number')
    .sort((left, right) => right[1] - left[1])
  if (channel?.kind === 'dm') {
    const peer = channel.memberNames.find((name) => name !== viewer)
    const seenAt = peer ? message.readBy?.[peer] : undefined
    if (peer && typeof seenAt === 'number') return `Seen by ${peer} · ${formatReceiptTime(seenAt)}`
    return 'Delivered'
  }
  if (!readers.length) return 'Delivered'
  const [name, stamp] = readers[0]
  if (readers.length === 1) return `Seen by ${name} · ${formatReceiptTime(stamp)}`
  return `Seen by ${readers.map(([reader]) => reader).join(', ')} · ${formatReceiptTime(stamp)}`
}

export function channelPresenceName(channel: ChatChannel | undefined, viewer: string): string {
  if (!channel || channel.kind !== 'dm') return ''
  return channel.memberNames.find((name) => name !== viewer) ?? ''
}

export function channelHasOnlinePeer(
  channel: ChatChannel,
  viewer: string,
  presenceByUser: Record<string, number> | undefined,
  now: number,
): boolean {
  const peers =
    channel.kind === 'dm'
      ? channel.memberNames.filter((name) => name !== viewer)
      : (channel.memberNames.length ? channel.memberNames : []).filter((name) => name !== viewer)
  return peers.some((name) => isPresenceOnline(presenceStamp(presenceByUser, name), now))
}

export function deletionBannerText(
  messages: ChatMessage[],
  viewer: string,
  since: number,
  format: (value: number) => string,
): string {
  const recent = messages.filter((message) => message.deletedAt && message.deletedAt > since && (message.deletedBy || message.author) !== viewer)
  if (!recent.length) return ''
  const byAuthor = new Map<string, ChatMessage[]>()
  for (const message of recent) {
    const author = message.deletedBy || message.author
    const list = byAuthor.get(author) ?? []
    list.push(message)
    byAuthor.set(author, list)
  }
  return [...byAuthor.entries()]
    .map(([author, list]) => {
      const times = list.map((message) => message.deletedAt ?? 0).sort((a, b) => a - b)
      const first = times[0] ?? 0
      const last = times[times.length - 1] ?? first
      const when = format(first) === format(last) ? format(first) : `${format(first)} – ${format(last)}`
      const count = list.length
      return count === 1 ? `1 message deleted by ${author} at ${when}` : `${count} messages deleted by ${author} at ${when}`
    })
    .join(' · ')
}
