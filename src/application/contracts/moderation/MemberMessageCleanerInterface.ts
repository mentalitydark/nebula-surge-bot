import type { Member } from '@/domain/value-objects'

export interface MemberMessageCleanerInterface {
  deleteRecentMemberMessages(member: Member): Promise<number>
}
