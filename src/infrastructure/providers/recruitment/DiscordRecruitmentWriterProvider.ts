import { createEmbed } from '@magicyan/discord'
import {
  DiscordAPIError,
  type GuildBasedChannel,
  type GuildTextBasedChannel,
  RESTJSONErrorCodes,
  time,
  TimestampStyles,
  userMention
} from 'discord.js'
import { inject, injectable } from 'tsyringe'

import type { RecruitmentConfigInterface, RecruitmentWriterInterface } from '@/application/contracts'
import type { RecruitmentRecord } from '@/domain/entities'
import type { GuildId } from '@/domain/types'
import type { Client } from 'discordx'

import { APPLICATION_TOKENS } from '@/application/container/tokens'
import { InvalidArgumentException, NotFoundException } from '@/domain/errors'
import { TOKENS } from '@/infrastructure/container/tokens'

import {
  RECRUITMENT_EMBED_COLOR,
  RECRUITMENT_EMBED_TITLE,
  RECRUITMENT_FOOTER_PREFIX
} from './recruitmentFormat'

@injectable()
export class DiscordRecruitmentWriterProvider implements RecruitmentWriterInterface {

  public constructor(
    @inject(TOKENS.DiscordClient)
    private readonly client: Client,
    @inject(APPLICATION_TOKENS.RecruitmentConfigInterface)
    private readonly recruitmentConfigProvider: RecruitmentConfigInterface
  ) { }

  public async write(guildId: GuildId, record: RecruitmentRecord): Promise<void> {
    const config = await this.recruitmentConfigProvider.getConfig(guildId)
    const channel = await this.resolveTextChannel(guildId, config.recruitmentChannelId)

    const recruiterId = record.recruiterId.getValue()
    const invitedUserDisplay = record.invitedUserId
      ? userMention(record.invitedUserId.getValue())
      : 'Não informado'
    const platformsDisplay = record.platforms.map(platform => platform.name).join(', ')

    const embed = createEmbed({
      color: RECRUITMENT_EMBED_COLOR,
      title: RECRUITMENT_EMBED_TITLE,
      timestamp: record.createdAt,
      fields: [
        { name: 'Recrutador', value: userMention(recruiterId), inline: true },
        { name: 'Usuário do Discord', value: invitedUserDisplay, inline: true },
        { name: 'Nick em jogo', value: record.inGameNick, inline: true },
        { name: 'Plataforma(s)', value: platformsDisplay, inline: true },
        { name: 'Data', value: time(record.createdAt, TimestampStyles.ShortDateShortTime), inline: true }
      ],
      footer: { text: `${RECRUITMENT_FOOTER_PREFIX}${recruiterId}` },
      image: { url: `attachment://${record.screenshot.name}` }
    })

    await channel.send({
      embeds: [embed],
      files: [{ attachment: record.screenshot.url, name: record.screenshot.name }]
    })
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

}
