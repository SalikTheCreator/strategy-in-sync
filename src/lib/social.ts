import type { HobbyGroup, SocialPost, SocialRsvp } from '../types'

export const SOCIAL_IMAGE_LIMIT = 350_000

export const TEAM_CLUBS = ['General', 'Gaming', 'Cooking', 'Anime', 'Movies & Shows', 'K-Dramas', 'Sports']

export function clubId(name: string, workspace: 'team' | 'family'): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return `${workspace === 'family' ? 'fhg' : 'hg'}-${slug}`
}

export function socialEventLabel(clubName: string, eventTitle: string): string {
  return `${clubName} — ${eventTitle}`
}

export function postEventLabel(post: SocialPost, groups: Pick<HobbyGroup, 'id' | 'name'>[]): string {
  const club = groups.find((group) => group.id === post.groupId)?.name ?? 'General'
  return socialEventLabel(club, post.eventTitle || post.title)
}

export function rsvpOf(post: SocialPost, viewer: string): SocialRsvp | null {
  if (post.going.includes(viewer)) return 'going'
  if (post.interested.includes(viewer)) return 'interested'
  return null
}

export function rsvpSummary(post: SocialPost): string {
  const going = post.going.length ? `Going (${post.going.length}): ${post.going.join(', ')}` : 'Going (0)'
  const interested = post.interested.length ? `Interested (${post.interested.length}): ${post.interested.join(', ')}` : 'Interested (0)'
  return `${going} · ${interested}`
}

export function isSocialEvent(post: SocialPost): boolean {
  return Boolean(post.eventDate && (post.eventTitle || post.title))
}
