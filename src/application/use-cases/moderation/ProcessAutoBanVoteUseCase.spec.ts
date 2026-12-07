import 'reflect-metadata'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type {
  AutoBanConfigDto,
  AutoBanConfigInterface,
  AutoBanVoteInterface,
  BanUserInterface,
  MemberInfoDto,
  MemberInfoInterface,
  MemberRoleInterface
} from '@/application/contracts'

import { AutoBanVoteDecision } from '@/application/contracts'
import { BanPeriod, Member } from '@/domain/value-objects'

import { ProcessAutoBanVoteUseCase, type ProcessAutoBanVoteUseCaseInput } from './ProcessAutoBanVoteUseCase'

describe('ProcessAutoBanVoteUseCase', () => {
  let autoBanConfigProvider: AutoBanConfigInterface
  let autoBanVoteProvider: AutoBanVoteInterface
  let memberInfoProvider: MemberInfoInterface
  let banUserProvider: BanUserInterface
  let memberRoleProvider: MemberRoleInterface
  let sut: ProcessAutoBanVoteUseCase

  const guildId = '123'
  const voteChannelId = 'channel-vote'
  const voteMessageId = 'message-vote-1'
  const restrictedRoleId = 'role-auto-ban'

  const staffVoter1 = Member.create('101', guildId)
  const staffVoter2 = Member.create('102', guildId)
  const regularVoter = Member.create('201', guildId)
  const botVoter = Member.create('202', guildId)
  const targetMember = Member.create('789', guildId)

  const config: AutoBanConfigDto = {
    monitoredChannels: ['channel-monitored-1'],
    voteChannelId,
    restrictedRoleId,
    minimumVotes: 2
  }

  const memberInfoById = new Map<string, MemberInfoDto>([
    [staffVoter1.id, { id: staffVoter1.id, username: 'staff-1', isStaff: true, isBot: false }],
    [staffVoter2.id, { id: staffVoter2.id, username: 'staff-2', isStaff: true, isBot: false }],
    [regularVoter.id, { id: regularVoter.id, username: 'regular-user', isStaff: false, isBot: false }],
    [botVoter.id, { id: botVoter.id, username: 'bot-user', isStaff: true, isBot: true }],
    [targetMember.id, { id: targetMember.id, username: 'target-user', isStaff: false, isBot: false }]
  ])

  const createInput = (overrides?: Partial<ProcessAutoBanVoteUseCaseInput>): ProcessAutoBanVoteUseCaseInput => ({
    voter: staffVoter1,
    channelId: voteChannelId,
    messageId: voteMessageId,
    ...overrides
  })

  beforeEach(() => {
    autoBanConfigProvider = {
      getConfig: vi.fn().mockResolvedValue(config)
    }

    autoBanVoteProvider = {
      publishVote: vi.fn().mockResolvedValue(undefined),
      getVoteDetails: vi.fn().mockResolvedValue({
        target: targetMember,
        approveVoters: [staffVoter1, staffVoter2],
        rejectVoters: []
      }),
      finishVote: vi.fn().mockResolvedValue(undefined)
    }

    memberInfoProvider = {
      getMemberInfo: vi.fn().mockImplementation(async (member: Member) => {
        return memberInfoById.get(member.id) ?? null
      })
    }

    banUserProvider = {
      ban: vi.fn().mockResolvedValue(undefined)
    }

    memberRoleProvider = {
      hasRole: vi.fn().mockResolvedValue(true),
      getRolesIds: vi.fn().mockResolvedValue([restrictedRoleId]),
      addRole: vi.fn().mockResolvedValue(undefined),
      removeRoles: vi.fn().mockResolvedValue(undefined)
    }

    sut = new ProcessAutoBanVoteUseCase(
      autoBanConfigProvider,
      autoBanVoteProvider,
      memberInfoProvider,
      banUserProvider,
      memberRoleProvider
    )
  })

  it('não deve executar nenhuma ação quando a reação ocorrer fora do canal de votação', async () => {
    await sut.execute(createInput({ channelId: 'channel-other' }))

    expect(memberInfoProvider.getMemberInfo).not.toHaveBeenCalled()
    expect(autoBanVoteProvider.getVoteDetails).not.toHaveBeenCalled()
    expect(banUserProvider.ban).not.toHaveBeenCalled()
    expect(memberRoleProvider.removeRoles).not.toHaveBeenCalled()
    expect(autoBanVoteProvider.finishVote).not.toHaveBeenCalled()
  })

  it('não deve executar nenhuma ação quando quem reagiu não for encontrado', async () => {
    await sut.execute(createInput({ voter: Member.create('999', guildId) }))

    expect(autoBanVoteProvider.getVoteDetails).not.toHaveBeenCalled()
    expect(banUserProvider.ban).not.toHaveBeenCalled()
    expect(memberRoleProvider.removeRoles).not.toHaveBeenCalled()
    expect(autoBanVoteProvider.finishVote).not.toHaveBeenCalled()
  })

  it('não deve executar nenhuma ação quando quem reagiu não for da equipe', async () => {
    await sut.execute(createInput({ voter: regularVoter }))

    expect(autoBanVoteProvider.getVoteDetails).not.toHaveBeenCalled()
    expect(banUserProvider.ban).not.toHaveBeenCalled()
    expect(memberRoleProvider.removeRoles).not.toHaveBeenCalled()
    expect(autoBanVoteProvider.finishVote).not.toHaveBeenCalled()
  })

  it('não deve executar nenhuma ação quando quem reagiu for um bot', async () => {
    await sut.execute(createInput({ voter: botVoter }))

    expect(autoBanVoteProvider.getVoteDetails).not.toHaveBeenCalled()
    expect(banUserProvider.ban).not.toHaveBeenCalled()
    expect(memberRoleProvider.removeRoles).not.toHaveBeenCalled()
    expect(autoBanVoteProvider.finishVote).not.toHaveBeenCalled()
  })

  it('não deve executar nenhuma ação quando os detalhes da votação não forem encontrados', async () => {
    vi.mocked(autoBanVoteProvider.getVoteDetails).mockResolvedValueOnce(null)

    await sut.execute(createInput())

    expect(banUserProvider.ban).not.toHaveBeenCalled()
    expect(memberRoleProvider.removeRoles).not.toHaveBeenCalled()
    expect(autoBanVoteProvider.finishVote).not.toHaveBeenCalled()
  })

  it('deve ignorar votos de membros comuns e bots e não encerrar quando votos da staff estiverem abaixo do limiar', async () => {
    vi.mocked(autoBanVoteProvider.getVoteDetails).mockResolvedValueOnce({
      target: targetMember,
      approveVoters: [staffVoter1, regularVoter, botVoter],
      rejectVoters: [regularVoter]
    })

    await sut.execute(createInput())

    expect(banUserProvider.ban).not.toHaveBeenCalled()
    expect(memberRoleProvider.removeRoles).not.toHaveBeenCalled()
    expect(autoBanVoteProvider.finishVote).not.toHaveBeenCalled()
  })

  it('não deve contar o mesmo membro da staff duas vezes na mesma opção de voto', async () => {
    vi.mocked(autoBanVoteProvider.getVoteDetails).mockResolvedValueOnce({
      target: targetMember,
      approveVoters: [staffVoter1, staffVoter1],
      rejectVoters: []
    })

    await sut.execute(createInput())

    expect(banUserProvider.ban).not.toHaveBeenCalled()
    expect(memberRoleProvider.removeRoles).not.toHaveBeenCalled()
    expect(autoBanVoteProvider.finishVote).not.toHaveBeenCalled()
  })

  it('não deve banir nem encerrar a votação quando o membro alvo não for encontrado', async () => {
    vi.mocked(autoBanVoteProvider.getVoteDetails).mockResolvedValueOnce({
      target: Member.create('9999', guildId),
      approveVoters: [staffVoter1, staffVoter2],
      rejectVoters: []
    })

    await sut.execute(createInput())

    expect(banUserProvider.ban).not.toHaveBeenCalled()
    expect(memberRoleProvider.removeRoles).not.toHaveBeenCalled()
    expect(autoBanVoteProvider.finishVote).not.toHaveBeenCalled()
  })

  it('deve banir o membro e encerrar a votação quando votos válidos da staff atingirem o limiar de aprovação', async () => {
    vi.mocked(autoBanVoteProvider.getVoteDetails).mockResolvedValueOnce({
      target: targetMember,
      approveVoters: [staffVoter1, staffVoter2, regularVoter],
      rejectVoters: []
    })

    await sut.execute(createInput())

    expect(banUserProvider.ban).toHaveBeenCalledWith({
      guildId,
      userId: targetMember.id,
      reason: 'Auto ban por enviar mensagens em canais restritos',
      deleteMessageSeconds: BanPeriod.ONE_WEEK.value
    })
    expect(memberRoleProvider.removeRoles).not.toHaveBeenCalled()
    expect(autoBanVoteProvider.finishVote).toHaveBeenCalledWith({
      target: targetMember,
      voteChannelId,
      voteMessageId,
      restrictedRoleId,
      decision: AutoBanVoteDecision.BANNED
    })
  })

  it('deve remover o cargo restrito e encerrar a votação quando votos válidos da staff atingirem o limiar de rejeição', async () => {
    vi.mocked(autoBanVoteProvider.getVoteDetails).mockResolvedValueOnce({
      target: targetMember,
      approveVoters: [regularVoter],
      rejectVoters: [staffVoter1, staffVoter2]
    })

    await sut.execute(createInput())

    expect(banUserProvider.ban).not.toHaveBeenCalled()
    expect(memberRoleProvider.removeRoles).toHaveBeenCalledWith(
      targetMember,
      [restrictedRoleId],
      'Auto ban cancelado'
    )
    expect(autoBanVoteProvider.finishVote).toHaveBeenCalledWith({
      target: targetMember,
      voteChannelId,
      voteMessageId,
      restrictedRoleId,
      decision: AutoBanVoteDecision.CANCELED
    })
  })

  it('deve priorizar o banimento quando aprovação e rejeição atingirem o limiar simultaneamente', async () => {
    vi.mocked(autoBanVoteProvider.getVoteDetails).mockResolvedValueOnce({
      target: targetMember,
      approveVoters: [staffVoter1, staffVoter2],
      rejectVoters: [staffVoter1, staffVoter2]
    })

    await sut.execute(createInput())

    expect(banUserProvider.ban).toHaveBeenCalledWith({
      guildId,
      userId: targetMember.id,
      reason: 'Auto ban por enviar mensagens em canais restritos',
      deleteMessageSeconds: BanPeriod.ONE_WEEK.value
    })
    expect(memberRoleProvider.removeRoles).not.toHaveBeenCalled()
    expect(autoBanVoteProvider.finishVote).toHaveBeenCalledWith({
      target: targetMember,
      voteChannelId,
      voteMessageId,
      restrictedRoleId,
      decision: AutoBanVoteDecision.BANNED
    })
  })

  it('deve chamar ban e finishVote somente uma vez ao ter concorrência de votos', async () => {
    vi.mocked(autoBanVoteProvider.getVoteDetails).mockResolvedValue({
      target: targetMember,
      approveVoters: [staffVoter1, staffVoter2],
      rejectVoters: [staffVoter1, staffVoter2]
    })

    await Promise.all([
      sut.execute(createInput()),
      sut.execute(createInput())
    ])

    expect(banUserProvider.ban).toHaveBeenCalledTimes(1)
    expect(autoBanVoteProvider.finishVote).toHaveBeenCalledTimes(1)
  })

  it('não deve descartar reação simultânea da staff enquanto reação de membro comum aguarda getMemberInfo', async () => {
    let releaseRegularVoter!: () => void
    const regularVoterGate = new Promise<void>(resolve => {
      releaseRegularVoter = resolve
    })

    vi.mocked(memberInfoProvider.getMemberInfo).mockImplementation(async (member: Member) => {
      if (member.id === regularVoter.id) {
        await regularVoterGate
      }

      return memberInfoById.get(member.id) ?? null
    })

    const regularExecution = sut.execute(createInput({ voter: regularVoter }))
    const staffExecution = sut.execute(createInput({ voter: staffVoter1 }))

    await staffExecution
    releaseRegularVoter()
    await regularExecution

    expect(banUserProvider.ban).toHaveBeenCalledTimes(1)
    expect(autoBanVoteProvider.finishVote).toHaveBeenCalledTimes(1)
  })

  it('deve enfileirar reações simultâneas da staff e encerrar a votação quando o segundo evento atingir o limiar', async () => {
    let releaseFirstVoteDetails!: () => void
    const firstVoteGate = new Promise<void>(resolve => {
      releaseFirstVoteDetails = resolve
    })

    vi.mocked(autoBanVoteProvider.getVoteDetails)
      .mockImplementationOnce(async () => {
        await firstVoteGate
        return {
          target: targetMember,
          approveVoters: [staffVoter1],
          rejectVoters: []
        }
      })
      .mockResolvedValueOnce({
        target: targetMember,
        approveVoters: [staffVoter1, staffVoter2],
        rejectVoters: []
      })

    const firstExecution = sut.execute(createInput({ voter: staffVoter1 }))
    const secondExecution = sut.execute(createInput({ voter: staffVoter2 }))

    releaseFirstVoteDetails()
    await Promise.all([firstExecution, secondExecution])

    expect(banUserProvider.ban).toHaveBeenCalledTimes(1)
    expect(autoBanVoteProvider.finishVote).toHaveBeenCalledTimes(1)
  })
})
