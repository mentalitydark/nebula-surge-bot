import { Exception } from "./Exception";

export class InvalidDateException extends Exception {
  public constructor(message?: string) {
    super(message ?? "Data inválida");
  }
}