/** Error de negocio esperado. Se devuelve dentro de un `Result`, nunca se lanza. */
export interface DomainError<Code extends string = string> {
  readonly code: Code;
  readonly message: string;
}

export const domainError = <Code extends string>(
  code: Code,
  message: string,
): DomainError<Code> => ({
  code,
  message,
});
