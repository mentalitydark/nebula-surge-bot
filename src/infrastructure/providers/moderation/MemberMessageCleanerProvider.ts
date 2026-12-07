import { inject, injectable } from 'tsyringe'

import type { MemberMessageCleanerInterface } from '@/application/contracts'
import type { Member } from '@/domain/value-objects'
import type { Guild, GuildMember, NonThreadGuildBasedChannel } from 'discord.js'
import type { Client } from 'discordx'

import { TOKENS } from '@/infrastructure/container/tokens'

@injectable()
export class MemberMessageCleanerProvider implements MemberMessageCleanerInterface {
  private readonly CHUNK_SIZE = 5

  public constructor(
    @inject(TOKENS.DiscordClient)
    private readonly client: Client
  ) { }

  public async deleteRecentMemberMessages(member: Member): Promise<number> {
    const guild = await this.client.guilds.fetch(member.guildId)
    const guildMember = await guild.members.fetch(member.id)

    const channels = await this.getChannels(guild, guildMember)

    if (!channels || channels.length === 0) return 0

    const messagesDeleted: { [channelId: string]: number } = {}

    const chunks = this.getChunkedArray(channels, this.CHUNK_SIZE)

    for (const chunk of chunks) {
      await Promise.allSettled(
        chunk.map(async channel => {
          messagesDeleted[channel.id] = await this.deleteMessagesFromChannel(channel, guildMember)
        })
      )
    }

    return Object.values(messagesDeleted).reduce((acc, val) => acc + val, 0)
  }

  private async deleteMessagesFromChannel(channel: NonThreadGuildBasedChannel, member: GuildMember): Promise<number> {
    if (!channel || !channel.isTextBased() || !channel.permissionsFor(member)?.has('SendMessages')) return 0

    const messages = await channel.messages.fetch({ limit: 100 })
    const memberMessages = messages.filter(msg => msg.author.id === member.id)

    if (memberMessages.size > 0) {
      const bulkDeleted = await channel.bulkDelete(memberMessages, true)

      return bulkDeleted.size ?? 0
    }

    return 0
  }

  private getChunkedArray<T>(array: T[], chunkSize: number): T[][] {
    const chunks: T[][] = []
    for (let i = 0; i < array.length; i += chunkSize) {
      chunks.push(array.slice(i, i + chunkSize))
    }
    return chunks
  }

  private async getChannels(guild: Guild, member: GuildMember): Promise<NonThreadGuildBasedChannel[]> {
    const channels = await guild.channels.fetch()

    return Array
      .from(channels.values())
      .filter((channel): channel is NonThreadGuildBasedChannel =>
        Boolean(channel && channel.isTextBased() && channel.permissionsFor(member)?.has('SendMessages'))
      )
  }

}
