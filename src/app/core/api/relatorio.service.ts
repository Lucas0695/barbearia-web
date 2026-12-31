import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { RelatorioDeProdutos, RelatorioDeVendas } from '../models/api.models';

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
    return this.http.get<RelatorioDeVendas>(`${this.url}/vendas`, { params });
  }
}
