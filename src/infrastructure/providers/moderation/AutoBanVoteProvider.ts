import { brBuilder, createEmbed } from '@magicyan/discord'
import {
  channelMention,
  DiscordAPIError,
  type GuildTextBasedChannel,
  type Message,
  RESTJSONErrorCodes,
  roleMention,
  userMention
} from 'discord.js'
import { inject, injectable } from 'tsyringe'

import type { GuildId } from '@/domain/types'
import type { Client } from 'discordx'

import {
  AutoBanVoteDecision,
  type AutoBanVoteDetailsDto,
  type AutoBanVoteInterface,
  type FinishAutoBanVoteDto,
  type PublishAutoBanVoteDto
} from '@/application/contracts'
import { Member } from '@/domain/value-objects'
import { TOKENS } from '@/infrastructure/container/tokens'
import { colors } from '@/presentation/constants'

@injectable()
export class AutoBanVoteProvider implements AutoBanVoteInterface {

  public constructor(
    @inject(TOKENS.DiscordClient)
    private readonly client: Client
  ) { }

  public async publishVote(dto: PublishAutoBanVoteDto): Promise<void> {
    const voteChannel = await this.getTextChannel(dto.target.guildId, dto.voteChannelId)

    if (!voteChannel) return

    const voteMessage = await voteChannel.send({
      embeds: [createEmbed({
        color: colors.danger,
        title: '⚠️ Votação de Ban',
        description: brBuilder(
          `O membro ${userMention(dto.target.id)} enviou uma mensagem no canal ${channelMention(dto.triggeredChannelId)} e recebeu o cargo ${roleMention(dto.restrictedRoleId)}. \`${dto.deletedMessagesCount}\` mensagens foram removidas.`,
          '',
          '**Como votar:**',
          `✅ — Votar pelo **ban** do membro. Com ${dto.minimumVotes} votos de conselheiros, o membro será banido do servidor.`,
          `❌ — Votar pelo **cancelamento**. Com ${dto.minimumVotes} votos de conselheiros, o cargo ${roleMention(dto.restrictedRoleId)} será removido e o processo será encerrado.`
        ),
        fields: [{ name: '👤 Membro', value: userMention(dto.target.id), inline: true }],
        footer: `ID do membro: \`${dto.target.id}\``,
        timestamp: new Date()
      })]
    })

    await Promise.allSettled([
      voteMessage.react('✅'),
      voteMessage.react('❌')
    ])
  }

  public async getVoteDetails(
    guildId: GuildId,
    voteChannelId: string,
    voteMessageId: string
  ): Promise<AutoBanVoteDetailsDto | null> {
    const voteChannel = await this.getTextChannel(guildId, voteChannelId)

    if (!voteChannel) return null

    const voteMessage = await this.fetchMessage(voteChannel, voteMessageId)

    if (!voteMessage) return null

    const targetMemberId = this.extractMemberIdFromVoteMessage(voteMessage)

    if (!targetMemberId) return null

    const { approveVoters, rejectVoters } = await this.extractVoters(voteMessage, guildId)

    return {
      target: Member.create(targetMemberId, guildId),
      approveVoters,
      rejectVoters
    }
  }

  public async finishVote(dto: FinishAutoBanVoteDto): Promise<void> {
    const voteChannel = await this.getTextChannel(dto.target.guildId, dto.voteChannelId)

    if (!voteChannel) return

    const resultMessage = dto.decision === AutoBanVoteDecision.BANNED
      ? `O membro ${userMention(dto.target.id)} foi **banido** do servidor.`
      : `O cargo ${roleMention(dto.restrictedRoleId)} do membro ${userMention(dto.target.id)} foi **removido**.`

    await voteChannel.send(resultMessage)

    try {
      await voteChannel.messages.delete(dto.voteMessageId)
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

  private async fetchMessage(channel: GuildTextBasedChannel, messageId: string): Promise<Message | null> {
    try {
      return await channel.messages.fetch(messageId)
    } catch (error: unknown) {
      if (error instanceof DiscordAPIError && error.code === RESTJSONErrorCodes.UnknownMessage) {
        return null
      }

      throw error
    }
  }

  private extractMemberIdFromVoteMessage(message: Message): string | null {
    const memberIdMatch = message.embeds[0]?.footer?.text?.match(/ID do membro: `(\d+)`/)
    return memberIdMatch ? memberIdMatch[1] : null
  }

  private async extractVoters(
    message: Message,
    guildId: GuildId
  ): Promise<{ approveVoters: ReadonlyArray<Member>; rejectVoters: ReadonlyArray<Member> }> {
    let approveVoters: ReadonlyArray<Member> = []
    let rejectVoters: ReadonlyArray<Member> = []

    for (const reaction of message.reactions.cache.values()) {
      if (reaction.emoji.name !== '✅' && reaction.emoji.name !== '❌') {
        continue
      }

      const users = await reaction.users.fetch()
      const voters = Array
        .from(users.values())
        .filter(user => !user.bot)
        .map(user => Member.create(user.id, guildId))

      if (reaction.emoji.name === '✅') {
        approveVoters = voters
      } else {
        rejectVoters = voters
      }
    }

    return { approveVoters, rejectVoters }
  }

}
