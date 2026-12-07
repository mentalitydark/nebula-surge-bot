import { createEmbed } from '@magicyan/discord'
import { AttachmentBuilder, channelMention, time, TimestampStyles, userMention } from 'discord.js'
import { inject, injectable } from 'tsyringe'

import type {
  MessageAttachmentDto,
  RemovedMessageAuditLogDto,
  RemovedMessageAuditLogInterface
} from '@/application/contracts'
import type { Client } from 'discordx'

import { NotFoundException } from '@/domain/errors'
import { channelsId } from '@/infrastructure/config'
import { TOKENS } from '@/infrastructure/container/tokens'
import { colors } from '@/presentation/constants'

@injectable()
export class RemovedMessageAuditLogProvider implements RemovedMessageAuditLogInterface {

  public constructor(
    @inject(TOKENS.DiscordClient)
    private readonly client: Client
  ) { }

  public async log({ executor, targetMessage, removedAt }: RemovedMessageAuditLogDto): Promise<void> {
    const guild = await this.client.guilds.fetch(executor.guildId)
    const channel = await guild.channels.fetch(channelsId.messagesRemoved)

    if (!channel || !channel.isTextBased()) {
      throw new NotFoundException('Canal de mensagens removidas não encontrado')
    }

    await channel.send({
      content: `Mensagem original de ${userMention(targetMessage.authorId)}:`,
      embeds: [createEmbed({
        title: 'Mensagem removida',
        description: targetMessage.content || '*Sem conteúdo de texto*',
        color: colors.danger,
        timestamp: removedAt.toISOString(),
        fields: [
          { name: '👤 Autor', value: userMention(targetMessage.authorId), inline: true },
          { name: '📌 Canal de origem', value: channelMention(targetMessage.channelId), inline: true },
          { name: '🛡️ Ocultada por', value: userMention(executor.id), inline: true },
          { name: '📅 Enviada em', value: time(targetMessage.createdAt, TimestampStyles.ShortDateShortTime), inline: true },
          { name: '🕐 Ocultada em', value: time(removedAt, TimestampStyles.ShortDateShortTime), inline: true }
        ]
      })]
    })

    if (targetMessage.attachments.length === 0) {
      return
    }

    const attachmentFiles = await this.downloadAttachments(targetMessage.attachments)

    if (attachmentFiles.length > 0) {
      await channel.send({
        content: `Anexos de ${userMention(targetMessage.authorId)}:`,
        files: attachmentFiles
      })
    }
  }

  private async downloadAttachments(
    attachments: ReadonlyArray<MessageAttachmentDto>
  ): Promise<AttachmentBuilder[]> {
    const attachmentFiles: Record<string, AttachmentBuilder> = {}

    await Promise.allSettled(attachments.map(async attachment => {
      try {
        const response = await fetch(attachment.url)

        if (!response.ok) {
          return
        }

        const buffer = Buffer.from(await response.arrayBuffer())
        attachmentFiles[attachment.url] = new AttachmentBuilder(buffer, { name: attachment.name })
      } catch {
        return
      }
    }))

    return Object.values(attachmentFiles)
  }

}
