import type { Member } from '@/domain/value-objects'

export interface MemberInfoDto {
  readonly id: string
  readonly username: string
  readonly isStaff: boolean
  readonly isBot: boolean
}

export interface MemberInfoInterface {
  getMemberInfo(member: Member): Promise<MemberInfoDto | null>
}
