import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { PapelDePessoa, Pagina, Pessoa } from '../models/api.models';

export interface PessoaRequest {
  nome: string;
  ehCliente: boolean;
  ehFornecedor: boolean;
  documento: string | null;
  telefone: string | null;
  email: string | null;
  dataNascimento: string | null;
  observacoes: string | null;
}

export interface FiltroDePessoas {
  /** Sem tipo, o backend exige as telas de Clientes E de Fornecedores. */
  tipo?: PapelDePessoa;
  busca?: string;
  incluirInativos?: boolean;
  pagina?: number;
  tamanho?: number;
}

/**
 * Cadastro unico de pessoas. As telas de Clientes e de Fornecedores usam este mesmo
 * service, mudando so o "tipo" - no backend e uma tabela so, com dois papeis.
 */
@Injectable({ providedIn: 'root' })
export class PessoaService {

  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/pessoas`;

  listar(filtro: FiltroDePessoas): Observable<Pagina<Pessoa>> {
    let parametros = new HttpParams()
      .set('page', filtro.pagina ?? 0)
      .set('size', filtro.tamanho ?? 20);

    if (filtro.tipo) {
      parametros = parametros.set('tipo', filtro.tipo);
    }
    if (filtro.busca) {
      parametros = parametros.set('busca', filtro.busca);
    }
    if (filtro.incluirInativos) {
      parametros = parametros.set('incluirInativos', true);
    }

    return this.http.get<Pagina<Pessoa>>(this.url, { params: parametros });
  }

  /** Lista enxuta para o combo do formulario de compra. */
  fornecedoresAtivos(): Observable<Pessoa[]> {
    return this.http.get<Pessoa[]>(`${this.url}/fornecedores`);
  }

  criar(pessoa: PessoaRequest): Observable<Pessoa> {
    return this.http.post<Pessoa>(this.url, pessoa);
  }

  atualizar(id: number, pessoa: PessoaRequest): Observable<Pessoa> {
    return this.http.put<Pessoa>(`${this.url}/${id}`, pessoa);
  }

  /** DELETE no backend e exclusao logica: a pessoa fica inativa. */
  inativar(id: number): Observable<Pessoa> {
    return this.http.delete<Pessoa>(`${this.url}/${id}`);
  }

  reativar(id: number): Observable<Pessoa> {
    return this.http.patch<Pessoa>(`${this.url}/${id}/reativar`, {});
  }

  /** Usado pelo formulario para avisar sobre cadastro duplicado antes de salvar. */
  telefoneEmUso(telefone: string, ignorarId?: number): Observable<{ emUso: boolean }> {
    let parametros = new HttpParams().set('telefone', telefone);
    if (ignorarId) {
      parametros = parametros.set('ignorarId', ignorarId);
    }
    return this.http.get<{ emUso: boolean }>(`${this.url}/telefone-em-uso`, { params: parametros });
  }

  /**
   * Quem ja usa esse CPF/CNPJ. Devolve null (204 no backend) quando ninguem usa - e o
   * que deixa o formulario oferecer "essa pessoa ja e sua cliente, quer marcar tambem
   * como fornecedora?" em vez de deixar o POST estourar um 409 sem saida.
   */
  porDocumento(documento: string): Observable<Pessoa | null> {
    const parametros = new HttpParams().set('documento', documento);
    return this.http.get<Pessoa | null>(`${this.url}/por-documento`, { params: parametros });
  }
}
