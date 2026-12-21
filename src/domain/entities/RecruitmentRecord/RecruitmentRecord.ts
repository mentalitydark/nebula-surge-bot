import type { Image, Platform, UserId } from '@/domain/value-objects'

import { InvalidArgumentException, InvalidDateException } from '@/domain/errors'

export interface RecruitmentRecordProps {
  recruiterId: UserId;
  invitedUserId?: UserId;
  inGameNick: string;
  platforms: readonly Platform[];
  screenshot: Image;
  createdAt?: Date;
}

export class RecruitmentRecord {
  public readonly recruiterId: UserId
  public readonly invitedUserId?: UserId
  public readonly inGameNick: string
  public readonly platforms: readonly Platform[]
  public readonly screenshot: Image
  public readonly createdAt: Date

  public constructor(dto: RecruitmentRecordProps) {
    this.recruiterId = dto.recruiterId
    this.invitedUserId = dto.invitedUserId
    this.inGameNick = dto.inGameNick?.trim() ?? ''
    this.platforms = Array.from(new Set(dto.platforms))
    this.screenshot = dto.screenshot
    this.createdAt = dto.createdAt ?? new Date()

    this.validateGameNick()
    this.validatePlatforms()
    this.validateCreatedAt()
    this.validateRecruiterId()
    this.validateInvitedUserId()
    this.validateScreenshot()
  }

  public static create(dto: RecruitmentRecordProps): RecruitmentRecord {
    return new RecruitmentRecord(dto)
  }

  private validateRecruiterId(): void {
    if (!this.recruiterId) {
      throw new InvalidArgumentException('Recrutador não pode estar vazio')
    }
  }

  private validateInvitedUserId(): void {
    if (this.invitedUserId && this.recruiterId.getValue() === this.invitedUserId.getValue()) {
      throw new InvalidArgumentException('Não é possível registrar a si mesmo como convidado')
    }
  }

  private validateGameNick(): void {
    if (!this.inGameNick || this.inGameNick.trim().length === 0) {
      throw new InvalidArgumentException('Nickname do jogo não pode estar vazio')
    }
  }

  private validatePlatforms(): void {
    if (!this.platforms || this.platforms.length === 0) {
      throw new InvalidArgumentException('Plataformas não podem estar vazias')
    }
  }

  private validateScreenshot(): void {
    if (!this.screenshot) {
      throw new InvalidArgumentException('Screenshot não pode estar vazio')
    }
  }

  private validateCreatedAt(): void {
    if (!this.createdAt || !(this.createdAt instanceof Date) || Number.isNaN(this.createdAt.getTime())) {
      throw new InvalidDateException()
    }

    if (this.createdAt.getTime() > new Date().getTime()) {
      throw new InvalidDateException('Data de criação não pode ser no futuro')
    }

    if (this.createdAt.getTime() <= new Date(0).getTime()) {
      throw new InvalidDateException('Data de criação não pode ser anterior a 1970')
    }
  }

}
