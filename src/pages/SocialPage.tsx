import { useEffect, useState } from 'react'
import { BunnyCharm, BunnyCharmRow } from '../components/BunnyMarks'
import { Modal } from '../components/Modal'
import { PersonName } from '../components/PersonName'
import { ImagePreviewCard } from '../components/ImagePreviewCard'
import { MessagesPanel } from '../components/MessagesPanel'
import { PeopleDirectory } from '../components/PeopleDirectory'
import { GIFT_ALLOWANCE, giftRemaining, weekKey } from '../lib/checklistSync'
import { compressedImageFromFile, imageFilesFromTransfer } from '../lib/imagePaste'
import { isSocialEvent, postEventLabel, rsvpOf, rsvpSummary } from '../lib/social'
import { useWorkspacePeople } from '../lib/roster'
import { formatClock, formatStamp } from '../lib/time'
import { useApp } from '../state/context'
import type { HobbyGroup, ShoutOutDraft, SocialPost, SocialPostDraft } from '../types'

const SHOUT_CATEGORIES = ['Above & Beyond', 'Great Mentor', 'Team Player', 'Calm Under Pressure']

function SocialEventCard({
  post,
  groups,
  viewer,
  onRsvp,
}: {
  post: SocialPost
  groups: HobbyGroup[]
  viewer: string
  onRsvp: (postId: string, rsvp: 'going' | 'interested') => void
}) {
  const mine = rsvpOf(post, viewer)
  return (
    <div className="social-event-card">
      <strong>{postEventLabel(post, groups)}</strong>
      <p className="muted">
        {post.eventDate}
        {post.eventStart ? ` · ${formatClock(post.eventStart)}` : ''}
        {post.eventEnd ? `–${formatClock(post.eventEnd)}` : ''}
        {post.location ? ` · ${post.location}` : ''}
      </p>
      <div className="pill-row" style={{ marginTop: 8 }}>
        <button className="storage-pill" type="button" aria-pressed={mine === 'interested'} onClick={() => onRsvp(post.id, 'interested')}>
          Interested
        </button>
        <button className="storage-pill" type="button" aria-pressed={mine === 'going'} onClick={() => onRsvp(post.id, 'going')}>
          Going
        </button>
      </div>
      <p className="muted" style={{ marginTop: 8 }}>
        {rsvpSummary(post)}
      </p>
    </div>
  )
}

function emptyPostDraft(groupId: string): SocialPostDraft {
  return {
    groupId,
    title: '',
    body: '',
    photoUrl: '',
    attachEvent: false,
    eventTitle: '',
    eventDate: '',
    eventStart: '18:00',
    eventEnd: '20:00',
    location: '',
  }
}

function emptyShoutDraft(to: string): ShoutOutDraft {
  return { to, category: '', body: '' }
}

