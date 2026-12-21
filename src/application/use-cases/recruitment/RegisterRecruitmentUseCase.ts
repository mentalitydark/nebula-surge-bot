import { inject, injectable } from 'tsyringe'

import type { RecruitmentWriterInterface, UseCaseInterface } from '@/application/contracts'
import type { GuildId } from '@/domain/types'
import type { Image, Platform, UserId } from '@/domain/value-objects'

import { APPLICATION_TOKENS } from '@/application/container/tokens'
import { RecruitmentRecord } from '@/domain/entities'

export interface RegisterRecruitmentUseCaseInput {
  readonly guildId: GuildId
  readonly recruiterId: UserId
  readonly inGameNick: string
  readonly platforms: readonly Platform[]
  readonly screenshot: Image
  readonly invitedUserId?: UserId
  readonly createdAt?: Date
}

@injectable()
export class RegisterRecruitmentUseCase implements UseCaseInterface<RegisterRecruitmentUseCaseInput, Promise<void>> {

  public constructor(
    @inject(APPLICATION_TOKENS.RecruitmentWriterInterface)
    private readonly recruitmentWriterProvider: RecruitmentWriterInterface
  ) { }

  public async execute({ guildId, ...input }: RegisterRecruitmentUseCaseInput): Promise<void> {
    const recruitmentRecord = RecruitmentRecord.create({
      recruiterId: input.recruiterId,
      inGameNick: input.inGameNick,
      platforms: input.platforms,
      screenshot: input.screenshot,
      invitedUserId: input.invitedUserId,
      createdAt: input.createdAt
    })

    await this.recruitmentWriterProvider.write(guildId, recruitmentRecord)
  }

}
