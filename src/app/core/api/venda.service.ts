import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { FormaPagamento, StatusVenda, Venda } from '../models/api.models';

/** Cada item e um servico OU um produto - nunca os dois. */
export interface ItemDeVendaRequest {
  servicoId?: number;
  produtoId?: number;
  quantidade: number;
  /** Em branco, o backend usa o preco atual do cadastro. */
  precoUnitario?: number;
  /** Desconta do pacote mensal do cliente: o servico sai por zero. */
  assinaturaId?: number | null;
}

export interface VendaRequest {
  clienteId?: number | null;
  profissionalId?: number | null;
  /** Quando informado, puxa cliente/profissional/servico do horario e o conclui. */
  agendamentoId?: number | null;
  dataHora?: string | null;
  /** A soma tem que dar o total. Vazio quando nao ha o que pagar. */
  pagamentos: { formaPagamento: FormaPagamento; valor: number }[];
  desconto?: number;
  observacoes?: string | null;
  /** Deixa vender produto sem saldo, deixando o estoque negativo. */
  permitirEstoqueNegativo?: boolean;
  itens: ItemDeVendaRequest[];
}

export interface FiltroDeVendas {
  de?: string;
  ate?: string;
  clienteId?: number;
  profissionalId?: number;
  status?: StatusVenda;
  formaPagamento?: FormaPagamento;
}

@Injectable({ providedIn: 'root' })
export class VendaService {

  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/vendas`;

  /** Sem parametro de data, o backend devolve as vendas de hoje. */
  listar(filtro: FiltroDeVendas = {}): Observable<Venda[]> {
    let params = new HttpParams();
    for (const [chave, valor] of Object.entries(filtro)) {
      if (valor !== undefined && valor !== null) {
        params = params.set(chave, String(valor));
      }
    }
    return this.http.get<Venda[]>(this.url, { params });
  }

  criar(venda: VendaRequest): Observable<Venda> {
    return this.http.post<Venda>(this.url, venda);
  }

  /** DELETE cancela (estorna): sai dos totais e devolve produto ao estoque. */
  cancelar(id: number): Observable<Venda> {
    return this.http.delete<Venda>(`${this.url}/${id}`);
  }
}
