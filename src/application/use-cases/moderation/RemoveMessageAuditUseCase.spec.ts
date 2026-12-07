import 'reflect-metadata'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type {
  MemberInfoInterface,
  MessageModerationInterface,
  MessageSnapshotDto,
  RemovedMessageAuditLogInterface
} from '@/application/contracts'

import { ForbiddenException, NotFoundException } from '@/domain/errors'
import { Member } from '@/domain/value-objects'

import { RemoveMessageAuditUseCase, type RemoveMessageAuditUseCaseInput } from './RemoveMessageAuditUseCase'

describe('RemoveMessageAuditUseCase', () => {
  let memberInfoProvider: MemberInfoInterface
  let messageModerationProvider: MessageModerationInterface
  let removedMessageAuditLogProvider: RemovedMessageAuditLogInterface
  let sut: RemoveMessageAuditUseCase

  const guildId = '123'
  const channelId = 'channel-general'
  const commandMessageId = 'msg-command'
  const targetMessageId = 'msg-target'
  const executor = Member.create('456', guildId)

  const targetMessage: MessageSnapshotDto = {
    id: targetMessageId,
    channelId,
    authorId: '789',
    content: 'Conteúdo impróprio',
    createdAt: new Date('2026-12-07T10:00:00.000Z'),
    attachments: [
      { url: 'https://cdn.discordapp.com/attachments/1/2/image.png', name: 'image.png' }
    ]
  }

  const createInput = (overrides?: Partial<RemoveMessageAuditUseCaseInput>): RemoveMessageAuditUseCaseInput => ({
    executor,
    channelId,
    commandMessageId,
    targetMessageId,
    ...overrides
  })

  beforeEach(() => {
    memberInfoProvider = {
      getMemberInfo: vi.fn().mockResolvedValue({
        id: executor.id,
        username: 'staff-user',
        isStaff: true,
        isBot: false
      })
    }

    messageModerationProvider = {
      getMessage: vi.fn().mockResolvedValue(targetMessage),
      deleteMessage: vi.fn().mockResolvedValue(undefined)
    }

    removedMessageAuditLogProvider = {
      log: vi.fn().mockResolvedValue(undefined)
    }

    sut = new RemoveMessageAuditUseCase(
      memberInfoProvider,
      messageModerationProvider,
      removedMessageAuditLogProvider
    )
  })

  it('deve lançar ForbiddenException quando o executor não for encontrado', async () => {
    vi.mocked(memberInfoProvider.getMemberInfo).mockResolvedValueOnce(null)

    await expect(sut.execute(createInput())).rejects.toThrow(
      new ForbiddenException('Você não tem permissão para usar este comando.')
    )
    expect(messageModerationProvider.getMessage).not.toHaveBeenCalled()
    expect(removedMessageAuditLogProvider.log).not.toHaveBeenCalled()
    expect(messageModerationProvider.deleteMessage).not.toHaveBeenCalled()
  })

  it('deve lançar ForbiddenException quando o executor não for da equipe', async () => {
    vi.mocked(memberInfoProvider.getMemberInfo).mockResolvedValueOnce({
      id: executor.id,
      username: 'regular-user',
      isStaff: false,
      isBot: false
    })

    await expect(sut.execute(createInput())).rejects.toThrow(
      new ForbiddenException('Você não tem permissão para usar este comando.')
    )
    expect(messageModerationProvider.getMessage).not.toHaveBeenCalled()
    expect(removedMessageAuditLogProvider.log).not.toHaveBeenCalled()
    expect(messageModerationProvider.deleteMessage).not.toHaveBeenCalled()
  })

  it('deve lançar ForbiddenException quando o executor for um bot', async () => {
    vi.mocked(memberInfoProvider.getMemberInfo).mockResolvedValueOnce({
      id: executor.id,
      username: 'bot-user',
      isStaff: true,
      isBot: true
    })

    await expect(sut.execute(createInput())).rejects.toThrow(
      new ForbiddenException('Você não tem permissão para usar este comando.')
    )
    expect(messageModerationProvider.getMessage).not.toHaveBeenCalled()
    expect(removedMessageAuditLogProvider.log).not.toHaveBeenCalled()
    expect(messageModerationProvider.deleteMessage).not.toHaveBeenCalled()
  })

  it('não deve registrar auditoria nem deletar mensagens quando a mensagem alvo não for encontrada', async () => {
    vi.mocked(messageModerationProvider.getMessage).mockResolvedValueOnce(null)

    await sut.execute(createInput())

    expect(removedMessageAuditLogProvider.log).not.toHaveBeenCalled()
    expect(messageModerationProvider.deleteMessage).not.toHaveBeenCalled()
  })

  it('deve enviar cópia de auditoria antes de excluir a mensagem alvo e a mensagem do comando', async () => {
    const callOrder: string[] = []

    vi.mocked(removedMessageAuditLogProvider.log).mockImplementationOnce(async () => {
      callOrder.push('log')
    })
    vi.mocked(messageModerationProvider.deleteMessage).mockImplementation(async (_guildId, _channelId, messageId) => {
      callOrder.push(`delete:${messageId}`)
    })

    await sut.execute(createInput())

    expect(removedMessageAuditLogProvider.log).toHaveBeenCalledWith({
      executor,
      targetMessage,
      removedAt: expect.any(Date)
    })
    expect(messageModerationProvider.deleteMessage).toHaveBeenNthCalledWith(1, guildId, channelId, targetMessageId)
    expect(messageModerationProvider.deleteMessage).toHaveBeenNthCalledWith(2, guildId, channelId, commandMessageId)
    expect(callOrder).toEqual(['log', `delete:${targetMessageId}`, `delete:${commandMessageId}`])
  })

  it('não deve excluir mensagens se o envio da auditoria falhar', async () => {
    vi.mocked(removedMessageAuditLogProvider.log).mockRejectedValueOnce(
      new NotFoundException('Canal de mensagens removidas não encontrado')
    )

    await expect(sut.execute(createInput())).rejects.toThrow(NotFoundException)
    expect(messageModerationProvider.deleteMessage).not.toHaveBeenCalled()
  })
})
