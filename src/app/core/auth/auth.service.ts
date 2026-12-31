import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  AlterarLoginRequest, AlterarSenhaRequest, CodigoTela, ContextoResponse, Empresa, LoginRequest, LoginResponse,
  MeResponse, NovaEmpresaRequest,
} from '../models/api.models';

const CHAVE_TOKEN = 'barbearia.token';

/**
 * Sessao do usuario: token, quem esta logado e o que ele pode ver.
 *
 * O "perfil" vem do /me, que ja devolve as telas liberadas com podeVisualizar e
 * podeEditar - e dele que o menu e os botoes sao montados, sem chamada extra.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {

  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly _token = signal<string | null>(localStorage.getItem(CHAVE_TOKEN));
  private readonly _perfil = signal<MeResponse | null>(null);

  readonly perfil = this._perfil.asReadonly();
  readonly autenticado = computed(() => this._token() !== null);

  /** MASTER que ainda nao escolheu empresa: precisa entrar num contexto antes de operar. */
  readonly precisaEscolherEmpresa = computed(() => {
    const perfil = this._perfil();
    return perfil !== null && perfil.role === 'MASTER' && perfil.empresaAtual === null;
  });

  /**
   * O profissional que o usuario logado e, quando ha vinculo - nulo para quem so
   * administra. A agenda usa isso para ja abrir no dono do horario em vez de
   * despejar a barbearia inteira em cima de quem so quer ver os proprios cortes.
   */
  readonly profissionalId = computed(() => this._perfil()?.profissionalId ?? null);
  readonly profissionalNome = computed(() => this._perfil()?.profissionalNome ?? null);

  /**
   * Funcionario COMUM amarrado a um profissional: a tela nem oferece o filtro dos
   * colegas. Quem garante isso e o backend - aqui e so para nao mostrar um seletor
   * que nao mudaria nada.
   */
  readonly presoNaPropriaAgenda = computed(() => {
    const perfil = this._perfil();
    return perfil?.role === 'COMUM' && perfil.profissionalId !== null;
  });

  get token(): string | null {
    return this._token();
  }

  entrar(credenciais: LoginRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${environment.apiUrl}/auth/login`, credenciais)
      .pipe(tap((resposta) => this.guardarToken(resposta.token)));
  }

  /** Carrega o perfil e as telas liberadas. Chamado depois do login e ao abrir o app. */
  carregarPerfil(): Observable<MeResponse> {
    return this.http.get<MeResponse>(`${environment.apiUrl}/me`)
      .pipe(tap((perfil) => this._perfil.set(perfil)));
  }

  /** Troca o proprio login. O token nao muda: ele guarda o id do usuario, nao o login. */
  alterarLogin(dados: AlterarLoginRequest): Observable<MeResponse> {
    return this.http.patch<MeResponse>(`${environment.apiUrl}/me/login`, dados)
      .pipe(tap((perfil) => this._perfil.set(perfil)));
  }

  /** Troca a propria senha. O token antigo morre junto, entao guarda o que volta. */
  alterarSenha(dados: AlterarSenhaRequest): Observable<{ token: string }> {
    return this.http.patch<{ token: string }>(`${environment.apiUrl}/me/senha`, dados)
      .pipe(tap((resposta) => this.guardarToken(resposta.token)));
  }

  /** Somente MASTER: cadastra uma barbearia com o primeiro ADMIN dela. */
  cadastrarEmpresa(dados: NovaEmpresaRequest): Observable<Empresa> {
    return this.http.post<Empresa>(`${environment.apiUrl}/empresas`, dados);
  }

  /** Somente MASTER: lista as empresas para escolher em qual entrar. */
  listarEmpresas(): Observable<Empresa[]> {
    return this.http.get<Empresa[]>(`${environment.apiUrl}/empresas`);
  }

  /** Somente MASTER: reemite o token ja no contexto da empresa escolhida. */
  entrarNaEmpresa(empresaId: number): Observable<ContextoResponse> {
    return this.http.post<ContextoResponse>(
      `${environment.apiUrl}/master/empresas/${empresaId}/contexto`, {},
    ).pipe(tap((resposta) => this.guardarToken(resposta.token)));
  }

  sair(): void {
    localStorage.removeItem(CHAVE_TOKEN);
    this._token.set(null);
    this._perfil.set(null);
    this.router.navigate(['/login']);
  }

  /** MASTER enxerga tudo; os demais dependem do que foi atribuido em usuario_tela. */
  podeVisualizar(codigo: CodigoTela): boolean {
    const perfil = this._perfil();
    if (!perfil) {
      return false;
    }
    if (perfil.acessoTotal) {
      return true;
    }
    return perfil.telas.some((tela) => tela.codigo === codigo && tela.podeVisualizar);
  }

  podeEditar(codigo: CodigoTela): boolean {
    const perfil = this._perfil();
    if (!perfil) {
      return false;
    }
    if (perfil.acessoTotal) {
      return true;
    }
    return perfil.telas.some((tela) => tela.codigo === codigo && tela.podeEditar);
  }

  private guardarToken(token: string): void {
    localStorage.setItem(CHAVE_TOKEN, token);
    this._token.set(token);
  }
}
