import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Servico } from '../models/api.models';

export interface ServicoRequest {
  nome: string;
  descricao: string | null;
  preco: number;
  duracaoMinutos: number;
}

@Injectable({ providedIn: 'root' })
export class ServicoService {

  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/servicos`;

  /** Sem paginacao: a tabela de precos de uma barbearia e pequena. */
  listar(incluirInativos = false): Observable<Servico[]> {
    const params = new HttpParams().set('incluirInativos', incluirInativos);
    return this.http.get<Servico[]>(this.url, { params });
  }

  criar(servico: ServicoRequest): Observable<Servico> {
    return this.http.post<Servico>(this.url, servico);
  }

  atualizar(id: number, servico: ServicoRequest): Observable<Servico> {
    return this.http.put<Servico>(`${this.url}/${id}`, servico);
  }

  inativar(id: number): Observable<Servico> {
    return this.http.delete<Servico>(`${this.url}/${id}`);
  }

  reativar(id: number): Observable<Servico> {
    return this.http.patch<Servico>(`${this.url}/${id}/reativar`, {});
  }
}
