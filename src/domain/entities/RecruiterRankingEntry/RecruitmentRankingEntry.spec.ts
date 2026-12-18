import { describe, it, expect, beforeEach } from "vitest";
import { RecruiterRankingEntry } from "./RecruiterRankingEntry";
import { UserId } from "@/domain/value-objects";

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

  it("deve permitir decrementos de recrutamentos", () => {
    const entry = new RecruiterRankingEntry(userId, 2);

    expect(entry.totalRecruits).toBe(2);

    entry.decrementRecruits();
    expect(entry.totalRecruits).toBe(1);

    entry.decrementRecruits().decrementRecruits();
    expect(entry.totalRecruits).toBe(0);
  });

  it("não deve permitir que o total de recrutamentos seja negativo", () => {
    const entry = new RecruiterRankingEntry(userId, 0);

    expect(entry.totalRecruits).toBe(0);

    entry.decrementRecruits();
    expect(entry.totalRecruits).toBe(0);
  });

  it("deve inicializar com total de recrutamentos fornecido", () => {
    const entry = new RecruiterRankingEntry(userId, 5);
    expect(entry.totalRecruits).toBe(5);
  });

});