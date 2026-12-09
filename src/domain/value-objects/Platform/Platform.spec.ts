import { describe, it, expect } from "vitest";
import { Platform } from "./Platform";
import { InvalidArgumentException } from "@/domain/errors";

describe('Platform', () => {
  it('deve retornar todas as plataformas e somente elas', () => {
    const platforms = Platform.all();
    expect(platforms).toContain(Platform.PC);
    expect(platforms).toContain(Platform.PLAY_STATION);
    expect(platforms).toContain(Platform.XBOX);
    expect(platforms).toContain(Platform.SWITCH);
    expect(platforms).toContain(Platform.MOBILE);
    expect(platforms).toHaveLength(5);
  });

  it('deve retornar a plataforma correta a partir do valor', () => {
    expect(Platform.fromValue('pc')).toBe(Platform.PC);
    expect(Platform.fromValue('ps')).toBe(Platform.PLAY_STATION);
    expect(Platform.fromValue('xbox')).toBe(Platform.XBOX);
    expect(Platform.fromValue('switch')).toBe(Platform.SWITCH);
    expect(Platform.fromValue('mobile')).toBe(Platform.MOBILE);
  });

  it('deve lançar uma exceção para um valor inválido', () => {
    expect(() => Platform.fromValue('invalid')).toThrow(InvalidArgumentException);
    expect(() => Platform.fromValue('invalid')).toThrow(new InvalidArgumentException('Plataforma não encontrada para o código: invalid'));
    expect(() => Platform.fromValue('PC')).toThrow(new InvalidArgumentException('Plataforma não encontrada para o código: PC'));
  });

  it('deve lançar uma exceção para valor nulo ou indefinido', () => {
    expect(() => Platform.fromValue(null as unknown as string)).toThrow(InvalidArgumentException);
    expect(() => Platform.fromValue(undefined as unknown as string)).toThrow(InvalidArgumentException);
  });

  it('deve lançar uma exceção para um array com valores inválidos', () => {
    expect(() => Platform.fromValues([null as unknown as string])).toThrow(InvalidArgumentException);
    expect(() => Platform.fromValues([undefined as unknown as string])).toThrow(InvalidArgumentException);
  });

  it('deve lançar uma exceção para um array vazio', () => {
    expect(() => Platform.fromValues([])).toThrow(InvalidArgumentException);
  });

  it('deve retornar plataformas a partir de um array de valores', () => {
    const values = ['pc', 'ps', 'xbox'];
    const platforms = Platform.fromValues(values);
    expect(platforms).toContain(Platform.PC);
    expect(platforms).toContain(Platform.PLAY_STATION);
    expect(platforms).toContain(Platform.XBOX);
    expect(platforms).toHaveLength(3);
  });

  it('deve retornar plataformas sem duplicatas', () => {
    const values = ['pc', 'ps', 'pc', 'xbox'];
    const platforms = Platform.fromValues(values);
    expect(platforms).toContain(Platform.PC);
    expect(platforms).toContain(Platform.PLAY_STATION);
    expect(platforms).toContain(Platform.XBOX);
    expect(platforms).toHaveLength(3);
  });

});