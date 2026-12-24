import { useEffect, useMemo, useRef, useState } from 'react'
import { ImagePreviewCard } from './ImagePreviewCard'
import { Modal } from './Modal'
import { PresenceDot } from './PresenceDot'
import { compressedImageFromFile, imageFilesFromTransfer } from '../lib/imagePaste'
import {
  channelAutoDelete,
  channelHasOnlinePeer,
  channelPresenceName,
  channelUnreadCount,
  channelVisibleTo,
  channelVisitBaseline,
  deletionBannerText,
  deletedNoticeLabel,
  generalChannelId,
  groupChatThread,
  readReceiptLabel,
  savedByLabel,
  sortChannelsByUnread,
} from '../lib/messages'
import { MESSAGE_AUTO_DELETE_OPTIONS } from '../lib/storageGuard'
import type { MessageAutoDelete } from '../types'
import { useWorkspacePeople } from '../lib/roster'
import { parseMentions } from '../lib/workDates'
import { formatStamp } from '../lib/time'
import { useApp } from '../state/context'

export function MessagesPanel() {
  const {
    state,
    persona,
    now,
    messageFocus,
    clearMessageFocus,
    openDirectMessage,
    sendChatMessage,
    editChatMessage,
    deleteChatMessage,
    createGroupChannel,
    markChannelRead,
    dismissDeletionNotice,
    toggleSaveChatMessage,
    setChannelAutoDelete,
    pruneExpiredChatMessages,
  } = useApp()
  const roster = useWorkspacePeople()
  const workspace = persona?.workspace ?? 'team'
  const viewer = persona?.name ?? state.session?.displayName ?? ''
  const channels = (state.workspaceData.chatChannels ?? [])
    .filter((channel) => channel.workspace === workspace && channelVisibleTo(channel, viewer, roster))
    .filter((channel, index, list) => list.findIndex((entry) => entry.id === channel.id) === index)
  const messages = state.workspaceData.chatMessages ?? []
  const [activeId, setActiveId] = useState(messageFocus ?? generalChannelId(workspace))
  const [threadOpen, setThreadOpen] = useState(Boolean(messageFocus))
  const [draft, setDraft] = useState('')
  const [photoUrl, setPhotoUrl] = useState('')
  const [photoError, setPhotoError] = useState('')
  const [newOpen, setNewOpen] = useState(false)
  const [groupOpen, setGroupOpen] = useState(false)
  const [groupName, setGroupName] = useState('')
  const [groupMembers, setGroupMembers] = useState<string[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState('')
  const [editPhotoUrl, setEditPhotoUrl] = useState('')
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)
  const editFileRef = useRef<HTMLInputElement | null>(null)
  const threadRef = useRef<HTMLDivElement | null>(null)
  const editingIdRef = useRef<string | null>(null)

  const active = channels.find((channel) => channel.id === activeId) ?? channels[0]
  const thread = useMemo(
    () =>
      messages
        .filter((message) => message.channelId === active?.id && message.workspace === workspace)
        .sort((a, b) => a.createdAt - b.createdAt),
    [active?.id, messages, workspace],
  )
  const threadItems = useMemo(() => groupChatThread(thread), [thread])
  const reads = state.workspaceData.chatReads ?? []
  const activeRead = reads.find((entry) => entry.viewer === viewer && entry.channelId === active?.id)
  const visitReadAt = active ? channelVisitBaseline(`${viewer}:${active.id}`, activeRead?.lastReadAt ?? 0) : 0
  const noticeSince = activeRead?.deletionNoticeAnchorAt ?? visitReadAt
  const deletionBanner = active
    ? deletionBannerText(
        thread.filter((message) => (message.deletedAt ?? 0) > (activeRead?.deletionNoticeSeenAt ?? 0)),
        viewer,
        noticeSince,
        formatStamp,
      )
    : ''

  useEffect(() => {
    if (!messageFocus) return
    setActiveId(messageFocus)
    setThreadOpen(true)
    clearMessageFocus()
  }, [clearMessageFocus, messageFocus])

  useEffect(() => {
    if (!active) return
    pruneExpiredChatMessages()
    const desktop = window.matchMedia('(min-width: 768px)').matches
    if (threadOpen || desktop) markChannelRead(active.id)
  }, [active, markChannelRead, pruneExpiredChatMessages, state.workspaceData.chatReads, thread.length, threadOpen, viewer])

  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight })
  }, [thread.length, active?.id])

  useEffect(() => {
    editingIdRef.current = editingId
  }, [editingId])

  useEffect(() => {
    function onPaste(event: ClipboardEvent) {
      const file = imageFilesFromTransfer(event.clipboardData)[0]
      if (!file) return
      event.preventDefault()
      void attachPhoto(file, editingIdRef.current ? 'edit' : 'composer')
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [])

  async function attachPhoto(file: File, target: 'composer' | 'edit' = 'composer') {
    try {
      const src = await compressedImageFromFile(file)
      if (target === 'edit') setEditPhotoUrl(src)
      else setPhotoUrl(src)
      setPhotoError('')
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : 'Could not add that image.')
    }
  }

  function send() {
    if (!active) return
    if (!draft.trim() && !photoUrl) return
    sendChatMessage(active.id, draft, photoUrl || undefined)
    setDraft('')
    setPhotoUrl('')
    setPhotoError('')
  }

  const others = roster.filter((name) => name !== viewer)

  return (
    <div className={`messages-shell${threadOpen ? ' thread-open' : ''}`}>
      <div className="panel-head">
        <div>
          <h2>Messages</h2>
          <p>Direct messages and group channels for this workspace. Paste a screenshot with Ctrl+V.</p>
        </div>
        <div className="pill-row">
          <button className="btn" type="button" onClick={() => setNewOpen(true)}>
            + New Message
          </button>
          <button className="btn secondary" type="button" onClick={() => setGroupOpen(true)}>
            + New Group Chat
          </button>
        </div>
      </div>

      <div className={`messages-layout${threadOpen ? ' thread-open' : ''}`}>
        <aside className="messages-list item-card">
          {sortChannelsByUnread(channels, messages, reads, viewer).map((channel) => {
              const last = [...messages].reverse().find((message) => message.channelId === channel.id)
              const label =
                channel.kind === 'dm'
                  ? channel.memberNames.find((name) => name !== viewer) ?? channel.name
                  : channel.name
              const preview = !last ? 'No messages yet' : last.deletedAt ? 'Deleted a message' : last.body || 'Photo'
              const unread = channelUnreadCount(channel.id, messages, reads, viewer)
              const peer = channelPresenceName(channel, viewer)
              const groupOnline = channel.kind === 'group' && channelHasOnlinePeer(channel, viewer, state.workspaceData.presenceByUser, now)
              return (
                <button
                  key={channel.id}
                  className={`message-channel${unread ? ' unread' : ''}`}
                  type="button"
                  aria-current={active?.id === channel.id ? 'true' : undefined}
                  onClick={() => {
                    setActiveId(channel.id)
                    setThreadOpen(true)
                    setEditingId(null)
                    setDeleteId(null)
                  }}
                >
                  <span className="message-channel-title">
                    {peer ? <PresenceDot name={peer} /> : (
                      <span className={`presence${groupOnline ? ' online' : ''}`} title={groupOnline ? 'Online now' : 'Offline'} aria-label={groupOnline ? 'Online now' : 'Offline'}>
                        <span className="presence-dot" aria-hidden="true">●</span>
                      </span>
                    )}
                    <strong>{label}</strong>
                    {unread ? <span className="message-unread-badge">{unread}</span> : null}
                  </span>
                  <span className="muted">{preview}</span>
                </button>
              )
            })}
        </aside>

        <section className="messages-thread item-card">
          <div className="row-between messages-thread-head">
            <button className="btn secondary compact messages-back" type="button" onClick={() => setThreadOpen(false)}>
              ← Back to Messages
            </button>
            <h3 className="message-thread-title">
              {active && channelPresenceName(active, viewer) ? <PresenceDot name={channelPresenceName(active, viewer)} showLabel /> : null}
              {active
                ? active.kind === 'dm'
                  ? active.memberNames.find((name) => name !== viewer) ?? active.name
                  : active.name
                : 'Messages'}
            </h3>
            {active ? (
              <label className="message-auto-delete">
                Auto-Delete:
                <select
                  aria-label="Auto-Delete"
                  value={channelAutoDelete(active, state.workspaceData.defaultMessageAutoDelete)}
                  onChange={(event) => setChannelAutoDelete(active.id, event.target.value as MessageAutoDelete)}
                >
                  {MESSAGE_AUTO_DELETE_OPTIONS.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.short}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </div>
          {deletionBanner ? (
            <div className="message-deletion-banner" role="status">
              <p>{deletionBanner}</p>
              <button
                className="btn secondary compact"
                type="button"
                onClick={() => {
                  if (active) dismissDeletionNotice(active.id)
                }}
              >
                Dismiss
              </button>
            </div>
          ) : null}
          <div className="messages-scroll" ref={threadRef}>
            {threadItems.map((item) => {
              if (item.kind === 'deleted') {
                return (
                  <p key={item.ids.join('-')} className="message-tombstone muted">
                    {deletedNoticeLabel(item.author, item.count, item.firstAt, item.lastAt, formatStamp)}
                  </p>
                )
              }
              const message = item.message
              const mine = message.author === viewer
              const editing = editingId === message.id
              return (
                <article key={message.id} className={`message-bubble${mine ? ' mine' : ''}`}>
                  <p className="muted">
                    {message.author} · {formatStamp(message.createdAt)}
                  </p>
                  {editing ? (
                    <form
                      className="message-edit"
                      onSubmit={(event) => {
                        event.preventDefault()
                        editChatMessage(message.id, editDraft, editPhotoUrl)
                        setEditingId(null)
                      }}
                    >
                      <textarea
                        aria-label="Edit message"
                        rows={2}
                        value={editDraft}
                        onChange={(event) => setEditDraft(event.target.value)}
                      />
                      {editPhotoUrl ? (
                        <ImagePreviewCard
                          src={editPhotoUrl}
                          alt="Message attachment"
                          removeLabel="✕ Remove image"
                          replaceLabel="Replace image"
                          onReplace={() => editFileRef.current?.click()}
                          onRemove={() => setEditPhotoUrl('')}
                        />
                      ) : (
                        <button className="btn secondary compact" type="button" onClick={() => editFileRef.current?.click()}>
                          Add image
                        </button>
                      )}
                      <input
                        ref={editFileRef}
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={(event) => {
                          const file = event.target.files?.[0]
                          if (file) void attachPhoto(file, 'edit')
                          event.target.value = ''
                        }}
                      />
                      <div className="pill-row">
                        <button className="btn compact" type="submit">
                          Save
                        </button>
                        <button className="btn secondary compact" type="button" onClick={() => setEditingId(null)}>
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      {message.body ? <p>{message.body}</p> : null}
                      {message.photoUrl ? <img className="social-photo" src={message.photoUrl} alt="Chat attachment" /> : null}
                    </>
                  )}
                  {message.editedAt ? <p className="message-edited muted">Edited {formatStamp(message.editedAt)}</p> : null}
                  {savedByLabel(message.savedBy) ? <p className="message-saved-pill">{savedByLabel(message.savedBy)}</p> : null}
                  {readReceiptLabel(message, active, viewer) ? (
                    <p className="message-receipt muted">{readReceiptLabel(message, active, viewer)}</p>
                  ) : null}
                  {!editing ? (
                    <div className="pill-row message-actions">
                      <button
                        className="btn secondary compact"
                        type="button"
                        aria-label={(message.savedBy ?? []).includes(viewer) ? 'Unsave message' : 'Save message'}
                        onClick={() => toggleSaveChatMessage(message.id)}
                      >
                        {(message.savedBy ?? []).includes(viewer) ? 'Saved' : 'Save'}
                      </button>
                      {mine ? (
                        <>
                          <button
                            className="btn secondary compact"
                            type="button"
                            onClick={() => {
                              setEditingId(message.id)
                              setEditDraft(message.body)
                              setEditPhotoUrl(message.photoUrl ?? '')
                              setDeleteId(null)
                            }}
                          >
                            Edit
                          </button>
                          <button className="btn secondary compact" type="button" onClick={() => setDeleteId(message.id)}>
                            Delete
                          </button>
                        </>
                      ) : null}
                    </div>
                  ) : null}
                  {deleteId === message.id ? (
                    <div className="message-delete-confirm">
                      <p>Delete this message? The other participant(s) will see a deleted-message notice with the timestamp.</p>
                      <div className="pill-row">
                        <button
                          className="btn compact"
                          type="button"
                          onClick={() => {
                            deleteChatMessage(message.id)
                            setDeleteId(null)
                            setEditingId(null)
                          }}
                        >
                          Delete message
                        </button>
                        <button className="btn secondary compact" type="button" onClick={() => setDeleteId(null)}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : null}
                </article>
              )
            })}
            {!thread.length ? <p className="muted">No messages yet. Say hello.</p> : null}
          </div>
          <form
            className="message-composer"
            onSubmit={(event) => {
              event.preventDefault()
              send()
            }}
            onPaste={(event) => {
              const file = imageFilesFromTransfer(event.clipboardData)[0]
              if (!file) return
              event.preventDefault()
              void attachPhoto(file)
            }}
          >
            <textarea
              aria-label="Message"
              rows={2}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  send()
                }
              }}
              placeholder="Write a message. Enter to send, Shift+Enter for a new line."
            />
            {photoUrl ? (
              <ImagePreviewCard
                src={photoUrl}
                alt="Pending attachment"
                removeLabel="✕ Remove image"
                replaceLabel="Replace image"
                onReplace={() => fileRef.current?.click()}
                onRemove={() => {
                  setPhotoUrl('')
                  setPhotoError('')
                }}
              />
            ) : null}
            {photoError ? <p className="form-error">{photoError}</p> : null}
            {draft.trim() && parseMentions(draft, roster).length ? (
              <p className="muted">Mentions will notify {parseMentions(draft, roster).join(', ')}.</p>
            ) : null}
            <div className="pill-row">
              <button className="btn secondary compact" type="button" onClick={() => fileRef.current?.click()}>
                Upload image
              </button>
              <button className="btn" type="submit">
                Send
              </button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void attachPhoto(file)
                event.target.value = ''
              }}
            />
          </form>
        </section>
      </div>

      {newOpen ? (
        <Modal title="New Message" onClose={() => setNewOpen(false)}>
          <div className="stack">
            {others.map((name) => (
              <button
                key={name}
                className="btn secondary"
                type="button"
                onClick={() => {
                  openDirectMessage(name)
                  setNewOpen(false)
                }}
              >
                {name}
              </button>
            ))}
            {!others.length ? <p className="muted">No other members to message yet.</p> : null}
          </div>
        </Modal>
      ) : null}

      {groupOpen ? (
        <Modal title="New Group Chat" onClose={() => setGroupOpen(false)}>
          <form
            className="form-grid"
            onSubmit={(event) => {
              event.preventDefault()
              if (!groupName.trim()) return
              const id = createGroupChannel(groupName, groupMembers)
              setActiveId(id)
              setThreadOpen(true)
              setGroupName('')
              setGroupMembers([])
              setGroupOpen(false)
            }}
          >
            <div className="field">
              <label htmlFor="group-chat-name">Channel name</label>
              <input
                id="group-chat-name"
                value={groupName}
                onChange={(event) => setGroupName(event.target.value)}
                placeholder="#weekend-plans"
              />
            </div>
            <div className="assignee-picks">
              {others.map((name) => (
                <label key={name} className="choice-row">
                  <input
                    type="checkbox"
                    checked={groupMembers.includes(name)}
                    onChange={() =>
                      setGroupMembers((current) =>
                        current.includes(name) ? current.filter((entry) => entry !== name) : [...current, name],
                      )
                    }
                  />
                  {name}
                </label>
              ))}
            </div>
            <button className="btn" type="submit">
              Create channel
            </button>
          </form>
        </Modal>
      ) : null}
    </div>
  )
}
