import type { Permission, Persona, RoleId, Session } from '../types'

export const PERMISSIONS: Permission[] = [
  'canCreateEvent',
  'canCreateCompanyEvent',
  'canApprovePTO',
  'canApproveSwap',
  'canCustomizeCalendar',
  'canManageChecklists',
  'canDeleteChecklist',
  'canRestoreArchive',
  'canExportArchive',
  'canPurgeArchive',
  'canArchiveKnowledge',
  'canDelegateWork',
  'canEditSessionPolicy',
  'canCloseEomVoting',
]

export const ROLE_PERMISSIONS: Record<RoleId, Permission[]> = {
  employee: ['canCreateEvent', 'canManageChecklists', 'canDeleteChecklist', 'canExportArchive'],
  manager: [
    'canCreateEvent',
    'canCreateCompanyEvent',
    'canApprovePTO',
    'canApproveSwap',
    'canCustomizeCalendar',
    'canManageChecklists',
    'canDeleteChecklist',
    'canRestoreArchive',
    'canExportArchive',
    'canPurgeArchive',
    'canArchiveKnowledge',
    'canDelegateWork',
    'canEditSessionPolicy',
    'canCloseEomVoting',
  ],
  admin: [
    'canCreateEvent',
    'canCreateCompanyEvent',
    'canApprovePTO',
    'canApproveSwap',
    'canCustomizeCalendar',
    'canManageChecklists',
    'canDeleteChecklist',
    'canRestoreArchive',
    'canExportArchive',
    'canPurgeArchive',
    'canArchiveKnowledge',
    'canDelegateWork',
    'canEditSessionPolicy',
    'canCloseEomVoting',
  ],
  personal: [
    'canCreateEvent',
    'canApprovePTO',
    'canApproveSwap',
    'canCustomizeCalendar',
    'canManageChecklists',
    'canDeleteChecklist',
    'canRestoreArchive',
    'canExportArchive',
    'canPurgeArchive',
    'canArchiveKnowledge',
    'canDelegateWork',
    'canEditSessionPolicy',
    'canCloseEomVoting',
  ],
}

export function isDemoOverride(
  role: RoleId,
  permission: Permission,
  demoAllAccess: boolean,
  actorName?: string,
  subjectName?: string,
): boolean {
  if (!demoAllAccess) return false
  if (!can(role, permission, false)) return true
  return Boolean(actorName && subjectName && actorName === subjectName)
}

export type PermissionUser = {
  role: RoleId
  name?: string
}

export function roleFor(persona: Persona | null, session: Session | null): RoleId {
  if (persona?.role) return persona.role
  if (session?.workspace === 'family') return 'personal'
  if (session?.roleLabel.toLowerCase().includes('manager')) return 'manager'
  if (session?.roleLabel.toLowerCase().includes('admin')) return 'admin'
  return 'employee'
}

export function can(user: PermissionUser | RoleId, permission: Permission, demoAllAccess: boolean): boolean {
  if (demoAllAccess) return true
  const role = typeof user === 'string' ? user : user.role
  return ROLE_PERMISSIONS[role].includes(permission)
}

export const MANAGER_SIGNERS = ['Elena Torres', 'Jordan Lee'] as const
