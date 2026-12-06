import 'reflect-metadata'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type {
  BanUserInterface,
  MemberInfoInterface,
  MemberRoleInterface,
  StrikeAuditLogInterface,
  StrikeConfigInterface,
  StrikeLevelDto
} from '@/application/contracts'

import { StrikeActionType } from '@/application/contracts'
import { Exception, ForbiddenException, InvalidArgumentException } from '@/domain/errors'
import { Member } from '@/domain/value-objects'

import { ApplyStrikeUseCase, type ApplyStrikeUseCaseInput } from './ApplyStrikeUseCase'

describe('ApplyStrikeUseCase', () => {
  let memberInfoProvider: MemberInfoInterface
  let banUserProvider: BanUserInterface
  let memberRoleProvider: MemberRoleInterface
  let strikeConfigProvider: StrikeConfigInterface
  let strikeAuditLogProvider: StrikeAuditLogInterface
  let sut: ApplyStrikeUseCase

  const strikeLevels: ReadonlyArray<StrikeLevelDto> = [
    { level: 1, roleId: 'role-strike-1' },
    { level: 2, roleId: 'role-strike-2' },
    { level: 3, roleId: 'role-strike-3' }
  ]

  const guildId = '123'
  const executorUser = Member.create('456', guildId)
  const targetUser = Member.create('789', guildId)
  const reason = 'Desrespeito às regras do servidor'

  const createInput = (overrides?: Partial<ApplyStrikeUseCaseInput>): ApplyStrikeUseCaseInput => ({
    targetUser,
    executorUser,
    reason,
    increment: true,
    ...overrides
  })

  beforeEach(() => {
    memberInfoProvider = {
      getMemberInfo: vi.fn().mockResolvedValue({
        id: targetUser.id,
        username: 'target-user',
        isStaff: false,
        isBot: false
      })
    }
    banUserProvider = {
      ban: vi.fn().mockResolvedValue(undefined)
    }

    memberRoleProvider = {
      hasRole: vi.fn().mockResolvedValue(false),
      getRolesIds: vi.fn().mockResolvedValue([]),
      addRole: vi.fn().mockResolvedValue(undefined),
      removeRoles: vi.fn().mockResolvedValue(undefined)
    }

    strikeConfigProvider = {
      getStrikeLevels: vi.fn().mockResolvedValue(strikeLevels),
      getNextStrikeLevel: vi.fn().mockImplementation(async (_guildId: string, currentLevel: number) => {
        return strikeLevels.find(level => level.level === currentLevel + 1) ?? null
      }),
      getPreviousStrikeLevel: vi.fn().mockImplementation(async (_guildId: string, currentLevel: number) => {
        return strikeLevels.find(level => level.level === currentLevel - 1) ?? null
      })
    }

    strikeAuditLogProvider = {
      log: vi.fn().mockResolvedValue(undefined)
    }

    sut = new ApplyStrikeUseCase(
      memberInfoProvider,
      banUserProvider,
      memberRoleProvider,
      strikeConfigProvider,
      strikeAuditLogProvider
    )
  })

  it('não deve permitir que o executor aplique strike em si mesmo', async () => {
    const input = createInput({ targetUser: executorUser })

    await expect(sut.execute(input)).rejects.toThrow(
      new ForbiddenException('Não é possível aplicar uma advertência a si mesmo')
    )
    expect(memberInfoProvider.getMemberInfo).not.toHaveBeenCalled()
    expect(memberRoleProvider.addRole).not.toHaveBeenCalled()
    expect(memberRoleProvider.removeRoles).not.toHaveBeenCalled()
    expect(banUserProvider.ban).not.toHaveBeenCalled()
    expect(strikeAuditLogProvider.log).not.toHaveBeenCalled()
  })

  it('não deve permitir aplicar strike em um membro de outro servidor', async () => {
    const otherGuildTarget = Member.create('789', '999')
    const input = createInput({ targetUser: otherGuildTarget })

    await expect(sut.execute(input)).rejects.toThrow(
      new ForbiddenException('Não é possível aplicar uma advertência a um membro de outro servidor')
    )
    expect(memberInfoProvider.getMemberInfo).not.toHaveBeenCalled()
    expect(memberRoleProvider.addRole).not.toHaveBeenCalled()
    expect(memberRoleProvider.removeRoles).not.toHaveBeenCalled()
    expect(banUserProvider.ban).not.toHaveBeenCalled()
    expect(strikeAuditLogProvider.log).not.toHaveBeenCalled()
  })

  it('deve lançar exceção quando o membro alvo não for encontrado', async () => {
    vi.mocked(memberInfoProvider.getMemberInfo).mockResolvedValueOnce(null)

    await expect(sut.execute(createInput())).rejects.toThrow(
      new Exception('Membro não encontrado')
    )
    expect(memberRoleProvider.addRole).not.toHaveBeenCalled()
    expect(memberRoleProvider.removeRoles).not.toHaveBeenCalled()
    expect(banUserProvider.ban).not.toHaveBeenCalled()
    expect(strikeAuditLogProvider.log).not.toHaveBeenCalled()
  })

  it('não deve permitir aplicar strike em um bot', async () => {
    vi.mocked(memberInfoProvider.getMemberInfo).mockResolvedValueOnce({
      id: targetUser.id,
      username: 'bot-user',
      isStaff: false,
      isBot: true
    })

    await expect(sut.execute(createInput())).rejects.toThrow(
      new ForbiddenException('Não é possível aplicar uma advertência a um bot')
    )
    expect(memberRoleProvider.addRole).not.toHaveBeenCalled()
    expect(memberRoleProvider.removeRoles).not.toHaveBeenCalled()
    expect(banUserProvider.ban).not.toHaveBeenCalled()
    expect(strikeAuditLogProvider.log).not.toHaveBeenCalled()
  })

  it('não deve permitir aplicar strike em um membro da equipe', async () => {
    vi.mocked(memberInfoProvider.getMemberInfo).mockResolvedValueOnce({
      id: targetUser.id,
      username: 'staff-user',
      isStaff: true,
      isBot: false
    })

    await expect(sut.execute(createInput())).rejects.toThrow(
      new ForbiddenException('Não é possível aplicar uma advertência a um membro da equipe')
    )
    expect(memberRoleProvider.addRole).not.toHaveBeenCalled()
    expect(memberRoleProvider.removeRoles).not.toHaveBeenCalled()
    expect(banUserProvider.ban).not.toHaveBeenCalled()
    expect(strikeAuditLogProvider.log).not.toHaveBeenCalled()
  })

  it('deve lançar exceção quando não houver níveis de strike configurados', async () => {
    vi.mocked(strikeConfigProvider.getStrikeLevels).mockResolvedValueOnce([])

    await expect(sut.execute(createInput())).rejects.toThrow(
      new InvalidArgumentException('Configuração de advertências não encontrada')
    )
    expect(memberRoleProvider.addRole).not.toHaveBeenCalled()
    expect(memberRoleProvider.removeRoles).not.toHaveBeenCalled()
    expect(banUserProvider.ban).not.toHaveBeenCalled()
    expect(strikeAuditLogProvider.log).not.toHaveBeenCalled()
  })

  it('deve aplicar o primeiro strike sem remover cargos e registrar auditoria', async () => {
    vi.mocked(memberRoleProvider.getRolesIds).mockResolvedValueOnce(['role-member'])

    const result = await sut.execute(createInput({ increment: true }))

    expect(result).toEqual({
      action: StrikeActionType.ADDED,
      currentLevel: null,
      newLevel: strikeLevels[0]
    })
    expect(memberRoleProvider.addRole).toHaveBeenCalledWith(targetUser, 'role-strike-1', reason)
    expect(memberRoleProvider.removeRoles).not.toHaveBeenCalled()
    expect(banUserProvider.ban).not.toHaveBeenCalled()
    expect(strikeAuditLogProvider.log).toHaveBeenCalledWith({
      target: targetUser,
      executor: executorUser,
      action: result,
      reason
    })
  })

  it('deve escalar o strike, remover o cargo anterior e registrar auditoria', async () => {
    vi.mocked(memberRoleProvider.getRolesIds).mockResolvedValueOnce(['role-strike-1'])

    const result = await sut.execute(createInput({ increment: true }))

    expect(result).toEqual({
      action: StrikeActionType.ADDED,
      currentLevel: strikeLevels[0],
      newLevel: strikeLevels[1]
    })
    expect(memberRoleProvider.addRole).toHaveBeenCalledWith(targetUser, 'role-strike-2', reason)
    expect(memberRoleProvider.removeRoles).toHaveBeenCalledWith(targetUser, ['role-strike-1'], reason)
    expect(banUserProvider.ban).not.toHaveBeenCalled()
    expect(strikeAuditLogProvider.log).toHaveBeenCalledWith({
      target: targetUser,
      executor: executorUser,
      action: result,
      reason
    })
  })

  it('deve banir o usuário e registrar auditoria ao ultrapassar o limite máximo de strikes', async () => {
    vi.mocked(memberRoleProvider.getRolesIds).mockResolvedValueOnce(['role-strike-3'])

    const result = await sut.execute(createInput({ increment: true }))

    expect(result).toEqual({
      action: StrikeActionType.BANNED
    })
    expect(banUserProvider.ban).toHaveBeenCalledWith({
      guildId,
      userId: targetUser.id,
      deleteMessageSeconds: 0,
      reason: `Banido por acumular advertências. Motivo: ${reason}`
    })
    expect(memberRoleProvider.addRole).not.toHaveBeenCalled()
    expect(memberRoleProvider.removeRoles).not.toHaveBeenCalled()
    expect(strikeAuditLogProvider.log).toHaveBeenCalledWith({
      target: targetUser,
      executor: executorUser,
      action: result,
      reason
    })
  })

  it('deve retornar NOTHING sem efeitos colaterais quando increment for false e o membro não possuir strikes', async () => {
    vi.mocked(memberRoleProvider.getRolesIds).mockResolvedValueOnce(['role-member'])

    const result = await sut.execute(createInput({ increment: false }))

    expect(result).toEqual({
      action: StrikeActionType.NOTHING
    })
    expect(memberRoleProvider.addRole).not.toHaveBeenCalled()
    expect(memberRoleProvider.removeRoles).not.toHaveBeenCalled()
    expect(banUserProvider.ban).not.toHaveBeenCalled()
    expect(strikeAuditLogProvider.log).not.toHaveBeenCalled()
  })

  it('deve reduzir o strike para o nível anterior, remover o cargo atual e registrar auditoria', async () => {
    vi.mocked(memberRoleProvider.getRolesIds).mockResolvedValueOnce(['role-strike-2'])

    const result = await sut.execute(createInput({ increment: false }))

    expect(result).toEqual({
      action: StrikeActionType.REMOVED,
      currentLevel: strikeLevels[1],
      newLevel: strikeLevels[0]
    })
    expect(memberRoleProvider.addRole).toHaveBeenCalledWith(targetUser, 'role-strike-1', reason)
    expect(memberRoleProvider.removeRoles).toHaveBeenCalledWith(targetUser, ['role-strike-2'], reason)
    expect(banUserProvider.ban).not.toHaveBeenCalled()
    expect(strikeAuditLogProvider.log).toHaveBeenCalledWith({
      target: targetUser,
      executor: executorUser,
      action: result,
      reason
    })
  })

  it('deve remover o último strike sem adicionar novo cargo e registrar auditoria', async () => {
    vi.mocked(memberRoleProvider.getRolesIds).mockResolvedValueOnce(['role-strike-1'])

    const result = await sut.execute(createInput({ increment: false }))

    expect(result).toEqual({
      action: StrikeActionType.REMOVED,
      currentLevel: strikeLevels[0],
      newLevel: null
    })
    expect(memberRoleProvider.addRole).not.toHaveBeenCalled()
    expect(memberRoleProvider.removeRoles).toHaveBeenCalledWith(targetUser, ['role-strike-1'], reason)
    expect(banUserProvider.ban).not.toHaveBeenCalled()
    expect(strikeAuditLogProvider.log).toHaveBeenCalledWith({
      target: targetUser,
      executor: executorUser,
      action: result,
      reason
    })
  })

  it('deve considerar o maior nível quando o membro possuir múltiplos cargos de strike com níveis fora de ordem', async () => {
    const unorderedLevels: ReadonlyArray<StrikeLevelDto> = [
      strikeLevels[1],
      strikeLevels[0],
      strikeLevels[2]
    ]
    vi.mocked(strikeConfigProvider.getStrikeLevels).mockResolvedValueOnce(unorderedLevels)
    vi.mocked(memberRoleProvider.getRolesIds).mockResolvedValueOnce(['role-strike-1', 'role-strike-2'])

    const result = await sut.execute(createInput({ increment: true }))

    expect(result).toEqual({
      action: StrikeActionType.ADDED,
      currentLevel: strikeLevels[1],
      newLevel: strikeLevels[2]
    })
    expect(memberRoleProvider.addRole).toHaveBeenCalledWith(targetUser, 'role-strike-3', reason)
    expect(memberRoleProvider.removeRoles).toHaveBeenCalledWith(
      targetUser,
      expect.arrayContaining(['role-strike-1', 'role-strike-2']),
      reason
    )
    expect(strikeAuditLogProvider.log).toHaveBeenCalledWith({
      target: targetUser,
      executor: executorUser,
      action: result,
      reason
    })
  })
})
