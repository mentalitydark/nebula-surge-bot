import { describe, expect, it } from "vitest";
import { RecruitmentPeriod } from "./RecruitmentPeriod";
import { InvalidArgumentException, RangeException } from "@/domain/errors";

describe("RecruitmentPeriod", () => {

  it('deve criar um período de recrutamento válido', () => {
    const period = new RecruitmentPeriod(5, 2024)

    const { start, end } = period.getPeriod()

    expect(start).toBeInstanceOf(Date)
    expect(end).toBeInstanceOf(Date)
    expect(start.getUTCFullYear()).toBe(2024)
    expect(start.getUTCMonth()).toBe(4)
    expect(start.getUTCDate()).toBe(1)

    expect(end.getUTCFullYear()).toBe(2024)
    expect(end.getUTCMonth()).toBe(4)
    expect(end.getUTCDate()).toBe(31)
  })

  it('deve lançar um erro para mês inválido', () => {
    expect(() => new RecruitmentPeriod(13, 2024)).toThrow(RangeException)
    expect(() => new RecruitmentPeriod(0, 2024)).toThrow(RangeException)
  })

  it('deve lançar um erro para ano inválido', () => {
    expect(() => new RecruitmentPeriod(5, 2023)).toThrow(RangeException)
    expect(() => new RecruitmentPeriod(5, new Date().getUTCFullYear() + 1)).toThrow(RangeException)
  })

  it('deve criar o período de recrutamento atual', () => {
    const period = RecruitmentPeriod.current()

    const { start, end } = period.getPeriod()

    const now = new Date()
    expect(start.getUTCFullYear()).toBe(now.getUTCFullYear())
    expect(start.getUTCMonth()).toBe(now.getUTCMonth())
    expect(start.getUTCDate()).toBe(1)

    const lastDayOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate()
    expect(end.getUTCFullYear()).toBe(now.getUTCFullYear())
    expect(end.getUTCMonth()).toBe(now.getUTCMonth())
    expect(end.getUTCDate()).toBe(lastDayOfMonth)
  })

  it('deve lançar um erro para mês não inteiro', () => {
    expect(() => new RecruitmentPeriod(5.5, 2024)).toThrow(InvalidArgumentException)
  })

  it('deve lançar um erro para ano não inteiro', () => {
    expect(() => new RecruitmentPeriod(5, 2024.5)).toThrow(InvalidArgumentException)
  })

  it('deve criar um período de recrutamento a partir de uma data de referência', () => {
    const referenceDate = new Date(Date.UTC(2024, 6, 15))
    const period = RecruitmentPeriod.current(referenceDate)

    const { start, end } = period.getPeriod()

    expect(start.getUTCFullYear()).toBe(2024)
    expect(start.getUTCMonth()).toBe(6)
    expect(start.getUTCDate()).toBe(1)

    const lastDayOfMonth = new Date(Date.UTC(2024, 7, 0)).getUTCDate()
    expect(end.getUTCFullYear()).toBe(2024)
    expect(end.getUTCMonth()).toBe(6)
    expect(end.getUTCDate()).toBe(lastDayOfMonth)
  })

  it('deve criar um período de recrutamento a partir de mês e ano específicos', () => {
    const period = RecruitmentPeriod.from(7, 2024)

    const { start, end } = period.getPeriod()

    expect(start.getUTCFullYear()).toBe(2024)
    expect(start.getUTCMonth()).toBe(6)
    expect(start.getUTCDate()).toBe(1)

    expect(end.getUTCFullYear()).toBe(2024)
    expect(end.getUTCMonth()).toBe(6)
    expect(end.getUTCDate()).toBe(31)
  })

  it('deve verificar se uma data está contida no período de recrutamento', () => {
    const period = RecruitmentPeriod.from(7, 2024)

    const dateWithinPeriod = new Date(Date.UTC(2024, 6, 15))
    const dateOutsidePeriod = new Date(Date.UTC(2024, 7, 1))

    expect(period.contains(dateWithinPeriod)).toBe(true)
    expect(period.contains(dateOutsidePeriod)).toBe(false)
  })

  it('deve verificar os horários de início e fim do período de recrutamento', () => {
    const period = RecruitmentPeriod.from(7, 2024)
    const { start, end } = period.getPeriod()

    expect(start.getUTCHours()).toBe(0)
    expect(start.getUTCMinutes()).toBe(0)
    expect(start.getUTCSeconds()).toBe(0)
    expect(start.getUTCMilliseconds()).toBe(0)

    expect(end.getUTCHours()).toBe(23)
    expect(end.getUTCMinutes()).toBe(59)
    expect(end.getUTCSeconds()).toBe(59)
    expect(end.getUTCMilliseconds()).toBe(999)
  })

  it('deve verificar anos bissextos', () => {
    const period = RecruitmentPeriod.from(2, 2024)
    const { start, end } = period.getPeriod()

    expect(start.getUTCFullYear()).toBe(2024)
    expect(start.getUTCMonth()).toBe(1)
    expect(start.getUTCDate()).toBe(1)

    expect(end.getUTCFullYear()).toBe(2024)
    expect(end.getUTCMonth()).toBe(1)
    expect(end.getUTCDate()).toBe(29)

    const periodB = RecruitmentPeriod.from(2, 2025)
    const { start: startB, end: endB } = periodB.getPeriod()

    expect(startB.getUTCFullYear()).toBe(2025)
    expect(startB.getUTCMonth()).toBe(1)
    expect(startB.getUTCDate()).toBe(1)

    expect(endB.getUTCFullYear()).toBe(2025)
    expect(endB.getUTCMonth()).toBe(1)
    expect(endB.getUTCDate()).toBe(28)
  })

})