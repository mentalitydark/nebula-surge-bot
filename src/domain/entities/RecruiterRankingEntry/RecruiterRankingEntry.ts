import type { UserId } from '@/domain/value-objects'

import { InvalidArgumentException, RangeException } from '@/domain/errors'

export class RecruiterRankingEntry {
  public readonly recruiterId: UserId
  private _totalRecruits: number

  public constructor(recruiterId: UserId, totalRecruits?: number) {
    this.recruiterId = recruiterId
    this._totalRecruits = totalRecruits ?? 0

    this.validateTotalRecruits()
  }

  public static create(recruiterId: UserId, totalRecruits?: number) {
    return new RecruiterRankingEntry(recruiterId, totalRecruits)
  }

  public get totalRecruits(): number {
    return this._totalRecruits
  }

  public incrementRecruits(): this {
    this._totalRecruits += 1

    return this
  }

  private validateTotalRecruits(): void {
    if (this._totalRecruits < 0) {
      throw new RangeException('Total de recrutamentos não pode ser negativo')
    }

    if (!Number.isInteger(this._totalRecruits)) {
      throw new InvalidArgumentException('Total de recrutamentos deve ser um número inteiro')
    }
  }

}
