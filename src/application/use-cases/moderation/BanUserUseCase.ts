import { inject, injectable } from 'tsyringe'

import type { UseCaseInterface, BanUserInterface, BanAuditLogInterface, MemberInfoInterface } from '@/application/contracts'

import { APPLICATION_TOKENS } from '@/application/container/tokens'
import { Exception, ForbiddenException } from '@/domain/errors'
import { type BanPeriod, type Image, Member, UserId } from '@/domain/value-objects'

export interface BanUserInput {
  readonly guildId: string
  readonly executorId: string
  readonly targetUserId: string
  readonly reason: string
  readonly deleteMessagePeriod: BanPeriod
  readonly attachment?: Image
}

@injectable()
export class BanUserUseCase implements UseCaseInterface<BanUserInput, void> {

  public constructor(
    @inject(APPLICATION_TOKENS.MemberInfoInterface)
    private readonly memberInfoProvider: MemberInfoInterface,
    @inject(APPLICATION_TOKENS.BanUserInterface)
    private readonly banUserProvider: BanUserInterface,
    @inject(APPLICATION_TOKENS.BanAuditLogInterface)
    private readonly banAuditLogProvider: BanAuditLogInterface
  ) { }

  public async execute(data: BanUserInput): Promise<void> {
    const memberInfo = await this.memberInfoProvider.getMemberInfo(Member.create(data.targetUserId, data.guildId))

    if (!memberInfo) throw new Exception('Membro não encontrado.')
    if (memberInfo.id === data.executorId) throw new ForbiddenException('Não é possível banir a si mesmo.')
    if (memberInfo.isStaff) throw new ForbiddenException('Não é possível banir um membro da equipe.')
    if (memberInfo.isBot) throw new ForbiddenException('Não é possível banir um bot.')

    await this.banUserProvider.ban({
      guildId: data.guildId,
      userId: data.targetUserId,
      reason: data.reason,
      deleteMessageSeconds: data.deleteMessagePeriod.value,
    })

    await this.banAuditLogProvider.log({
      guildId: data.guildId,
      executorId: UserId.create(data.executorId),
      targetUserId: UserId.create(data.targetUserId),
      reason: data.reason,
      deleteMessageBanPeriodLabel: data.deleteMessagePeriod.label,
      attachment: data.attachment
    })
  }

}
