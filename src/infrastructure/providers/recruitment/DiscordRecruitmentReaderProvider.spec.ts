import 'reflect-metadata'
import {
  Collection,
  DiscordAPIError,
  type Message,
  RESTJSONErrorCodes,
  SnowflakeUtil
} from 'discord.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { RecruitmentConfigDto, RecruitmentConfigInterface } from '@/application/contracts'
import type { Client } from 'discordx'

import { InvalidArgumentException, NotFoundException } from '@/domain/errors'
import { RecruitmentPeriod, UserId } from '@/domain/value-objects'

import { DiscordRecruitmentReaderProvider } from './DiscordRecruitmentReaderProvider'
import { RECRUITMENT_FOOTER_PREFIX } from './recruitmentFormat'

interface MockEmbed {
  footer?: { text?: string } | null
  timestamp?: string | null
}

interface MockMessageInput {
  id: string
  createdAt: Date
  authorId?: string
  embeds?: MockEmbed[]
}

interface FetchMessagesOptions {
  limit?: number
  cache?: boolean
  before?: string
}

interface MockTextChannel {
  isTextBased: () => boolean
  messages: {
    fetch: (options: FetchMessagesOptions) => Promise<Collection<string, Message>>
  }
}

interface MockNonTextChannel {
  isTextBased: () => boolean
}

