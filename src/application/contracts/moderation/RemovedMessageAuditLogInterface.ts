import type { MessageSnapshotDto } from './MessageModerationInterface'
import type { Member } from '@/domain/value-objects'

export interface RemovedMessageAuditLogDto {
  readonly executor: Member
  readonly targetMessage: MessageSnapshotDto
  readonly removedAt: Date
}

export interface RemovedMessageAuditLogInterface {
  log(dto: RemovedMessageAuditLogDto): Promise<void>
}
