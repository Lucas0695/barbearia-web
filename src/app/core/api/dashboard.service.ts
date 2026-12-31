import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Dashboard } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class DashboardService {

  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/dashboard`;

  /**
   * Sem data, o backend usa hoje. Sem profissionalId, ele escolhe: o profissional do
   * proprio usuario, se houver vinculo, ou a barbearia inteira. Para pedir "todos"
   * de proposito, mande 0 - e por isso que o parametro nao e simplesmente omitido.
   */
  carregar(data?: string, profissionalId?: number | null): Observable<Dashboard> {
    let params = new HttpParams();
    if (data) {
      params = params.set('data', data);
    }
    if (profissionalId !== undefined && profissionalId !== null) {
      params = params.set('profissionalId', profissionalId);
    }
    return this.http.get<Dashboard>(this.url, { params });
  }
}
