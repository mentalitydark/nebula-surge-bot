import { describe, expect, it } from "vitest";
import { Member } from "./Member";

describe('Member', () => {

  it('Deve criar um Member corretamente', () => {
    expect(new Member('123', 'guild-1')).toBeInstanceOf(Member)
  })

  it('Deve lançar um erro para um Member inválido', () => {
    expect(() => new Member('', 'guild-1')).toThrow()
    expect(() => new Member('fg', 'guild-1')).toThrow()
    expect(() => new Member(null as unknown as string, 'guild-1')).toThrow()
    expect(() => new Member(undefined as unknown as string, 'guild-1')).toThrow()
    expect(() => new Member(' ', 'guild-1')).toThrow()
    expect(() => new Member('<#1234>', 'guild-1')).toThrow()
    expect(() => new Member('<#123f>', 'guild-1')).toThrow()
  })

  it('Deve retornar o id e guildId corretos', () => {
    const member = new Member('123', 'guild-1')
    expect(member.id).toBe('123')
    expect(member.guildId).toBe('guild-1')
  })

  it('Deve criar um Member usando o método estático create', () => {
    const member = Member.create('123', 'guild-1')
    expect(member).toBeInstanceOf(Member)
    expect(member.id).toBe('123')
    expect(member.guildId).toBe('guild-1')
  })

})