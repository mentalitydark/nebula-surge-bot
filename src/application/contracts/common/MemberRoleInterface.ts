import type { Member } from '@/domain/value-objects'

export interface MemberRoleInterface {
  hasRole(member: Member, roleId: string): Promise<boolean>
  getRolesIds(member: Member): Promise<ReadonlyArray<string>>
  addRole(member: Member, roleId: string, reason: string): Promise<void>
  removeRoles(member: Member, roleId: ReadonlyArray<string>, reason?: string): Promise<void>
}
