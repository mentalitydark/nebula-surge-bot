import { InvalidArgumentException, RangeException } from '@/domain/errors'

export class RecruitmentPeriod {

  public constructor(
    public readonly month: number,
    public readonly year: number
  ) {
    this.validate()
  }

  public static current(referenceDate?: Date): RecruitmentPeriod {
    const dateUTC = referenceDate ?? new Date()
    return new RecruitmentPeriod(dateUTC.getUTCMonth() + 1, dateUTC.getUTCFullYear())
  }

  public static from(month: number, year: number): RecruitmentPeriod {
    return new RecruitmentPeriod(month, year)
  }

  public getPeriod(): { start: Date, end: Date } {
    const start = new Date(Date.UTC(this.year, this.month - 1, 1, 0, 0, 0, 0))
    const end = new Date(Date.UTC(this.year, this.month, 0, 23, 59, 59, 999))

    return { start, end }
  }

  public contains(date: Date): boolean {
    const { start, end } = this.getPeriod()
    return date >= start && date <= end
  }

  private validate(): void {
    if (!Number.isInteger(this.month)) {
      throw new InvalidArgumentException(`Mês inválido: ${this.month}`)
    }

    if (!Number.isInteger(this.year)) {
      throw new InvalidArgumentException(`Ano inválido: ${this.year}`)
    }

    if (this.month < 1 || this.month > 12) {
      throw new RangeException(`Fora do intervalo de mês permitido de 1 até 12. Informado: ${this.month}`)
    }

    const currentYear = new Date().getUTCFullYear()

    if (this.year < 2024 || this.year > currentYear) {
      throw new RangeException(`Fora do intervalo de ano permitido de 2024 até ${currentYear}. Informado: ${this.year}`)
    }
  }

}
