import { HttpErrorResponse } from '@angular/common/http';

import { ErroApi } from '../models/api.models';

/** A mensagem que o backend mandou (400, 409, 429), ou a reserva quando nao veio nenhuma. */
export function mensagemDeErro(falha: HttpErrorResponse, reserva: string): string {
  return (falha.error as ErroApi | null)?.mensagem ?? reserva;
}
