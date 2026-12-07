import { DiscordAPIError, type GuildTextBasedChannel, RESTJSONErrorCodes } from 'discord.js'
import { inject, injectable } from 'tsyringe'

import type { MessageModerationInterface, MessageSnapshotDto } from '@/application/contracts'
import type { GuildId } from '@/domain/types'
import type { Client } from 'discordx'

import { TOKENS } from '@/infrastructure/container/tokens'

@injectable()
export class MessageModerationProvider implements MessageModerationInterface {

  public constructor(
    @inject(TOKENS.DiscordClient)
    private readonly client: Client
  ) { }

  public async getMessage(
    guildId: GuildId,
    channelId: string,
    messageId: string
  ): Promise<MessageSnapshotDto | null> {
    const channel = await this.getTextChannel(guildId, channelId)

    if (!channel) return null

    try {
      const message = await channel.messages.fetch(messageId)

      return {
        id: message.id,
        channelId: message.channelId,
        authorId: message.author.id,
        content: message.content,
        createdAt: message.createdAt,
        attachments: Array.from(message.attachments.values()).map(attachment => ({
          url: attachment.url,
          name: attachment.name
        }))
      }
    } catch (error: unknown) {
      if (error instanceof DiscordAPIError && error.code === RESTJSONErrorCodes.UnknownMessage) {
        return null
      }

      throw error
    }
  }

  public async deleteMessage(
    guildId: GuildId,
    channelId: string,
    messageId: string
  ): Promise<void> {
    const channel = await this.getTextChannel(guildId, channelId)

    if (!channel) return

    try {
      await channel.messages.delete(messageId)
    } catch (error: unknown) {
      if (error instanceof DiscordAPIError && error.code === RESTJSONErrorCodes.UnknownMessage) {
        return
      }

      throw error
    }
  }

  private async getTextChannel(guildId: GuildId, channelId: string): Promise<GuildTextBasedChannel | null> {
    const guild = await this.client.guilds.fetch(guildId)
    const channel = await guild.channels.fetch(channelId)

    if (!channel || !channel.isTextBased()) {
      return null
    }

    return channel
  }

}
