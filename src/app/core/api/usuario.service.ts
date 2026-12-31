import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Papel, TelaPermissao, Usuario } from '../models/api.models';

export interface UsuarioRequest {
  nome: string;
  login: string;
  email: string | null;
  senha: string;
  role: Papel;
}

export interface ItemDePermissao {
  telaId: number;
  podeVisualizar: boolean;
  podeEditar: boolean;
}

@Injectable({ providedIn: 'root' })
export class UsuarioService {

  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/usuarios`;

  listar(): Observable<Usuario[]> {
    return this.http.get<Usuario[]>(this.url);
  }

  criar(usuario: UsuarioRequest): Observable<Usuario> {
    return this.http.post<Usuario>(this.url, usuario);
  }

  inativar(id: number): Observable<Usuario> {
    return this.http.delete<Usuario>(`${this.url}/${id}`);
  }

  reativar(id: number): Observable<Usuario> {
    return this.http.patch<Usuario>(`${this.url}/${id}/reativar`, {});
  }

  /** Senha nova para quem esqueceu a dele. Derruba as sessoes abertas da pessoa. */
  redefinirSenha(id: number, novaSenha: string): Observable<Usuario> {
    return this.http.patch<Usuario>(`${this.url}/${id}/senha`, { novaSenha });
  }

  /** Todas as telas do sistema com o que esse usuario pode em cada uma. */
  listarPermissoes(usuarioId: number): Observable<TelaPermissao[]> {
    return this.http.get<TelaPermissao[]>(`${this.url}/${usuarioId}/permissoes`);
  }

  /** Substitui TODAS as permissoes do usuario pelas informadas. */
  definirPermissoes(usuarioId: number, telas: ItemDePermissao[]): Observable<void> {
    return this.http.put<void>(`${this.url}/${usuarioId}/permissoes`, { telas });
  }
}
