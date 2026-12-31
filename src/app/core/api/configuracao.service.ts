import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

/** 1 = segunda ... 7 = domingo. Horas vem como "09:00:00" e podem ir como "09:00". */
export interface HorarioDoDia {
  diaSemana: number;
  aberto: boolean;
  abre: string | null;
  fecha: string | null;
  intervaloInicio: string | null;
  intervaloFim: string | null;
}

export interface Bloqueio {
  id: number;
  /** Nulo = a barbearia inteira. */
  profissionalId: number | null;
  profissionalNome: string | null;
  inicio: string;
  fim: string;
  motivo: string | null;
  /** So na criacao: horarios ja marcados no periodo, que alguem precisa remarcar. */
  agendamentosNoPeriodo: number | null;
}

export interface BloqueioRequest {
  profissionalId: number | null;
  inicio: string;
  fim: string;
  motivo: string | null;
}

/** Percentual que a maquininha desconta em cada forma. */
export interface TaxasDePagamento {
  pix: number;
  debito: number;
  credito: number;
  outro: number;
}

/** Expediente, folgas e taxas: o que se mexe na tela Configuracoes. */
@Injectable({ providedIn: 'root' })
export class ConfiguracaoService {

  private readonly http = inject(HttpClient);
  private readonly url = environment.apiUrl;

  /** Sem profissional, o da barbearia. Lista vazia = nada definido, a agenda aceita tudo. */
  horarios(profissionalId: number | null = null): Observable<HorarioDoDia[]> {
    return this.http.get<HorarioDoDia[]>(`${this.url}/horarios`, { params: this.doProfissional(profissionalId) });
  }

  salvarHorarios(profissionalId: number | null, dias: HorarioDoDia[]): Observable<HorarioDoDia[]> {
    return this.http.put<HorarioDoDia[]>(`${this.url}/horarios`, dias, { params: this.doProfissional(profissionalId) });
  }

  removerHorarios(profissionalId: number | null): Observable<void> {
    return this.http.delete<void>(`${this.url}/horarios`, { params: this.doProfissional(profissionalId) });
  }

  /** Sem datas, de hoje a um ano. */
  bloqueios(de?: string, ate?: string): Observable<Bloqueio[]> {
    let params = new HttpParams();
    if (de) {
      params = params.set('de', de);
    }
    if (ate) {
      params = params.set('ate', ate);
    }
    return this.http.get<Bloqueio[]>(`${this.url}/bloqueios`, { params });
  }

  bloquear(bloqueio: BloqueioRequest): Observable<Bloqueio> {
    return this.http.post<Bloqueio>(`${this.url}/bloqueios`, bloqueio);
  }

  desbloquear(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/bloqueios/${id}`);
  }

  taxas(): Observable<TaxasDePagamento> {
    return this.http.get<TaxasDePagamento>(`${this.url}/taxas-pagamento`);
  }

  salvarTaxas(taxas: TaxasDePagamento): Observable<TaxasDePagamento> {
    return this.http.put<TaxasDePagamento>(`${this.url}/taxas-pagamento`, taxas);
  }

  private doProfissional(id: number | null): HttpParams {
    return id === null ? new HttpParams() : new HttpParams().set('profissionalId', id);
  }
}
