import type { GuildId } from '@/domain/types'

import { UserId } from '@/domain/value-objects/UserId'

export class Member {
  private readonly _id: UserId
  private readonly _guildId: GuildId

  public constructor(id: string, guildId: GuildId) {
    this._id = new UserId(id)
    this._guildId = guildId
  }

  public static create(id: string, guildId: GuildId): Member {
    return new Member(id, guildId)
  }

  public get id(): string {
    return this._id.getValue()
  }

  public get guildId(): GuildId {
    return this._guildId
  }
}
