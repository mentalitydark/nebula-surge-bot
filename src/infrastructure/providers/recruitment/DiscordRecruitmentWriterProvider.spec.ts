import 'reflect-metadata'
import {
  DiscordAPIError,
  type EmbedBuilder,
  resolveColor,
  RESTJSONErrorCodes,
  time,
  TimestampStyles,
  userMention
} from 'discord.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { RecruitmentConfigDto, RecruitmentConfigInterface } from '@/application/contracts'
import type { Client } from 'discordx'

import { RecruitmentRecord } from '@/domain/entities'
import { InvalidArgumentException, NotFoundException } from '@/domain/errors'
import { Image, Platform, UserId } from '@/domain/value-objects'

import { DiscordRecruitmentWriterProvider } from './DiscordRecruitmentWriterProvider'
import {
  RECRUITMENT_EMBED_COLOR,
  RECRUITMENT_EMBED_TITLE,
  RECRUITMENT_FOOTER_PREFIX
} from './recruitmentFormat'

interface SentMessagePayload {
  embeds: EmbedBuilder[]
  files: Array<{ attachment: string, name: string }>
}

interface MockTextChannel {
  isTextBased: () => boolean
  send: (payload: SentMessagePayload) => Promise<void>
}

interface MockNonTextChannel {
  isTextBased: () => boolean
}

