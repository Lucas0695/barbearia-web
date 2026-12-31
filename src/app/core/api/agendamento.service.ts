import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Agendamento, StatusAgendamento } from '../models/api.models';

export interface AgendamentoRequest {
  clienteId: number;
  profissionalId: number;
  servicoId: number;
  /** So o inicio: o fim sai da duracao do servico, no backend. */
  inicio: string;
  observacoes: string | null;
  /** Encaixe: aceita fora do expediente ou em folga. Nunca por cima de outro cliente. */
  permitirForaDoHorario?: boolean;
}

export interface FiltroDaAgenda {
  de?: string;
  ate?: string;
  profissionalId?: number;
  clienteId?: number;
  status?: StatusAgendamento;
}

@Injectable({ providedIn: 'root' })
export class AgendamentoService {

  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/agendamentos`;

  /** Sem parametro de data, o backend devolve a agenda de hoje. */
  listar(filtro: FiltroDaAgenda = {}): Observable<Agendamento[]> {
    let params = new HttpParams();
    if (filtro.de) {
      params = params.set('de', filtro.de);
    }
    if (filtro.ate) {
      params = params.set('ate', filtro.ate);
    }
    if (filtro.profissionalId) {
      params = params.set('profissionalId', filtro.profissionalId);
    }
    if (filtro.clienteId) {
      params = params.set('clienteId', filtro.clienteId);
    }
    if (filtro.status) {
      params = params.set('status', filtro.status);
    }
    return this.http.get<Agendamento[]>(this.url, { params });
  }

  criar(agendamento: AgendamentoRequest): Observable<Agendamento> {
    return this.http.post<Agendamento>(this.url, agendamento);
  }

  /** Serve para reagendar e para trocar cliente, profissional ou servico. */
  atualizar(id: number, agendamento: AgendamentoRequest): Observable<Agendamento> {
    return this.http.put<Agendamento>(`${this.url}/${id}`, agendamento);
  }

  alterarStatus(id: number, status: StatusAgendamento): Observable<Agendamento> {
    return this.http.patch<Agendamento>(`${this.url}/${id}/status`, { status });
  }

  /** DELETE cancela: o registro fica para os relatorios. */
  cancelar(id: number): Observable<Agendamento> {
    return this.http.delete<Agendamento>(`${this.url}/${id}`);
  }
}
