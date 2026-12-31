import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  RelatorioDaAgenda, RelatorioDeClientes, RelatorioDeComissoes, RelatorioDeProdutos, RelatorioDeVendas,
  RelatorioFinanceiro,
} from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class RelatorioService {

  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/relatorios`;

  produtos(busca?: string, incluirInativos = false, apenasEstoqueBaixo = false): Observable<RelatorioDeProdutos> {
    let params = new HttpParams();
    if (busca) {
      params = params.set('busca', busca);
    }
    if (incluirInativos) {
      params = params.set('incluirInativos', true);
    }
    if (apenasEstoqueBaixo) {
      params = params.set('apenasEstoqueBaixo', true);
    }
    return this.http.get<RelatorioDeProdutos>(`${this.url}/produtos`, { params });
  }

  /** Sem datas, o backend usa o mes corrente. profissionalId 0 (ou ausente) = todos. */
  vendas(de?: string, ate?: string, profissionalId?: number | null): Observable<RelatorioDeVendas> {
    return this.doPeriodo('vendas', de, ate, profissionalId);
  }

  comissoes(de: string, ate: string, profissionalId: number | null): Observable<RelatorioDeComissoes> {
    return this.doPeriodo('comissoes', de, ate, profissionalId);
  }

  financeiro(de: string, ate: string): Observable<RelatorioFinanceiro> {
    return this.doPeriodo('financeiro', de, ate);
  }

  clientes(de: string, ate: string): Observable<RelatorioDeClientes> {
    return this.doPeriodo('clientes', de, ate);
  }

  agenda(de: string, ate: string, profissionalId: number | null): Observable<RelatorioDaAgenda> {
    return this.doPeriodo('agenda', de, ate, profissionalId);
  }

  private doPeriodo<T>(relatorio: string, de?: string, ate?: string, profissionalId?: number | null): Observable<T> {
    let params = new HttpParams();
    if (de) {
      params = params.set('de', de);
    }
    if (ate) {
      params = params.set('ate', ate);
    }
    if (profissionalId) {
      params = params.set('profissionalId', profissionalId);
    }
    return this.http.get<T>(`${this.url}/${relatorio}`, { params });
  }
}
