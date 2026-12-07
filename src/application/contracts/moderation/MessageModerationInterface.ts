import type { GuildId } from '@/domain/types'

export interface MessageAttachmentDto {
  readonly url: string
  readonly name: string
}

export interface MessageSnapshotDto {
  readonly id: string
  readonly channelId: string
  readonly authorId: string
  readonly content: string
  readonly createdAt: Date
  readonly attachments: ReadonlyArray<MessageAttachmentDto>
}

export interface MessageModerationInterface {
  getMessage(guildId: GuildId, channelId: string, messageId: string): Promise<MessageSnapshotDto | null>
  deleteMessage(guildId: GuildId, channelId: string, messageId: string): Promise<void>
}
