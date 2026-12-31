import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Compra, FormaPagamento, StatusCompra } from '../models/api.models';

export interface ItemDaCompraRequest {
  produtoId: number;
  quantidade: number;
  /** O que o fornecedor cobrou pela unidade, sem frete nem desconto. */
  custoUnitario: number;
}

export interface CompraRequest {
  fornecedorId: number;
  numeroDocumento?: string | null;
  dataCompra?: string | null;
  frete?: number;
  desconto?: number;
  formaPagamento: FormaPagamento;
  parcelas?: number;
  /** Informar o vencimento e o que torna a compra a prazo. */
  primeiroVencimento?: string | null;
  observacoes?: string | null;
  itens: ItemDaCompraRequest[];
}

export interface FiltroDeCompras {
  de?: string;
  ate?: string;
  fornecedorId?: number;
  status?: StatusCompra;
}

@Injectable({ providedIn: 'root' })
export class CompraService {

  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/compras`;

  /** Sem datas, o backend devolve o mes corrente. */
  listar(filtro: FiltroDeCompras = {}): Observable<Compra[]> {
    let params = new HttpParams();
    for (const [chave, valor] of Object.entries(filtro)) {
      if (valor !== undefined && valor !== null) {
        params = params.set(chave, String(valor));
      }
    }
    return this.http.get<Compra[]>(this.url, { params });
  }

  total(de?: string, ate?: string): Observable<{ total: number }> {
    let params = new HttpParams();
    if (de) {
      params = params.set('de', de);
    }
    if (ate) {
      params = params.set('ate', ate);
    }
    return this.http.get<{ total: number }>(`${this.url}/total`, { params });
  }

  /** Entra no estoque, recalcula o custo medio e lanca a conta a pagar - tudo de uma vez. */
  criar(compra: CompraRequest): Observable<Compra> {
    return this.http.post<Compra>(this.url, compra);
  }

  /** DELETE cancela (estorna): sai do estoque e cancela a conta a pagar. */
  cancelar(id: number): Observable<Compra> {
    return this.http.delete<Compra>(`${this.url}/${id}`);
  }
}