describe('DiscordRecruitmentReaderProvider', () => {
  const guildId = '111222333444555666'
  const botUserId = '999999999999999999'
  const config: RecruitmentConfigDto = {
    recruitmentChannelId: '777888999000111222',
    recruiterRoleId: '333444555666777888'
  }
  const period = RecruitmentPeriod.from(3, 2025)

  let recruitmentConfigProvider: RecruitmentConfigInterface
  let fetchMessagesMock: ReturnType<typeof vi.fn<(options: FetchMessagesOptions) => Promise<Collection<string, Message>>>>
  let fetchChannelMock: ReturnType<typeof vi.fn<(channelId: string) => Promise<MockTextChannel | MockNonTextChannel | null>>>
  let fetchGuildMock: ReturnType<typeof vi.fn<(id: string) => Promise<{ channels: { fetch: typeof fetchChannelMock } }>>>
  let clientMock: {
    user: { id: string } | null
    guilds: {
      fetch: typeof fetchGuildMock
    }
  }
  let sut: DiscordRecruitmentReaderProvider

  const createMockMessage = ({
    id,
    createdAt,
    authorId = botUserId,
    embeds = []
  }: MockMessageInput): Message => ({
    id,
    createdAt,
    author: { id: authorId },
    embeds
  }) as unknown as Message

  const createCollection = (messages: Message[]): Collection<string, Message> => {
    const collection = new Collection<string, Message>()

    for (const message of messages) {
      collection.set(message.id, message)
    }

    return collection
  }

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
    fetchMessagesMock = vi.fn<(options: FetchMessagesOptions) => Promise<Collection<string, Message>>>()
      .mockResolvedValue(new Collection<string, Message>())

    const textChannel: MockTextChannel = {
      isTextBased: () => true,
      messages: {
        fetch: fetchMessagesMock
      }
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
      user: { id: botUserId },
      guilds: {
        fetch: fetchGuildMock
      }
    }

    sut = new DiscordRecruitmentReaderProvider(
      clientMock as unknown as Client,
      recruitmentConfigProvider
    )
  })

  it('deve retornar RecruitmentSummaryDto para mensagens válidas e usar cache false com before via Snowflake em período passado', async () => {
    const startBoundaryDate = new Date('2025-03-01T00:00:00.000Z')
    const midMonthDate = new Date('2025-03-15T14:30:00.000Z')
    const endBoundaryDate = new Date('2025-03-31T23:59:59.999Z')

    fetchMessagesMock.mockResolvedValueOnce(createCollection([
      createMockMessage({
        id: '3',
        createdAt: endBoundaryDate,
        embeds: [{ footer: { text: `${RECRUITMENT_FOOTER_PREFIX}100000000000000001` } }]
      }),
      createMockMessage({
        id: '2',
        createdAt: midMonthDate,
        embeds: [
          { footer: { text: 'embed-secundario' } },
          { footer: { text: `${RECRUITMENT_FOOTER_PREFIX} 200000000000000002 ` } }
        ]
      }),
      createMockMessage({
        id: '1',
        createdAt: startBoundaryDate,
        embeds: [{ footer: { text: `${RECRUITMENT_FOOTER_PREFIX}300000000000000003` } }]
      })
    ]))

    const result = await sut.listByPeriod(guildId, period)

    expect(recruitmentConfigProvider.getConfig).toHaveBeenCalledWith(guildId)
    expect(fetchGuildMock).toHaveBeenCalledWith(guildId)
    expect(fetchChannelMock).toHaveBeenCalledWith(config.recruitmentChannelId)
    expect(fetchMessagesMock).toHaveBeenCalledTimes(1)

    const [firstFetchOptions] = fetchMessagesMock.mock.calls[0]
    expect(firstFetchOptions.limit).toBe(100)
    expect(firstFetchOptions.cache).toBe(false)
    expect(firstFetchOptions.before).toBeDefined()
    expect(SnowflakeUtil.timestampFrom(firstFetchOptions.before as string)).toBe(period.getPeriod().end.getTime() + 60_000)

    expect(result).toHaveLength(3)

    expect(result[0].recruiterId).toBeInstanceOf(UserId)
    expect(result[0].recruiterId.getValue()).toBe('100000000000000001')
    expect(result[0].createdAt).toEqual(endBoundaryDate)

    expect(result[1].recruiterId).toBeInstanceOf(UserId)
    expect(result[1].recruiterId.getValue()).toBe('200000000000000002')
    expect(result[1].createdAt).toEqual(midMonthDate)

    expect(result[2].recruiterId).toBeInstanceOf(UserId)
    expect(result[2].recruiterId.getValue()).toBe('300000000000000003')
    expect(result[2].createdAt).toEqual(startBoundaryDate)
  })

  it('não deve enviar before inicial ao buscar mensagens do período atual e deve usar cache false', async () => {
    const currentPeriod = RecruitmentPeriod.current()
    const now = new Date()

    fetchMessagesMock.mockResolvedValueOnce(createCollection([
      createMockMessage({
        id: '50',
        createdAt: now,
        embeds: [{ footer: { text: `${RECRUITMENT_FOOTER_PREFIX}100000000000000001` } }]
      })
    ]))

    const result = await sut.listByPeriod(guildId, currentPeriod)

    expect(fetchMessagesMock).toHaveBeenCalledTimes(1)
    expect(fetchMessagesMock).toHaveBeenCalledWith({ limit: 100, cache: false })
    expect(result).toHaveLength(1)
    expect(result[0].recruiterId.getValue()).toBe('100000000000000001')
    expect(result[0].createdAt).toEqual(now)
  })

  it('deve paginar múltiplas páginas usando before e cache false até página com menos de 100 mensagens', async () => {
    const page1Messages = Array.from({ length: 100 }, (_, index) =>
      createMockMessage({
        id: String(200 - index),
        createdAt: new Date(Date.UTC(2025, 2, 20, 23, 59, 0) - index * 1000),
        embeds: [{ footer: { text: `${RECRUITMENT_FOOTER_PREFIX}100000000000000001` } }]
      })
    )

    const page2Messages = [
      createMockMessage({
        id: '100',
        createdAt: new Date('2025-03-10T12:00:00.000Z'),
        embeds: [{ footer: { text: `${RECRUITMENT_FOOTER_PREFIX}200000000000000002` } }]
      }),
      createMockMessage({
        id: '99',
        createdAt: new Date('2025-03-05T12:00:00.000Z'),
        embeds: [{ footer: { text: `${RECRUITMENT_FOOTER_PREFIX}300000000000000003` } }]
      })
    ]

    fetchMessagesMock
      .mockResolvedValueOnce(createCollection(page1Messages))
      .mockResolvedValueOnce(createCollection(page2Messages))

    const result = await sut.listByPeriod(guildId, period)

    expect(fetchMessagesMock).toHaveBeenCalledTimes(2)
    const [firstCallOptions] = fetchMessagesMock.mock.calls[0]
    expect(firstCallOptions.limit).toBe(100)
    expect(firstCallOptions.cache).toBe(false)
    expect(SnowflakeUtil.timestampFrom(firstCallOptions.before as string)).toBe(period.getPeriod().end.getTime() + 60_000)
    expect(fetchMessagesMock).toHaveBeenNthCalledWith(2, { limit: 100, cache: false, before: '101' })
    expect(result).toHaveLength(102)
    expect(result[100].recruiterId.getValue()).toBe('200000000000000002')
    expect(result[101].recruiterId.getValue()).toBe('300000000000000003')
  })

  it('deve interromper a paginação antecipadamente ao encontrar mensagem anterior ao início do período', async () => {
    const page1Messages = Array.from({ length: 100 }, (_, index) =>
      createMockMessage({
        id: String(300 - index),
        createdAt: new Date(Date.UTC(2025, 2, 15, 12, 0, 0) - index * 1000),
        embeds: [{ footer: { text: `${RECRUITMENT_FOOTER_PREFIX}100000000000000001` } }]
      })
    )

    const page2Messages = Array.from({ length: 100 }, (_, index) => {
      if (index < 2) {
        return createMockMessage({
          id: String(200 - index),
          createdAt: new Date(Date.UTC(2025, 2, 1, 1, 0, 0) - index * 1000),
          embeds: [{ footer: { text: `${RECRUITMENT_FOOTER_PREFIX}200000000000000002` } }]
        })
      }

      return createMockMessage({
        id: String(200 - index),
        createdAt: new Date(Date.UTC(2025, 1, 28, 23, 59, 59) - index * 1000),
        embeds: [{ footer: { text: `${RECRUITMENT_FOOTER_PREFIX}300000000000000003` } }]
      })
    })

    fetchMessagesMock
      .mockResolvedValueOnce(createCollection(page1Messages))
      .mockResolvedValueOnce(createCollection(page2Messages))

    const result = await sut.listByPeriod(guildId, period)

    expect(fetchMessagesMock).toHaveBeenCalledTimes(2)
    expect(fetchMessagesMock).toHaveBeenNthCalledWith(2, { limit: 100, cache: false, before: '201' })
    expect(result).toHaveLength(102)
    expect(result.every(summary => summary.recruiterId.getValue() !== '300000000000000003')).toBe(true)
  })

  it('deve ignorar mensagens posteriores ao fim do período, de outros autores, sem embed ou com footer inválido', async () => {
    const validDate = new Date('2025-03-10T10:00:00.000Z')

    fetchMessagesMock.mockResolvedValueOnce(createCollection([
      createMockMessage({
        id: '10',
        createdAt: new Date('2025-04-01T00:00:00.000Z'),
        embeds: [{ footer: { text: `${RECRUITMENT_FOOTER_PREFIX}100000000000000001` } }]
      }),
      createMockMessage({
        id: '9',
        createdAt: new Date('2025-03-25T10:00:00.000Z'),
        authorId: '555555555555555555',
        embeds: [{ footer: { text: `${RECRUITMENT_FOOTER_PREFIX}100000000000000002` } }]
      }),
      createMockMessage({
        id: '8',
        createdAt: new Date('2025-03-20T10:00:00.000Z'),
        embeds: []
      }),
      createMockMessage({
        id: '7',
        createdAt: new Date('2025-03-18T10:00:00.000Z'),
        embeds: [{ footer: null }, { footer: { text: undefined } }]
      }),
      createMockMessage({
        id: '6',
        createdAt: new Date('2025-03-16T10:00:00.000Z'),
        embeds: [{ footer: { text: 'other:prefix:100000000000000003' } }]
      }),
      createMockMessage({
        id: '5',
        createdAt: new Date('2025-03-14T10:00:00.000Z'),
        embeds: [{ footer: { text: `${RECRUITMENT_FOOTER_PREFIX}not-a-number` } }]
      }),
      createMockMessage({
        id: '4',
        createdAt: new Date('2025-03-12T10:00:00.000Z'),
        embeds: [{ footer: { text: `${RECRUITMENT_FOOTER_PREFIX}   ` } }]
      }),
      createMockMessage({
        id: '3',
        createdAt: validDate,
        embeds: [{ footer: { text: `${RECRUITMENT_FOOTER_PREFIX}400000000000000004` } }]
      })
    ]))

    const result = await sut.listByPeriod(guildId, period)

    expect(result).toHaveLength(1)
    expect(result[0].recruiterId.getValue()).toBe('400000000000000004')
    expect(result[0].createdAt).toEqual(validDate)
  })

  it('deve retornar lista vazia quando client.user for nulo ou canal não possuir mensagens', async () => {
    clientMock.user = null
    fetchMessagesMock.mockResolvedValueOnce(createCollection([
      createMockMessage({
        id: '1',
        createdAt: new Date('2025-03-10T10:00:00.000Z'),
        embeds: [{ footer: { text: `${RECRUITMENT_FOOTER_PREFIX}100000000000000001` } }]
      })
    ]))

    const resultWithoutBotUser = await sut.listByPeriod(guildId, period)
    expect(resultWithoutBotUser).toEqual([])

    clientMock.user = { id: botUserId }
    fetchMessagesMock.mockResolvedValueOnce(new Collection<string, Message>())

    const resultEmptyChannel = await sut.listByPeriod(guildId, period)
    expect(resultEmptyChannel).toEqual([])
  })

  it('deve lançar NotFoundException quando o canal de recrutamento não for encontrado', async () => {
    fetchChannelMock.mockResolvedValueOnce(null)

    await expect(sut.listByPeriod(guildId, period)).rejects.toThrow(NotFoundException)
    expect(fetchMessagesMock).not.toHaveBeenCalled()
  })

  it('deve converter DiscordAPIError UnknownChannel em NotFoundException', async () => {
    fetchChannelMock.mockRejectedValueOnce(
      createDiscordApiError(RESTJSONErrorCodes.UnknownChannel, 404, 'Unknown Channel')
    )

    await expect(sut.listByPeriod(guildId, period)).rejects.toThrow(NotFoundException)
    expect(fetchMessagesMock).not.toHaveBeenCalled()
  })

  it('deve propagar outros erros de DiscordAPIError e erros inesperados ao buscar o canal', async () => {
    const missingAccessError = createDiscordApiError(
      RESTJSONErrorCodes.MissingAccess,
      403,
      'Missing Access'
    )
    fetchChannelMock.mockRejectedValueOnce(missingAccessError)

    await expect(sut.listByPeriod(guildId, period)).rejects.toBe(missingAccessError)
    expect(fetchMessagesMock).not.toHaveBeenCalled()

    const unexpectedError = new Error('Falha de rede')
    fetchChannelMock.mockRejectedValueOnce(unexpectedError)

    await expect(sut.listByPeriod(guildId, period)).rejects.toBe(unexpectedError)
    expect(fetchMessagesMock).not.toHaveBeenCalled()
  })

  it('deve contabilizar pela data do embed na virada do mês e não duplicar no mês seguinte', async () => {
    const embedTimestamp = '2025-03-31T23:59:59.900Z'
    const messageCreatedAt = new Date('2025-04-01T00:00:02.000Z')
    const boundaryMessage = createMockMessage({
      id: '900',
      createdAt: messageCreatedAt,
      embeds: [{
        footer: { text: `${RECRUITMENT_FOOTER_PREFIX}100000000000000001` },
        timestamp: embedTimestamp
      }]
    })

    fetchMessagesMock.mockResolvedValueOnce(createCollection([boundaryMessage]))
    const marchResult = await sut.listByPeriod(guildId, RecruitmentPeriod.from(3, 2025))

    expect(marchResult).toHaveLength(1)
    expect(marchResult[0].recruiterId.getValue()).toBe('100000000000000001')
    expect(marchResult[0].createdAt).toEqual(new Date(embedTimestamp))

    fetchMessagesMock.mockResolvedValueOnce(createCollection([boundaryMessage]))
    const aprilResult = await sut.listByPeriod(guildId, RecruitmentPeriod.from(4, 2025))

    expect(aprilResult).toHaveLength(0)
  })

  it('deve usar message.createdAt como fallback quando o embed não possuir timestamp válido', async () => {
    const messageCreatedAt = new Date('2025-03-15T12:00:00.000Z')

    fetchMessagesMock.mockResolvedValueOnce(createCollection([
      createMockMessage({
        id: '901',
        createdAt: messageCreatedAt,
        embeds: [{
          footer: { text: `${RECRUITMENT_FOOTER_PREFIX}100000000000000001` },
          timestamp: 'invalid-timestamp'
        }]
      })
    ]))

    const result = await sut.listByPeriod(guildId, period)

    expect(result).toHaveLength(1)
    expect(result[0].createdAt).toEqual(messageCreatedAt)
  })

  it('deve lançar InvalidArgumentException quando o canal de recrutamento não for baseado em texto', async () => {
    fetchChannelMock.mockResolvedValueOnce({
      isTextBased: () => false
    })

    await expect(sut.listByPeriod(guildId, period)).rejects.toThrow(InvalidArgumentException)
    expect(fetchMessagesMock).not.toHaveBeenCalled()
  })
})