export function SocialPage() {
  const {
    state,
    persona,
    now,
    can,
    giftPoints,
    createHobbyGroup,
    postSocialUpdate,
    toggleSocialLike,
    toggleSocialRsvp,
    socialFocus,
    clearSocialFocus,
    commentSocialPost,
    postShoutOut,
    castEomVote,
    closeEomVoting,
    startNextEomPeriod,
  } = useApp()
  const workspace = persona?.workspace ?? 'team'
  const viewer = persona?.name ?? state.session?.displayName ?? ''
  const sub = state.subTabs.social ?? 'messages'
  const people = useWorkspacePeople()
  const others = people.filter((name) => name !== viewer)
  const currentWeek = weekKey(now)
  const ledger = state.workspaceData.pointLedgers.find((entry) => entry.name === viewer)
  const remaining = giftRemaining(ledger, currentWeek)
  const groups = [...state.workspaceData.hobbyGroups.filter((group) => group.workspace === workspace)].sort((a, b) => {
    if (a.name === 'General') return -1
    if (b.name === 'General') return 1
    return 0
  })
  const posts = state.workspaceData.socialPosts.filter((post) => post.workspace === workspace)
  const gifts = state.workspaceData.pointGifts.filter((gift) => gift.workspace === workspace)
  const shoutOuts = state.workspaceData.shoutOuts.filter((entry) => entry.workspace === workspace)
  const workspacePeriods = state.workspaceData.eomPeriods.filter((entry) => entry.workspace === workspace)
  const period =
    workspacePeriods.find((entry) => entry.status === 'open') ??
    [...workspacePeriods].sort((a, b) => b.id.localeCompare(a.id))[0]
  const myVote = period
    ? state.workspaceData.eomVotes.find((vote) => vote.periodId === period.id && vote.voter === viewer)
    : undefined
  const canManageVoting = can('canCloseEomVoting')

  const leaders = people
    .map((name) => {
      const earned = state.workspaceData.pointLedgers.find((entry) => entry.name === name)?.earned ?? 0
      const tasksCompleted = state.workspaceData.overflowTasks.filter(
        (task) => task.workspace === workspace && task.status === 'done' && task.claimedBy === name,
      ).length
      const helpSolved = state.workspaceData.resolvedHelp.filter(
        (entry) => entry.workspace === workspace && entry.resolvedBy === name,
      ).length
      const pointsReceived = state.workspaceData.pointGifts
        .filter((gift) => gift.workspace === workspace && gift.to === name)
        .reduce((sum, gift) => sum + gift.amount, 0)
      return { name, earned, tasksCompleted, helpSolved, pointsReceived }
    })
    .sort((a, b) => b.earned - a.earned || a.name.localeCompare(b.name))

  const [giftTo, setGiftTo] = useState(others[0] ?? '')
  const [giftAmount, setGiftAmount] = useState('10')
  const [giftNote, setGiftNote] = useState('')
  const generalGroup = groups.find((group) => group.name === 'General')
  const [groupFilter, setGroupFilter] = useState(generalGroup?.id ?? 'all')
  const [photoError, setPhotoError] = useState('')
  const [groupOpen, setGroupOpen] = useState(false)
  const [groupName, setGroupName] = useState('')
  const [shareOpen, setShareOpen] = useState(false)
  const [postDraft, setPostDraft] = useState<SocialPostDraft>(emptyPostDraft(groups[0]?.id ?? ''))
  const [photoDropActive, setPhotoDropActive] = useState(false)
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({})
  const [shoutOpen, setShoutOpen] = useState(false)
  const [shoutDraft, setShoutDraft] = useState<ShoutOutDraft>(emptyShoutDraft(others[0] ?? ''))
  const [voteNominee, setVoteNominee] = useState(myVote?.nominee ?? others[0] ?? '')
  const [voteReason, setVoteReason] = useState(myVote?.reason ?? '')

  const othersKey = others.join('|')
  useEffect(() => {
    const names = othersKey ? othersKey.split('|') : []
    if (!names.includes(giftTo)) setGiftTo(names[0] ?? '')
    if (!names.includes(shoutDraft.to)) setShoutDraft((current) => ({ ...current, to: names[0] ?? '' }))
    if (!names.includes(voteNominee)) setVoteNominee(names[0] ?? '')
  }, [giftTo, othersKey, shoutDraft.to, voteNominee])

  const visiblePosts = posts.filter((post) => groupFilter === 'all' || post.groupId === groupFilter)

  async function attachPostPhotoFile(file: File) {
    try {
      const src = await compressedImageFromFile(file)
      setPhotoError('')
      setPostDraft((current) => ({ ...current, photoUrl: src }))
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : 'Could not add that photo.')
    }
  }

  useEffect(() => {
    if (!shareOpen) return
    function onPaste(event: ClipboardEvent) {
      const file = imageFilesFromTransfer(event.clipboardData)[0]
      if (!file) return
      event.preventDefault()
      void attachPostPhotoFile(file)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [shareOpen])

  useEffect(() => {
    if (!socialFocus) return
    const post = posts.find((entry) => entry.id === socialFocus)
    if (post) setGroupFilter(post.groupId)
    const node = document.getElementById(`social-post-${socialFocus}`)
    node?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    clearSocialFocus()
  }, [clearSocialFocus, posts, socialFocus])

  return (
    <section className="panel">
      {sub === 'messages' ? <MessagesPanel /> : null}
      {sub === 'people' ? <PeopleDirectory /> : null}
      {sub === 'leaderboard' ? (
        <>
          <div className="panel-head">
            <div>
              <h2>
                Leaderboard <BunnyCharmRow kinds={['star', 'heart']} />
              </h2>
              <p>Helpers ranked by earned points, with a simple breakdown managers can use to recognize the team.</p>
            </div>
          </div>
          <ol className="leaderboard-list">
            {leaders.map((entry, index) => (
              <li key={entry.name} className="item-card leader-card">
                <div className="row-between">
                  <div>
                    <p className="leader-rank">#{index + 1}</p>
                    <h3><PersonName name={entry.name} /></h3>
                  </div>
                  <strong>{entry.earned} pts</strong>
                </div>
                <p className="muted">
                  {entry.tasksCompleted} tasks completed · {entry.helpSolved} help solved · {entry.pointsReceived} points received
                </p>
              </li>
            ))}
          </ol>
        </>
      ) : null}

      {sub === 'gifts' ? (
        <>
          <div className="panel-head">
            <div>
              <h2>
                Gift Points <BunnyCharmRow kinds={['heart', 'bunny']} />
              </h2>
              <p>
                {ledger?.earned ?? 0} earned · {remaining} of {GIFT_ALLOWANCE} pts left to gift this week
              </p>
            </div>
          </div>
          <form
            className="form-grid item-card"
            onSubmit={(event) => {
              event.preventDefault()
              giftPoints(giftTo, Number(giftAmount), giftNote)
              setGiftNote('')
            }}
          >
            <div className="form-split">
              <div className="field">
                <label htmlFor="gift-to">Gift to</label>
                <select id="gift-to" value={giftTo} onChange={(event) => setGiftTo(event.target.value)}>
                  {!others.length ? <option value="">No other teammates yet</option> : null}
                  {others.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="gift-amount">Points</label>
                <input
                  id="gift-amount"
                  type="number"
                  min={1}
                  max={remaining}
                  value={giftAmount}
                  onChange={(event) => setGiftAmount(event.target.value)}
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="gift-note">Thank-you note</label>
              <input
                id="gift-note"
                value={giftNote}
                onChange={(event) => setGiftNote(event.target.value)}
                placeholder="Thanks for the handoff"
              />
            </div>
            <button className="btn" type="submit" disabled={remaining <= 0 || !giftTo}>
              Send gift
            </button>
          </form>
          <h3 className="section-title">Recent Gifts & Thank-Yous</h3>
          <div className="stack">
            {gifts.map((gift) => (
              <div key={gift.id} className="item-card">
                <p>
                  <strong>{gift.from}</strong> gifted {gift.amount} pts to <strong>{gift.to}</strong>
                </p>
                {gift.note ? <p style={{ marginTop: 6 }}>{gift.note}</p> : null}
                <p className="muted">{formatStamp(gift.at)}</p>
              </div>
            ))}
            {!gifts.length ? (
              <p className="empty">
                <BunnyCharm kind="heart" />
                No gifts yet. Send the first thank-you.
              </p>
            ) : null}
          </div>
        </>
      ) : null}

      {sub === 'happening' ? (
        <>
          <div className="panel-head">
            <div>
              <h2>
                What's Happening <BunnyCharmRow kinds={['boba', 'kitty']} />
              </h2>
              <p>Casual coworker life, hobbies, and fun events so teammates can get to know each other.</p>
            </div>
            <div className="pill-row">
              <button
                className="btn"
                type="button"
                onClick={() => {
                  setPhotoError('')
                  setPostDraft(emptyPostDraft(groupFilter === 'all' ? (generalGroup?.id ?? groups[0]?.id ?? '') : groupFilter))
                  setShareOpen(true)
                }}
              >
                + Share Update
              </button>
            </div>
          </div>
          <div className="pill-row hobby-filters">
            {groups.map((group) => (
              <button
                key={group.id}
                className="storage-pill"
                type="button"
                aria-pressed={groupFilter === group.id}
                onClick={() => setGroupFilter(group.id)}
              >
                {group.name}
              </button>
            ))}
            <button className="storage-pill" type="button" aria-pressed={groupFilter === 'all'} onClick={() => setGroupFilter('all')}>
              All
            </button>
            <button className="storage-pill" type="button" onClick={() => setGroupOpen(true)}>
              + New Club
            </button>
          </div>
          <div className="stack" style={{ marginTop: 12 }}>
            {visiblePosts.map((post) => {
              const group = groups.find((entry) => entry.id === post.groupId)
              const liked = post.likes.includes(viewer)
              return (
                <article key={post.id} id={`social-post-${post.id}`} className="item-card social-post">
                  <div className="row-between">
                    <h3>{post.title}</h3>
                    <span className="tag">{group?.name ?? 'Club'}</span>
                  </div>
                  <p className="muted">
                    <PersonName name={post.author} /> · {formatStamp(post.createdAt)}
                  </p>
                  <p style={{ marginTop: 8 }}>{post.body}</p>
                  {post.photoUrl ? <img className="social-photo" src={post.photoUrl} alt={post.title} /> : null}
                  {isSocialEvent(post) ? <SocialEventCard post={post} groups={groups} viewer={viewer} onRsvp={toggleSocialRsvp} /> : null}
                  <div className="pill-row" style={{ marginTop: 10 }}>
                    <button className="btn secondary compact" type="button" onClick={() => toggleSocialLike(post.id)}>
                      {liked ? '♥' : '♡'} {post.likes.length}
                    </button>
                  </div>
                  <div className="stack" style={{ marginTop: 10 }}>
                    {post.comments.map((comment) => (
                      <p key={comment.id} className="muted">
                        <strong>{comment.author}</strong> {comment.body}
                      </p>
                    ))}
                  </div>
                  <form
                    className="comment-row"
                    onSubmit={(event) => {
                      event.preventDefault()
                      commentSocialPost(post.id, commentDrafts[post.id] ?? '')
                      setCommentDrafts((current) => ({ ...current, [post.id]: '' }))
                    }}
                  >
                    <input
                      aria-label={`Comment on ${post.title}`}
                      value={commentDrafts[post.id] ?? ''}
                      onChange={(event) => setCommentDrafts((current) => ({ ...current, [post.id]: event.target.value }))}
                      placeholder="Add a comment"
                    />
                    <button className="btn secondary compact" type="submit">
                      Comment
                    </button>
                  </form>
                </article>
              )
            })}
            {!visiblePosts.length ? (
              <p className="empty">
                <BunnyCharm kind="boba" />
                No updates in this group yet.
              </p>
            ) : null}
          </div>
        </>
      ) : null}

      {sub === 'recognition' ? (
        <>
          <div className="panel-head">
            <div>
              <h2>
                Recognition <BunnyCharmRow kinds={['star', 'bunny']} />
              </h2>
              <p>Public shout-outs for the team, plus a private Employee of the Month vote.</p>
            </div>
            <button className="btn" type="button" onClick={() => setShoutOpen(true)}>
              + Recognize a Teammate
            </button>
          </div>

          {period?.status === 'closed' && period.winner ? (
            <div className="winner-banner">
              <p className="leader-rank">Employee of the Month</p>
              <h3>{period.winner}</h3>
              <p className="muted">{period.label}</p>
              {period.highlights.map((highlight) => (
                <p key={highlight} style={{ marginTop: 8 }}>
                  {highlight}
                </p>
              ))}
            </div>
          ) : null}

          <div className="item-card eom-card">
            <div className="row-between">
              <div>
                <h3>Employee of the Month</h3>
                <p className="muted">{period?.label ?? 'Voting is not open'}</p>
              </div>
            </div>
            {period?.status === 'open' ? (
              <form
                className="form-grid"
                style={{ marginTop: 12 }}
                onSubmit={(event) => {
                  event.preventDefault()
                  castEomVote(voteNominee, voteReason)
                }}
              >
                <div className="field">
                  <label htmlFor="eom-nominee">Vote for a teammate</label>
                  <select id="eom-nominee" value={voteNominee} onChange={(event) => setVoteNominee(event.target.value)}>
                    {others.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="eom-reason">Private reason (optional)</label>
                  <input
                    id="eom-reason"
                    value={voteReason}
                    onChange={(event) => setVoteReason(event.target.value)}
                    placeholder="Kept the overnight queue calm"
                  />
                </div>
                <button className="btn" type="submit">
                  {myVote ? 'Update private vote' : 'Cast private vote'}
                </button>
                {myVote ? <p className="quiet-notice">Your vote is recorded privately</p> : null}
              </form>
            ) : (
              <p className="muted" style={{ marginTop: 10 }}>
                Voting is closed for this period.
              </p>
            )}
            {canManageVoting && period?.status === 'open' ? (
              <button className="btn secondary" type="button" style={{ marginTop: 12 }} onClick={() => closeEomVoting()}>
                Close Voting & Announce Winner
              </button>
            ) : null}
            {canManageVoting && period?.status === 'closed' ? (
              <button className="btn secondary" type="button" style={{ marginTop: 12 }} onClick={() => startNextEomPeriod()}>
                Start Next Voting Period
              </button>
            ) : null}
          </div>

          <h3 className="section-title">Coworker Shout-Outs</h3>
          <div className="stack">
            {shoutOuts.map((entry) => (
              <div key={entry.id} className="item-card">
                <div className="row-between">
                  <h3>
                    {entry.from} → {entry.to}
                  </h3>
                  {entry.category ? <span className="tag">{entry.category}</span> : null}
                </div>
                <p style={{ marginTop: 6 }}>{entry.body}</p>
                <p className="muted">{formatStamp(entry.createdAt)}</p>
              </div>
            ))}
            {!shoutOuts.length ? (
              <p className="empty">
                <BunnyCharm kind="kitty" />
                No shout-outs yet.
              </p>
            ) : null}
          </div>
        </>
      ) : null}

      {groupOpen ? (
        <Modal title="New Club" onClose={() => setGroupOpen(false)}>
          <form
            className="form-grid"
            onSubmit={(event) => {
              event.preventDefault()
              if (!groupName.trim()) return
              const id = createHobbyGroup(groupName)
              setGroupFilter(id)
              setGroupName('')
              setGroupOpen(false)
            }}
          >
            <div className="field">
              <label htmlFor="group-name">Club name</label>
              <input id="group-name" value={groupName} onChange={(event) => setGroupName(event.target.value)} />
            </div>
            <button className="btn" type="submit">
              Create club
            </button>
          </form>
        </Modal>
      ) : null}

      {shareOpen ? (
        <Modal title="Share Update" onClose={() => setShareOpen(false)} wide>
          <form
            className={`form-grid${photoDropActive ? ' drop-target' : ''}`}
            onDragOver={(event) => {
              if (![...event.dataTransfer.types].includes('Files')) return
              event.preventDefault()
              setPhotoDropActive(true)
            }}
            onDragLeave={(event) => {
              if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
              setPhotoDropActive(false)
            }}
            onDrop={(event) => {
              if (!imageFilesFromTransfer(event.dataTransfer).length) return
              event.preventDefault()
              setPhotoDropActive(false)
              const file = imageFilesFromTransfer(event.dataTransfer)[0]
              if (file) void attachPostPhotoFile(file)
            }}
            onSubmit={(event) => {
              event.preventDefault()
              if (!postDraft.title.trim() || !postDraft.body.trim() || !postDraft.groupId) return
              if (postDraft.attachEvent && (!postDraft.eventTitle.trim() || !postDraft.eventDate)) return
              postSocialUpdate(postDraft)
              setShareOpen(false)
            }}
          >
            <div className="field">
              <label htmlFor="post-group">Club</label>
              <select
                id="post-group"
                value={postDraft.groupId}
                onChange={(event) => setPostDraft((current) => ({ ...current, groupId: event.target.value }))}
              >
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="post-title">Title</label>
              <input
                id="post-title"
                value={postDraft.title}
                onChange={(event) => setPostDraft((current) => ({ ...current, title: event.target.value }))}
              />
            </div>
            <div className="field">
              <label htmlFor="post-body">Message</label>
              <textarea
                id="post-body"
                rows={4}
                value={postDraft.body}
                onChange={(event) => setPostDraft((current) => ({ ...current, body: event.target.value }))}
              />
            </div>
            <div className="field">
              <label htmlFor="post-photo">Photo (optional)</label>
              <input
                id="post-photo"
                type="file"
                accept="image/*"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (!file) return
                  void attachPostPhotoFile(file)
                }}
              />
              <p className="paste-hint">Upload a photo, drag & drop, or press Ctrl+V to paste</p>
            </div>
            <div className="field">
              <label htmlFor="post-photo-url">Or paste an image URL</label>
              <input
                id="post-photo-url"
                value={postDraft.photoUrl.startsWith('data:') ? '' : postDraft.photoUrl}
                onChange={(event) => setPostDraft((current) => ({ ...current, photoUrl: event.target.value }))}
              />
            </div>
            {photoError ? <p className="quiet-notice">{photoError}</p> : null}
            {postDraft.photoUrl ? (
              <ImagePreviewCard
                src={postDraft.photoUrl}
                alt="Selected update"
                removeLabel="✕ Remove photo"
                onRemove={() => {
                  setPostDraft((current) => ({ ...current, photoUrl: '' }))
                  const input = document.getElementById('post-photo')
                  if (input instanceof HTMLInputElement) input.value = ''
                }}
              />
            ) : null}
            <label className="choice-row">
              <input
                type="checkbox"
                checked={postDraft.attachEvent}
                onChange={(event) => setPostDraft((current) => ({ ...current, attachEvent: event.target.checked }))}
              />
              Attach a Social Event
            </label>
            {postDraft.attachEvent ? (
              <>
                <div className="field">
                  <label htmlFor="post-event-title">Event Title</label>
                  <input
                    id="post-event-title"
                    value={postDraft.eventTitle}
                    onChange={(event) => setPostDraft((current) => ({ ...current, eventTitle: event.target.value }))}
                  />
                </div>
                <div className="form-split">
                  <div className="field">
                    <label htmlFor="post-date">Date</label>
                    <input
                      id="post-date"
                      type="date"
                      value={postDraft.eventDate}
                      onChange={(event) => setPostDraft((current) => ({ ...current, eventDate: event.target.value }))}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="post-location">Location</label>
                    <input
                      id="post-location"
                      value={postDraft.location}
                      onChange={(event) => setPostDraft((current) => ({ ...current, location: event.target.value }))}
                    />
                  </div>
                </div>
                <div className="form-split">
                  <div className="field">
                    <label htmlFor="post-start">Start Time</label>
                    <input
                      id="post-start"
                      type="time"
                      value={postDraft.eventStart}
                      onChange={(event) => setPostDraft((current) => ({ ...current, eventStart: event.target.value }))}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="post-end">End Time</label>
                    <input
                      id="post-end"
                      type="time"
                      value={postDraft.eventEnd}
                      onChange={(event) => setPostDraft((current) => ({ ...current, eventEnd: event.target.value }))}
                    />
                  </div>
                </div>
              </>
            ) : null}
            <button className="btn" type="submit">
              Post update
            </button>
          </form>
        </Modal>
      ) : null}

      {shoutOpen ? (
        <Modal title="Recognize a Teammate" onClose={() => setShoutOpen(false)}>
          <form
            className="form-grid"
            onSubmit={(event) => {
              event.preventDefault()
              if (!shoutDraft.to || !shoutDraft.body.trim()) return
              postShoutOut(shoutDraft)
              setShoutDraft(emptyShoutDraft(others[0] ?? ''))
              setShoutOpen(false)
            }}
          >
            <div className="field">
              <label htmlFor="shout-to">Teammate</label>
              <select
                id="shout-to"
                value={shoutDraft.to}
                onChange={(event) => setShoutDraft((current) => ({ ...current, to: event.target.value }))}
              >
                {others.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="shout-category">Category (optional)</label>
              <select
                id="shout-category"
                value={shoutDraft.category}
                onChange={(event) => setShoutDraft((current) => ({ ...current, category: event.target.value }))}
              >
                <option value="">No category</option>
                {SHOUT_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="shout-body">Shout-out</label>
              <textarea
                id="shout-body"
                rows={4}
                value={shoutDraft.body}
                onChange={(event) => setShoutDraft((current) => ({ ...current, body: event.target.value }))}
              />
            </div>
            <button className="btn" type="submit">
              Post shout-out
            </button>
          </form>
        </Modal>
      ) : null}
    </section>
  )
}
