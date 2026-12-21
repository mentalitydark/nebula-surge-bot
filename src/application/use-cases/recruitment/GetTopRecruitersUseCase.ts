import { inject, injectable } from 'tsyringe'

import type { RecruitmentReaderInterface, UseCaseInterface } from '@/application/contracts'
import type { GuildId } from '@/domain/types'
import type { RecruitmentPeriod } from '@/domain/value-objects'

import { APPLICATION_TOKENS } from '@/application/container/tokens'
import { RecruiterRankingEntry } from '@/domain/entities'

export interface GetTopRecruitersUseCaseInput {
  readonly guildId: GuildId
  readonly recruitmentPeriod: RecruitmentPeriod
}

@injectable()
export class GetTopRecruitersUseCase implements UseCaseInterface<GetTopRecruitersUseCaseInput, Promise<RecruiterRankingEntry[]>> {

  public constructor(
    @inject(APPLICATION_TOKENS.RecruitmentReaderInterface)
    private readonly recruitmentReaderProvider: RecruitmentReaderInterface
  ) { }

  public async execute({ guildId, recruitmentPeriod }: GetTopRecruitersUseCaseInput): Promise<RecruiterRankingEntry[]> {
    const records = await this.recruitmentReaderProvider.listByPeriod(guildId, recruitmentPeriod)

    const counter = new Map<string, RecruiterRankingEntry>()

    for (const record of records) {
      const recruiterIdValue = record.recruiterId.getValue()
      let entry = counter.get(recruiterIdValue)

      if (!entry) {
        entry = new RecruiterRankingEntry(record.recruiterId)
        counter.set(recruiterIdValue, entry)
      }

      entry.incrementRecruits()
    }

    return Array
      .from(counter.values())
      .sort((a, b) =>
        b.totalRecruits - a.totalRecruits ||
        a.recruiterId.getValue().localeCompare(b.recruiterId.getValue())
      )
  }

}