describe('DiscordRecruitmentWriterProvider', () => {
  const guildId = '111222333444555666'
  const config: RecruitmentConfigDto = {
    recruitmentChannelId: '777888999000111222',
    recruiterRoleId: '333444555666777888'
  }

  let recruitmentConfigProvider: RecruitmentConfigInterface
  let sendMock: ReturnType<typeof vi.fn<(payload: SentMessagePayload) => Promise<void>>>
  let fetchChannelMock: ReturnType<typeof vi.fn<(channelId: string) => Promise<MockTextChannel | MockNonTextChannel | null>>>
  let fetchGuildMock: ReturnType<typeof vi.fn<(id: string) => Promise<{ channels: { fetch: typeof fetchChannelMock } }>>>
  let clientMock: {
    guilds: {
      fetch: typeof fetchGuildMock
    }
  }
  let sut: DiscordRecruitmentWriterProvider

  const createScreenshot = (): Image => new Image(
    'https://cdn.discordapp.com/attachments/1/2/recruit-proof.png',
    'image/png',
    4096,
    'recruit-proof.png'
  )

  const createDiscordApiError = (code: RESTJSONErrorCodes, status: number, message: string): DiscordAPIError =>
    new DiscordAPIError(
      { message, code },
      code,
      status,
      'GET',
      `/channels/${config.recruitmentChannelId}`,
      {}
    )

  beforeEach(() => {
    recruitmentConfigProvider = {
      getConfig: vi.fn().mockResolvedValue(config)
    }

    sendMock = vi.fn<(payload: SentMessagePayload) => Promise<void>>().mockResolvedValue(undefined)

    const textChannel: MockTextChannel = {
      isTextBased: () => true,
      send: sendMock
    }

    fetchChannelMock = vi.fn<(channelId: string) => Promise<MockTextChannel | MockNonTextChannel | null>>()
      .mockResolvedValue(textChannel)

    fetchGuildMock = vi.fn<(id: string) => Promise<{ channels: { fetch: typeof fetchChannelMock } }>>()
      .mockResolvedValue({
        channels: {
          fetch: fetchChannelMock
        }
      })

    clientMock = {
      guilds: {
        fetch: fetchGuildMock
      }
    }

    sut = new DiscordRecruitmentWriterProvider(
      clientMock as unknown as Client,
      recruitmentConfigProvider
    )
  })

  it('deve publicar registro completo com embed padronizado, cor configurada, footer estruturado, imagem e anexo', async () => {
    const screenshot = createScreenshot()
    const createdAt = new Date('2025-03-15T18:30:00.000Z')
    const record = RecruitmentRecord.create({
      recruiterId: UserId.create('100000000000000001'),
      invitedUserId: UserId.create('200000000000000002'),
      inGameNick: 'ExcaliburPrime',
      platforms: [Platform.PC, Platform.PLAY_STATION],
      screenshot,
      createdAt
    })

    await sut.write(guildId, record)

    expect(recruitmentConfigProvider.getConfig).toHaveBeenCalledWith(guildId)
    expect(fetchGuildMock).toHaveBeenCalledWith(guildId)
    expect(fetchChannelMock).toHaveBeenCalledWith(config.recruitmentChannelId)
    expect(sendMock).toHaveBeenCalledTimes(1)

    const [payload] = sendMock.mock.calls[0]
    expect(payload.embeds).toHaveLength(1)

    const embedJson = payload.embeds[0].toJSON()
    expect(embedJson.color).toBe(resolveColor(RECRUITMENT_EMBED_COLOR))
    expect(embedJson.title).toBe(RECRUITMENT_EMBED_TITLE)
    expect(embedJson.timestamp).toBe(createdAt.toISOString())
    expect(embedJson.footer).toEqual({
      text: `${RECRUITMENT_FOOTER_PREFIX}100000000000000001`
    })
    expect(embedJson.image).toEqual({
      url: `attachment://${screenshot.name}`
    })
    expect(embedJson.fields).toEqual([
      { name: 'Recrutador', value: userMention('100000000000000001'), inline: true },
      { name: 'Usuário do Discord', value: userMention('200000000000000002'), inline: true },
      { name: 'Nick em jogo', value: 'ExcaliburPrime', inline: true },
      { name: 'Plataforma(s)', value: 'PC, PlayStation', inline: true },
      { name: 'Data', value: time(createdAt, TimestampStyles.ShortDateShortTime), inline: true }
    ])

    expect(payload.files).toEqual([
      { attachment: screenshot.url, name: screenshot.name }
    ])
  })

  it('deve preencher o campo Usuário do Discord com Não informado quando invitedUserId estiver ausente', async () => {
    const screenshot = createScreenshot()
    const createdAt = new Date('2025-03-16T09:00:00.000Z')
    const record = RecruitmentRecord.create({
      recruiterId: UserId.create('100000000000000001'),
      inGameNick: 'VoltPrime',
      platforms: [Platform.XBOX],
      screenshot,
      createdAt
    })

    await sut.write(guildId, record)

    expect(sendMock).toHaveBeenCalledTimes(1)

    const [payload] = sendMock.mock.calls[0]
    const embedJson = payload.embeds[0].toJSON()
    const invitedUserField = embedJson.fields?.find(field => field.name === 'Usuário do Discord')

    expect(invitedUserField).toEqual({
      name: 'Usuário do Discord',
      value: 'Não informado',
      inline: true
    })
  })

  it('deve lançar NotFoundException quando o canal de recrutamento não existir', async () => {
    fetchChannelMock.mockResolvedValueOnce(null)

    const record = RecruitmentRecord.create({
      recruiterId: UserId.create('100000000000000001'),
      inGameNick: 'MagPrime',
      platforms: [Platform.PC],
      screenshot: createScreenshot(),
      createdAt: new Date('2025-03-16T09:00:00.000Z')
    })

    await expect(sut.write(guildId, record)).rejects.toThrow(NotFoundException)
    expect(sendMock).not.toHaveBeenCalled()
  })

  it('deve converter DiscordAPIError UnknownChannel em NotFoundException', async () => {
    fetchChannelMock.mockRejectedValueOnce(
      createDiscordApiError(RESTJSONErrorCodes.UnknownChannel, 404, 'Unknown Channel')
    )

    const record = RecruitmentRecord.create({
      recruiterId: UserId.create('100000000000000001'),
      inGameNick: 'NovaPrime',
      platforms: [Platform.PC],
      screenshot: createScreenshot(),
      createdAt: new Date('2025-03-16T09:00:00.000Z')
    })

    await expect(sut.write(guildId, record)).rejects.toThrow(NotFoundException)
    expect(sendMock).not.toHaveBeenCalled()
  })

  it('deve propagar outros erros de DiscordAPIError e erros inesperados ao buscar o canal', async () => {
    const record = RecruitmentRecord.create({
      recruiterId: UserId.create('100000000000000001'),
      inGameNick: 'SarynPrime',
      platforms: [Platform.PC],
      screenshot: createScreenshot(),
      createdAt: new Date('2025-03-16T09:00:00.000Z')
    })

    const missingAccessError = createDiscordApiError(
      RESTJSONErrorCodes.MissingAccess,
      403,
      'Missing Access'
    )
    fetchChannelMock.mockRejectedValueOnce(missingAccessError)

    await expect(sut.write(guildId, record)).rejects.toBe(missingAccessError)
    expect(sendMock).not.toHaveBeenCalled()

    const unexpectedError = new Error('Timeout na API do Discord')
    fetchChannelMock.mockRejectedValueOnce(unexpectedError)

    await expect(sut.write(guildId, record)).rejects.toBe(unexpectedError)
    expect(sendMock).not.toHaveBeenCalled()
  })

  it('deve lançar InvalidArgumentException quando o canal de recrutamento não for baseado em texto', async () => {
    fetchChannelMock.mockResolvedValueOnce({
      isTextBased: () => false
    })

    const record = RecruitmentRecord.create({
      recruiterId: UserId.create('100000000000000001'),
      inGameNick: 'LokiPrime',
      platforms: [Platform.SWITCH],
      screenshot: createScreenshot(),
      createdAt: new Date('2025-03-16T09:00:00.000Z')
    })

    await expect(sut.write(guildId, record)).rejects.toThrow(InvalidArgumentException)
    expect(sendMock).not.toHaveBeenCalled()
  })
})
