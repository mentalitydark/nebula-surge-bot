import { inject, injectable } from 'tsyringe'

import { APPLICATION_TOKENS } from '@/application/container/tokens'
import { type MemberInfoInterface, type BanUserInterface, type MemberRoleInterface, type StrikeAuditLogInterface, type StrikeConfigInterface, type StrikeLevelDto, type UseCaseInterface, type StrikeAction, StrikeActionType } from '@/application/contracts'
import { Exception, ForbiddenException, InvalidArgumentException } from '@/domain/errors'
import { Member } from '@/domain/value-objects'

export interface ApplyStrikeUseCaseInput {
  readonly targetUser: Member
  readonly executorUser: Member
  readonly reason: string
  readonly increment: boolean
}

@injectable()
export class ApplyStrikeUseCase implements UseCaseInterface<ApplyStrikeUseCaseInput, Promise<StrikeAction>> {

  public constructor(
    @inject(APPLICATION_TOKENS.MemberInfoInterface)
    private readonly memberInfoProvider: MemberInfoInterface,
    @inject(APPLICATION_TOKENS.BanUserInterface)
    private readonly banUserProvider: BanUserInterface,
    @inject(APPLICATION_TOKENS.MemberRoleInterface)
    private readonly memberRoleProvider: MemberRoleInterface,
    @inject(APPLICATION_TOKENS.StrikeConfigInterface)
    private readonly strikeConfigProvider: StrikeConfigInterface,
    @inject(APPLICATION_TOKENS.StrikeAuditLogInterface)
    private readonly strikeAuditLogProvider: StrikeAuditLogInterface
  ) { }

  public async execute({ targetUser, executorUser, reason, increment }: ApplyStrikeUseCaseInput): Promise<StrikeAction> {
    await this.validateTargetUser(targetUser, executorUser)

    const levels = await this.strikeConfigProvider.getStrikeLevels(targetUser.getGuildId())
    if (!levels || levels.length === 0) throw new InvalidArgumentException('Configuração de advertências não encontrada')

    const memberRolesIds = await this.memberRoleProvider.getRolesIds(targetUser)

    const action = await this.getAction(targetUser, levels, increment, memberRolesIds)

    await this.applyAction(targetUser, levels, action, reason, memberRolesIds)

    await this.log(targetUser, executorUser, action, reason)

    return action
  }

  private async log(target: Member, executor: Member, action: StrikeAction, reason: string): Promise<void> {
    if (action.action === StrikeActionType.NOTHING) return

    await this.strikeAuditLogProvider.log({ target, executor, action, reason })
  }

  private async validateTargetUser(targetUser: Member, executorUser: Member): Promise<void> {
    if (targetUser.getId().getValue() === executorUser.getId().getValue()) throw new ForbiddenException('Não é possível aplicar uma advertência a si mesmo')
    if (targetUser.getGuildId() !== executorUser.getGuildId()) throw new ForbiddenException('Não é possível aplicar uma advertência a um membro de outro servidor')

    const memberInfo = await this.memberInfoProvider.getMemberInfo(Member.create(targetUser.id, targetUser.guildId))

    if (!memberInfo) throw new Exception('Membro não encontrado')
    if (memberInfo.isBot) throw new ForbiddenException('Não é possível aplicar uma advertência a um bot')
    if (memberInfo.isStaff) throw new ForbiddenException('Não é possível aplicar uma advertência a um membro da equipe')
  }

  private async getAction(targetUser: Member, levels: ReadonlyArray<StrikeLevelDto>, increment: boolean, memberRolesIds: ReadonlyArray<string>): Promise<StrikeAction> {
    const currentLevel = this.resolveCurrentStrikeRole(levels, memberRolesIds)

    if (!currentLevel && !increment) {
      return { action: StrikeActionType.NOTHING }
    }

    if (currentLevel && !increment) {
      const newLevel = await this.strikeConfigProvider.getPreviousStrikeLevel(targetUser.getGuildId(), currentLevel.level)
      return { action: StrikeActionType.REMOVED, currentLevel, newLevel }
    }

    const newLevel = await this.strikeConfigProvider.getNextStrikeLevel(targetUser.getGuildId(), currentLevel?.level ?? 0)
    return !newLevel ? { action: StrikeActionType.BANNED } : { action: StrikeActionType.ADDED, currentLevel, newLevel }
  }

  private resolveCurrentStrikeRole(levels: ReadonlyArray<StrikeLevelDto>, memberRolesIds: ReadonlyArray<string>): StrikeLevelDto | null {
    const reversedLevels = [...levels].sort((a, b) => b.level - a.level)

    const currentLevel = reversedLevels.find(level => memberRolesIds.includes(level.roleId))

    return currentLevel ? currentLevel : null
  }

  private async ban(targetUser: Member, reason: string): Promise<void> {
    await this.banUserProvider.ban({
      guildId: targetUser.getGuildId(),
      userId: targetUser.getId().getValue(),
      deleteMessageSeconds: 0,
      reason: 'Banido por acumular advertências. Motivo: ' + reason
    })
  }

  private async applyAction(targetUser: Member, levels: ReadonlyArray<StrikeLevelDto>, action: StrikeAction, reason: string, memberRolesIds: ReadonlyArray<string>): Promise<void> {
    if (action.action === StrikeActionType.BANNED) {
      await this.ban(targetUser, reason)
      return
    }

    if (action.action === StrikeActionType.NOTHING) {
      return
    }

    const newStrikeRoleId = action.newLevel?.roleId
    const rolesToRemove: string[] = levels
      .filter(level => level.roleId !== newStrikeRoleId && memberRolesIds.includes(level.roleId))
      .map(level => level.roleId)

    if (newStrikeRoleId) {
      await this.memberRoleProvider.addRole(targetUser, newStrikeRoleId, reason)
    }

    if (rolesToRemove.length > 0) {
      await this.memberRoleProvider.removeRoles(targetUser, rolesToRemove, reason)
    }
  }

}
