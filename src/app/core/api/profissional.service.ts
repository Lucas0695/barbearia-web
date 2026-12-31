import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Profissional } from '../models/api.models';

export interface ProfissionalRequest {
  nome: string;
  telefone: string | null;
  /** Nulo desvincula o login do profissional. */
  usuarioId: number | null;
  comissaoServico: number;
  comissaoProduto: number;
}

@Injectable({ providedIn: 'root' })
export class ProfissionalService {

  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/profissionais`;

  listar(incluirInativos = false): Observable<Profissional[]> {
    const params = new HttpParams().set('incluirInativos', incluirInativos);
    return this.http.get<Profissional[]>(this.url, { params });
  }

  criar(profissional: ProfissionalRequest): Observable<Profissional> {
    return this.http.post<Profissional>(this.url, profissional);
  }

  atualizar(id: number, profissional: ProfissionalRequest): Observable<Profissional> {
    return this.http.put<Profissional>(`${this.url}/${id}`, profissional);
  }

  inativar(id: number): Observable<Profissional> {
    return this.http.delete<Profissional>(`${this.url}/${id}`);
  }

  reativar(id: number): Observable<Profissional> {
    return this.http.patch<Profissional>(`${this.url}/${id}/reativar`, {});
  }
}
