import { describe, it, expect, beforeEach } from "vitest";
import { RecruiterRankingEntry } from "./RecruiterRankingEntry";
import { UserId } from "@/domain/value-objects";
import { InvalidArgumentException, RangeException } from "@/domain/errors";

describe("RecruiterRankingEntry", () => {
  let userId: UserId;

  beforeEach(() => {
    userId = UserId.create("123");
  });

  it("deve incrementar o total de recrutamentos", () => {
    const entry = new RecruiterRankingEntry(userId);

    expect(entry.totalRecruits).toBe(0);

    entry.incrementRecruits();
    expect(entry.totalRecruits).toBe(1);
  });

  it("deve inicializar com total de recrutamentos igual a zero", () => {
    const entry = new RecruiterRankingEntry(userId);
    expect(entry.totalRecruits).toBe(0);
  });

  it("deve permitir múltiplos incrementos de recrutamentos", () => {
    const entry = new RecruiterRankingEntry(userId);

    expect(entry.totalRecruits).toBe(0);

    entry.incrementRecruits().incrementRecruits();

    expect(entry.totalRecruits).toBe(2);
  });

  it("não deve permitir que o total de recrutamentos seja negativo", () => {
    expect(() => new RecruiterRankingEntry(userId, -10)).toThrow(RangeException);
  });

  it("não deve permitir que o total de recrutamentos seja não inteiro", () => {
    expect(() => new RecruiterRankingEntry(userId, 1.5)).toThrow(InvalidArgumentException);
  });

  it("deve inicializar com total de recrutamentos fornecido", () => {
    const entry = new RecruiterRankingEntry(userId, 5);
    expect(entry.totalRecruits).toBe(5);
  });

});