import { UserId } from "@/domain/value-objects";

export class RecruiterRankingEntry {
  public readonly recruiterId: UserId
  public _totalRecruits: number

  public constructor(recruiterId: UserId, totalRecruits?: number) {
    this.recruiterId = recruiterId;
    this._totalRecruits = totalRecruits ?? 0;
  }

  public get totalRecruits(): number {
    return this._totalRecruits;
  }

  public incrementRecruits(): this {
    this._totalRecruits += 1;

    return this;
  }

  public decrementRecruits(): this {
    if (this._totalRecruits > 0) {
      this._totalRecruits -= 1;
    }

    return this;
  }

}