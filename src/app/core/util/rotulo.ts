import { Pipe, PipeTransform } from '@angular/core';

/** Codigos que o backend manda sem acento (sao valores gravados) e que aparecem na tela. */
const ROTULOS: Record<string, string> = {
  DEBITO: 'DÉBITO',
  CREDITO: 'CRÉDITO',
  COMISSAO: 'COMISSÃO',
  SERVICO: 'SERVIÇO',
  USUARIO: 'USUÁRIO',
  ACERTO_COMISSAO: 'ACERTO DE COMISSÃO',
  BLOQUEIO_AGENDA: 'BLOQUEIO DE AGENDA',
  CRIACAO: 'CRIAÇÃO',
  ALTERACAO: 'ALTERAÇÃO',
  EXCLUSAO: 'EXCLUSÃO',
};

/** O que nao esta na lista sai como veio: serve tambem para categoria digitada pela pessoa. */
export function rotulo(codigo: string | null | undefined): string {
  return codigo ? ROTULOS[codigo] ?? codigo : '';
}

@Pipe({ name: 'rotulo' })
export class RotuloPipe implements PipeTransform {
  transform(codigo: string | null | undefined): string {
    return rotulo(codigo);
  }
}
