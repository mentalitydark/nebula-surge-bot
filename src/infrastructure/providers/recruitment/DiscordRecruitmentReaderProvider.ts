import {
  DiscordAPIError,
  type GuildBasedChannel,
  type GuildTextBasedChannel,
  type Message,
  RESTJSONErrorCodes,
  SnowflakeUtil
} from 'discord.js'
import { inject, injectable } from 'tsyringe'

import type {
  RecruitmentConfigInterface,
  RecruitmentReaderInterface,
  RecruitmentSummaryDto
} from '@/application/contracts'
import type { GuildId } from '@/domain/types'
import type { Client } from 'discordx'

import { APPLICATION_TOKENS } from '@/application/container/tokens'
import { InvalidArgumentException, NotFoundException } from '@/domain/errors'
import { type RecruitmentPeriod, UserId } from '@/domain/value-objects'
import { TOKENS } from '@/infrastructure/container/tokens'

import { RECRUITMENT_FOOTER_PREFIX } from './recruitmentFormat'

@injectable()
export class DiscordRecruitmentReaderProvider implements RecruitmentReaderInterface {

  public constructor(
    @inject(TOKENS.DiscordClient)
    private readonly client: Client,
    @inject(APPLICATION_TOKENS.RecruitmentConfigInterface)
    private readonly recruitmentConfigProvider: RecruitmentConfigInterface
  ) { }

  public async listByPeriod(
    guildId: GuildId,
    period: RecruitmentPeriod
  ): Promise<ReadonlyArray<RecruitmentSummaryDto>> {
    const config = await this.recruitmentConfigProvider.getConfig(guildId)
    const channel = await this.resolveTextChannel(guildId, config.recruitmentChannelId)

    const { start, end } = period.getPeriod()
    const summaries: RecruitmentSummaryDto[] = []
    let before: string | undefined = end.getTime() < Date.now()
      ? SnowflakeUtil.generate({ timestamp: end.getTime() + 1 }).toString()
      : undefined

    while (true) {
      const messages = await channel.messages.fetch({
        limit: 100,
        cache: false,
        ...(before ? { before } : {})
      })

      if (messages.size === 0) {
        break
      }

      let reachedBeforePeriod = false

      for (const message of messages.values()) {
        if (message.createdAt < start) {
          reachedBeforePeriod = true
          break
        }

        if (message.createdAt > end) {
          continue
        }

        if (!this.client.user || message.author.id !== this.client.user.id) {
          continue
        }

        const recruiterId = this.extractRecruiterId(message)

        if (!recruiterId) {
          continue
        }

        summaries.push({
          recruiterId,
          createdAt: message.createdAt
        })
      }

      if (reachedBeforePeriod || messages.size < 100) {
        break
      }

      before = messages.last()?.id

      if (!before) {
        break
      }
    }

    return summaries
  }

  private async resolveTextChannel(guildId: GuildId, channelId: string): Promise<GuildTextBasedChannel> {
    const guild = await this.client.guilds.fetch(guildId)
    let channel: GuildBasedChannel | null

    try {
      channel = await guild.channels.fetch(channelId)
    } catch (error: unknown) {
      if (error instanceof DiscordAPIError && error.code === RESTJSONErrorCodes.UnknownChannel) {
        channel = null
      } else {
        throw error
      }
    }

    if (!channel) {
      throw new NotFoundException(`Canal de recrutamento com ID ${channelId} não encontrado`)
    }

    if (!channel.isTextBased()) {
      throw new InvalidArgumentException(`Canal de recrutamento com ID ${channelId} não é baseado em texto`)
    }

    return channel
  }

  private extractRecruiterId(message: Message): UserId | null {
    for (const embed of message.embeds) {
      const footerText = embed.footer?.text

      if (!footerText || !footerText.startsWith(RECRUITMENT_FOOTER_PREFIX)) {
        continue
      }

      const rawId = footerText.slice(RECRUITMENT_FOOTER_PREFIX.length).trim()

      if (!/^\d+$/.test(rawId)) {
        continue
      }

      return UserId.create(rawId)
    }

    return null
  }

}
