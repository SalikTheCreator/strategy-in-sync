import { PERSONAS, TEAMMATES } from '../data'
import { isLiveSyncMode } from './permissions'
import { useApp } from '../state/context'
import type { PeopleProfile, Persona, RoleId, Session, StorageMode, TeamId, WorkspaceMember } from '../types'

export type RosterPerson = {
  name: string
  role: RoleId
  email: string
  team: TeamId
  timeZone: string
}

const DEMO_TEAM = TEAMMATES.filter((name) => name !== 'Alex Rivera')
const DEMO_FAMILY = ['Alex Rivera', 'Household']

export function usesDemoRoster(storageMode: StorageMode, clearedAt?: number): boolean {
  return !isLiveSyncMode(storageMode) && !clearedAt
}

function demoPerson(name: string, profiles: PeopleProfile[], session: Session | null): RosterPerson {
  const profile = profiles.find((entry) => entry.name === name)
  const known = PERSONAS.find((entry) => entry.name === name)
  return {
    name,
    role: profile?.role ?? known?.role ?? (session?.displayName === name ? session.role ?? 'employee' : 'employee'),
    email: known?.email ?? (session?.displayName === name ? session.email : ''),
    team: profile?.team ?? known?.teams[0] ?? 'company',
    timeZone: profile?.timeZone ?? 'America/Indiana/Indianapolis',
  }
}

export function rosterForWorkspace(input: {
  storageMode: StorageMode
  clearedAt?: number
  family: boolean
  members: WorkspaceMember[]
  session: Session | null
  persona: Persona | null
  peopleProfiles: PeopleProfile[]
}): RosterPerson[] {
  if (usesDemoRoster(input.storageMode, input.clearedAt)) {
    const names = input.family ? DEMO_FAMILY : DEMO_TEAM
    return names.map((name) => demoPerson(name, input.peopleProfiles, input.session))
  }

  const people: RosterPerson[] = []
  const seen = new Set<string>()
  for (const member of input.members) {
    const name = member.displayName.trim()
    if (!name || seen.has(name)) continue
    seen.add(name)
    const profile = input.peopleProfiles.find((entry) => entry.name === name)
    people.push({
      name,
      role: member.role,
      email: member.email,
      team: profile?.team ?? 'company',
      timeZone: profile?.timeZone ?? 'America/Indiana/Indianapolis',
    })
  }

  const selfName = (input.session?.displayName || input.persona?.name || '').trim()
  if (selfName && !seen.has(selfName)) {
    const profile = input.peopleProfiles.find((entry) => entry.name === selfName)
    people.unshift({
      name: selfName,
      role: input.session?.role ?? input.persona?.role ?? 'employee',
      email: input.session?.email ?? input.persona?.email ?? '',
      team: profile?.team ?? input.persona?.teams[0] ?? 'company',
      timeZone: profile?.timeZone ?? 'America/Indiana/Indianapolis',
    })
  }
  return people
}

export function rosterNames(input: Parameters<typeof rosterForWorkspace>[0]): string[] {
  return rosterForWorkspace(input).map((person) => person.name)
}

export function useWorkspaceRoster(): RosterPerson[] {
  const { state, members, persona } = useApp()
  return rosterForWorkspace({
    storageMode: state.storageMode,
    clearedAt: state.workspaceData.clearedAt,
    family: persona?.workspace === 'family',
    members,
    session: state.session,
    persona,
    peopleProfiles: state.workspaceData.peopleProfiles ?? [],
  })
}

export function useWorkspacePeople(): string[] {
  return useWorkspaceRoster().map((person) => person.name)
}
