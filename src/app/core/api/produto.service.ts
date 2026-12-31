import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Produto } from '../models/api.models';

export interface ProdutoRequest {
  nome: string;
  descricao: string | null;
  codigoBarras: string | null;
  precoVenda: number;
  estoqueMinimo: number;
  /** So no cadastro: ja lanca a primeira entrada de mercadoria. Ignorado no PUT. */
  estoqueInicial?: number;
  custoInicial?: number;
}

export type TipoMovimentacao = 'ENTRADA' | 'SAIDA_VENDA' | 'DEVOLUCAO_VENDA' | 'AJUSTE' | 'PERDA';

export interface MovimentacaoRequest {
  produtoId: number;
  /** Manualmente so entram ENTRADA, PERDA e AJUSTE - as de venda o sistema gera. */
  tipo: TipoMovimentacao;
  quantidade?: number;
  /** Obrigatorio no AJUSTE: o saldo contado na prateleira. */
  estoqueContado?: number;
  custoUnitario?: number;
  observacoes?: string;
}

export interface Movimentacao {
  id: number;
  produtoId: number;
  produtoNome: string;
  tipo: TipoMovimentacao;
  /** Com sinal: positivo entrou, negativo saiu. */
  quantidade: number;
  estoqueAnterior: number;
  estoquePosterior: number;
  custoUnitario: number | null;
  vendaId: number | null;
  usuarioId: number | null;
  usuarioNome: string | null;
  observacoes: string | null;
  dataHora: string;
}

export interface FiltroDeProdutos {
  busca?: string;
  incluirInativos?: boolean;
  estoqueBaixo?: boolean;
}

@Injectable({ providedIn: 'root' })
export class ProdutoService {

  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/produtos`;
  private readonly urlEstoque = `${environment.apiUrl}/estoque/movimentacoes`;

  listar(filtro: FiltroDeProdutos = {}): Observable<Produto[]> {
    let params = new HttpParams()
      .set('incluirInativos', filtro.incluirInativos ?? false)
      .set('estoqueBaixo', filtro.estoqueBaixo ?? false);

    if (filtro.busca) {
      params = params.set('busca', filtro.busca);
    }
    return this.http.get<Produto[]>(this.url, { params });
  }

  criar(produto: ProdutoRequest): Observable<Produto> {
    return this.http.post<Produto>(this.url, produto);
  }

  /** Nao mexe em estoque nem em custo: isso e sempre por movimentacao. */
  atualizar(id: number, produto: ProdutoRequest): Observable<Produto> {
    return this.http.put<Produto>(`${this.url}/${id}`, produto);
  }

  inativar(id: number): Observable<Produto> {
    return this.http.delete<Produto>(`${this.url}/${id}`);
  }

  reativar(id: number): Observable<Produto> {
    return this.http.patch<Produto>(`${this.url}/${id}/reativar`, {});
  }

  lancarMovimentacao(movimentacao: MovimentacaoRequest): Observable<Movimentacao> {
    return this.http.post<Movimentacao>(this.urlEstoque, movimentacao);
  }

  historico(produtoId: number, de?: string, ate?: string): Observable<Movimentacao[]> {
    let params = new HttpParams().set('produtoId', produtoId);
    if (de) {
      params = params.set('de', de);
    }
    if (ate) {
      params = params.set('ate', ate);
    }
    return this.http.get<Movimentacao[]>(this.urlEstoque, { params });
  }
}
