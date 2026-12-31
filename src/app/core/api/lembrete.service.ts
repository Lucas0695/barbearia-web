import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

export type StatusLembrete = 'ENVIADO' | 'FALHOU' | 'SIMULADO';

export interface ConfiguracaoLembrete {
  id: number;
  ativo: boolean;
  diasSemVisita: number;
  intervaloMinimoDias: number;
  mensagem: string;
  horaEnvio: string;
  urlApi: string | null;
  numeroRemetente: string | null;
  /** O token nunca volta na resposta - so a informacao de que existe um salvo. */
  tokenConfigurado: boolean;
  modoSimulacao: boolean;
}

export interface ConfiguracaoLembreteRequest {
  ativo: boolean;
  diasSemVisita: number;
  intervaloMinimoDias: number;
  mensagem: string;
  horaEnvio: string;
  urlApi?: string | null;
  /** Em branco, mantem o token que ja estava salvo. */
  tokenApi?: string | null;
  numeroRemetente?: string | null;
  modoSimulacao: boolean;
}

export interface LembretePendente {
  clienteId: number;
  nome: string;
  telefone: string;
  ultimaVisita: string;
  diasSemVisita: number;
  ultimoLembrete: string | null;
  /** O texto exato que seria enviado, com os placeholders ja trocados. */
  mensagem: string;
}

export interface LembreteEnviado {
  id: number;
  clienteId: number;
  clienteNome: string;
  telefone: string;
  mensagem: string;
  status: StatusLembrete;
  erro: string | null;
  diasSemVisita: number;
  usuarioId: number | null;
  usuarioNome: string | null;
  dataHora: string;
}

export interface ResultadoDoDisparo {
  total: number;
  enviados: number;
  simulados: number;
  falhas: number;
  lembretes: LembreteEnviado[];
}

@Injectable({ providedIn: 'root' })
export class LembreteService {

  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/lembretes`;

  /** Na primeira chamada o backend cria uma configuracao desligada, com os padroes. */
  obterConfiguracao(): Observable<ConfiguracaoLembrete> {
    return this.http.get<ConfiguracaoLembrete>(`${this.url}/configuracao`);
  }

  salvarConfiguracao(config: ConfiguracaoLembreteRequest): Observable<ConfiguracaoLembrete> {
    return this.http.put<ConfiguracaoLembrete>(`${this.url}/configuracao`, config);
  }

  /** Previa: quem receberia se o disparo rodasse agora. */
  pendentes(): Observable<LembretePendente[]> {
    return this.http.get<LembretePendente[]>(`${this.url}/pendentes`);
  }

  /** Empurrao manual do lote - o disparo de todo dia e do cron do Supabase. */
  disparar(): Observable<ResultadoDoDisparo> {
    return this.http.post<ResultadoDoDisparo>(`${this.url}/disparar`, {});
  }

  /** Envio avulso, ignorando a regua de dias. */
  enviarPara(clienteId: number): Observable<LembreteEnviado> {
    return this.http.post<LembreteEnviado>(`${this.url}/enviar/${clienteId}`, {});
  }

  enviados(de?: string, ate?: string): Observable<LembreteEnviado[]> {
    let params = new HttpParams();
    if (de) {
      params = params.set('de', de);
    }
    if (ate) {
      params = params.set('ate', ate);
    }
    return this.http.get<LembreteEnviado[]>(`${this.url}/enviados`, { params });
  }
}
