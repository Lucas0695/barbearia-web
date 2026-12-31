import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { FormaPagamento } from '../models/api.models';

export type TipoConta = 'PAGAR' | 'RECEBER';
export type StatusConta = 'PENDENTE' | 'QUITADA' | 'CANCELADA';

export interface Conta {
  id: number;
  tipo: TipoConta;
  descricao: string;
  categoria: string | null;
  valor: number;
  dataVencimento: string;
  status: StatusConta;
  /** Calculado pelo backend na hora: pendente e com vencimento passado. */
  vencida: boolean;
  /** Positivo = dias de atraso; negativo = ainda vai vencer. Nulo se nao pendente. */
  diasEmAtraso: number | null;
  dataPagamento: string | null;
  valorPago: number | null;
  formaPagamento: FormaPagamento | null;
  /** Cliente, se a receber; fornecedor, se a pagar. */
  pessoaId: number | null;
  pessoaNome: string | null;
  vendaId: number | null;
  parcela: number | null;
  totalParcelas: number | null;
  observacoes: string | null;
}

export interface ContaRequest {
  tipo: TipoConta;
  descricao: string;
  categoria: string | null;
  valor: number;
  dataVencimento: string;
  pessoaId?: number | null;
  vendaId?: number | null;
  observacoes?: string | null;
  /** Maior que 1 gera uma conta por mes a partir do vencimento. */
  parcelas?: number;
}

export interface QuitarContaRequest {
  dataPagamento?: string | null;
  /** Em branco, usa o valor da conta. Informar registra juros, multa ou desconto. */
  valorPago?: number | null;
  formaPagamento: FormaPagamento;
  /** So em DINHEIRO: entra ou sai da gaveta do caixa aberto. Em branco = sim. */
  usarCaixa?: boolean;
}

export interface ResumoFinanceiro {
  de: string;
  ate: string;
  aPagar: number;
  aReceber: number;
  pago: number;
  recebido: number;
  vencidoAPagar: number;
  vencidoAReceber: number;
  faturamentoDeVendas: number;
  /** Descontos da maquininha. */
  taxas: number;
  saldoPrevisto: number;
  saldoRealizado: number;
}

export interface FiltroDeContas {
  de?: string;
  ate?: string;
  tipo?: TipoConta;
  status?: StatusConta;
  pessoaId?: number;
  categoria?: string;
}

@Injectable({ providedIn: 'root' })
export class ContaService {

  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/contas`;

  /** Sem parametro de data, o backend devolve o mes corrente. */
  listar(filtro: FiltroDeContas = {}): Observable<Conta[]> {
    let params = new HttpParams();
    for (const [chave, valor] of Object.entries(filtro)) {
      if (valor !== undefined && valor !== null && valor !== '') {
        params = params.set(chave, String(valor));
      }
    }
    return this.http.get<Conta[]>(this.url, { params });
  }

  resumo(de?: string, ate?: string): Observable<ResumoFinanceiro> {
    let params = new HttpParams();
    if (de) {
      params = params.set('de', de);
    }
    if (ate) {
      params = params.set('ate', ate);
    }
    return this.http.get<ResumoFinanceiro>(`${this.url}/resumo`, { params });
  }

  /** A resposta e sempre uma lista: com "parcelas", o backend cria varias de uma vez. */
  criar(conta: ContaRequest): Observable<Conta[]> {
    return this.http.post<Conta[]>(this.url, conta);
  }

  /** So conta em aberto pode ser editada; quitada precisa ser estornada antes. */
  atualizar(id: number, conta: ContaRequest): Observable<Conta> {
    return this.http.put<Conta>(`${this.url}/${id}`, conta);
  }

  quitar(id: number, baixa: QuitarContaRequest): Observable<Conta> {
    return this.http.post<Conta>(`${this.url}/${id}/quitar`, baixa);
  }

  estornar(id: number): Observable<Conta> {
    return this.http.post<Conta>(`${this.url}/${id}/estornar`, {});
  }

  /** DELETE cancela: sai dos totais, continua no historico. */
  cancelar(id: number): Observable<Conta> {
    return this.http.delete<Conta>(`${this.url}/${id}`);
  }
}
