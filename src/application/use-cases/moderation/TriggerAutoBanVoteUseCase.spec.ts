import 'reflect-metadata'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type {
  AutoBanConfigDto,
  AutoBanConfigInterface,
  AutoBanVoteInterface,
  MemberInfoInterface,
  MemberMessageCleanerInterface,
  MemberRoleInterface
} from '@/application/contracts'

import { Member } from '@/domain/value-objects'

import { TriggerAutoBanVoteUseCase, type TriggerAutoBanVoteUseCaseInput } from './TriggerAutoBanVoteUseCase'

describe('TriggerAutoBanVoteUseCase', () => {
  let autoBanConfigProvider: AutoBanConfigInterface
  let memberInfoProvider: MemberInfoInterface
  let memberMessageCleanerProvider: MemberMessageCleanerInterface
  let memberRoleProvider: MemberRoleInterface
  let autoBanVoteProvider: AutoBanVoteInterface
  let sut: TriggerAutoBanVoteUseCase

  const guildId = '123'
  const member = Member.create('789', guildId)
  const monitoredChannelId = 'channel-monitored-1'

  const config: AutoBanConfigDto = {
    monitoredChannels: [monitoredChannelId, 'channel-monitored-2'],
    voteChannelId: 'channel-vote',
    restrictedRoleId: 'role-auto-ban',
    minimumVotes: 2
  }

  const createInput = (overrides?: Partial<TriggerAutoBanVoteUseCaseInput>): TriggerAutoBanVoteUseCaseInput => ({
    member,
    channelId: monitoredChannelId,
    ...overrides
  })

  beforeEach(() => {
    autoBanConfigProvider = {
      getConfig: vi.fn().mockResolvedValue(config)
    }

    memberInfoProvider = {
      getMemberInfo: vi.fn().mockResolvedValue({
        id: member.id,
        username: 'regular-user',
        isStaff: false,
        isBot: false
      })
    }

    memberMessageCleanerProvider = {
      deleteRecentMemberMessages: vi.fn().mockResolvedValue(7)
    }

    memberRoleProvider = {
      hasRole: vi.fn().mockResolvedValue(false),
      getRolesIds: vi.fn().mockResolvedValue([]),
      addRole: vi.fn().mockResolvedValue(undefined),
      removeRoles: vi.fn().mockResolvedValue(undefined)
    }

    autoBanVoteProvider = {
      publishVote: vi.fn().mockResolvedValue(undefined),
      getVoteDetails: vi.fn().mockResolvedValue(null),
      finishVote: vi.fn().mockResolvedValue(undefined)
    }

    sut = new TriggerAutoBanVoteUseCase(
      autoBanConfigProvider,
      memberInfoProvider,
      memberMessageCleanerProvider,
      memberRoleProvider,
      autoBanVoteProvider
    )
  })

  it('não deve executar nenhuma ação quando o canal não for monitorado', async () => {
    await sut.execute(createInput({ channelId: 'channel-regular' }))

    expect(memberInfoProvider.getMemberInfo).not.toHaveBeenCalled()
    expect(memberMessageCleanerProvider.deleteRecentMemberMessages).not.toHaveBeenCalled()
    expect(memberRoleProvider.addRole).not.toHaveBeenCalled()
    expect(autoBanVoteProvider.publishVote).not.toHaveBeenCalled()
  })

  it('não deve executar nenhuma ação quando o membro não for encontrado', async () => {
    vi.mocked(memberInfoProvider.getMemberInfo).mockResolvedValueOnce(null)

    await sut.execute(createInput())

    expect(memberMessageCleanerProvider.deleteRecentMemberMessages).not.toHaveBeenCalled()
    expect(memberRoleProvider.addRole).not.toHaveBeenCalled()
    expect(autoBanVoteProvider.publishVote).not.toHaveBeenCalled()
  })

  it('não deve executar nenhuma ação quando o membro for da equipe', async () => {
    vi.mocked(memberInfoProvider.getMemberInfo).mockResolvedValueOnce({
      id: member.id,
      username: 'staff-user',
      isStaff: true,
      isBot: false
    })

    await sut.execute(createInput())

    expect(memberMessageCleanerProvider.deleteRecentMemberMessages).not.toHaveBeenCalled()
    expect(memberRoleProvider.addRole).not.toHaveBeenCalled()
    expect(autoBanVoteProvider.publishVote).not.toHaveBeenCalled()
  })

  it('não deve executar nenhuma ação quando o membro for um bot', async () => {
    vi.mocked(memberInfoProvider.getMemberInfo).mockResolvedValueOnce({
      id: member.id,
      username: 'bot-user',
      isStaff: false,
      isBot: true
    })

    await sut.execute(createInput())

    expect(memberMessageCleanerProvider.deleteRecentMemberMessages).not.toHaveBeenCalled()
    expect(memberRoleProvider.addRole).not.toHaveBeenCalled()
    expect(autoBanVoteProvider.publishVote).not.toHaveBeenCalled()
  })

  it('deve limpar mensagens, aplicar cargo restrito e publicar votação para membro comum em canal monitorado', async () => {
    await sut.execute(createInput())

    expect(memberMessageCleanerProvider.deleteRecentMemberMessages).toHaveBeenCalledWith(member)
    expect(memberRoleProvider.addRole).toHaveBeenCalledWith(
      member,
      config.restrictedRoleId,
      'Auto ban por enviar mensagens em canais restritos'
    )
    expect(autoBanVoteProvider.publishVote).toHaveBeenCalledWith({
      target: member,
      voteChannelId: config.voteChannelId,
      triggeredChannelId: monitoredChannelId,
      restrictedRoleId: config.restrictedRoleId,
      deletedMessagesCount: 7,
      minimumVotes: config.minimumVotes
    })
  })
})
