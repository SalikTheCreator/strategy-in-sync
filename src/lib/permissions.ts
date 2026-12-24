import type { Permission, Persona, RoleId, Session, StorageMode } from '../types'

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
  'canInviteMembers',
  'canRemoveMembers',
  'canAssignRoles',
  'canPromoteAdmins',
  'canConfigureTeams',
  'canManageSync',
  'canExportBackup',
  'canOverridePolicies',
]

const EMPLOYEE_PERMISSIONS: Permission[] = [
  'canCreateEvent',
  'canManageChecklists',
  'canDeleteChecklist',
  'canExportArchive',
]

const MANAGER_PERMISSIONS: Permission[] = [
  ...EMPLOYEE_PERMISSIONS,
  'canCreateCompanyEvent',
  'canApprovePTO',
  'canApproveSwap',
  'canCustomizeCalendar',
  'canRestoreArchive',
  'canPurgeArchive',
  'canArchiveKnowledge',
  'canDelegateWork',
  'canCloseEomVoting',
]

const ADMIN_PERMISSIONS: Permission[] = [
  ...MANAGER_PERMISSIONS,
  'canEditSessionPolicy',
  'canInviteMembers',
  'canRemoveMembers',
  'canAssignRoles',
  'canConfigureTeams',
]

const SUPER_USER_PERMISSIONS: Permission[] = [
  ...ADMIN_PERMISSIONS,
  'canPromoteAdmins',
  'canManageSync',
  'canExportBackup',
  'canOverridePolicies',
]

export const ROLE_PERMISSIONS: Record<RoleId, Permission[]> = {
  employee: EMPLOYEE_PERMISSIONS,
  manager: MANAGER_PERMISSIONS,
  admin: ADMIN_PERMISSIONS,
  super_user: SUPER_USER_PERMISSIONS,
  personal: SUPER_USER_PERMISSIONS,
}

export const ROLE_LABELS: Record<RoleId, string> = {
  employee: 'Standard Employee',
  manager: 'Manager',
  admin: 'Admin',
  super_user: 'Super User',
  personal: 'Personal / Family',
}

export const ROLE_RANK: Record<RoleId, number> = {
  employee: 1,
  manager: 2,
  admin: 3,
  super_user: 4,
  personal: 4,
}

export function isLiveSyncMode(mode: StorageMode): boolean {
  return mode === 'cloud' || mode === 'local-network'
}

export function effectiveDemoAllAccess(mode: StorageMode, demoAllAccess: boolean): boolean {
  if (isLiveSyncMode(mode)) return false
  return demoAllAccess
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
  if (session?.role) return session.role
  if (persona?.role) return persona.role
  if (session?.workspace === 'family') return 'personal'
  const label = session?.roleLabel.toLowerCase() ?? ''
  if (label.includes('super')) return 'super_user'
  if (label.includes('admin')) return 'admin'
  if (label.includes('manager')) return 'manager'
  return 'employee'
}

export function can(user: PermissionUser | RoleId, permission: Permission, demoAllAccess: boolean): boolean {
  if (demoAllAccess) return true
  const role = typeof user === 'string' ? user : user.role
  return ROLE_PERMISSIONS[role].includes(permission)
}

export function assignableRoles(actor: RoleId): RoleId[] {
  if (actor === 'super_user' || actor === 'personal') return ['employee', 'manager', 'admin', 'super_user']
  if (actor === 'admin') return ['employee', 'manager']
  return []
}

export const MANAGER_SIGNERS = ['Elena Torres', 'Jordan Lee'] as const
