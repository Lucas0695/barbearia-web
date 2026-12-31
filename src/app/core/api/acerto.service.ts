import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { FormaPagamento } from '../models/api.models';

/** Pagamento da comissao de um periodo. */
export interface AcertoDeComissao {
  id: number;
  profissionalId: number;
  profissionalNome: string;
  de: string;
  ate: string;
  valor: number;
  quantidadeVendas: number;
  status: 'PAGO' | 'CANCELADO';
  contaId: number;
  /** Nulos no acerto desfeito. */
  dataPagamento: string | null;
  formaPagamento: FormaPagamento | null;
}

export interface AcertoRequest {
  profissionalId: number;
  de: string;
  ate: string;
  formaPagamento: FormaPagamento;
  dataPagamento?: string | null;
  usarCaixa?: boolean;
}

@Injectable({ providedIn: 'root' })
export class AcertoService {

  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/acertos-comissao`;

  listar(de: string, ate: string, profissionalId: number | null): Observable<AcertoDeComissao[]> {
    let params = new HttpParams().set('de', de).set('ate', ate);
    if (profissionalId) {
      params = params.set('profissionalId', profissionalId);
    }
    return this.http.get<AcertoDeComissao[]>(this.url, { params });
  }

  /** Paga tudo que esta em aberto no periodo; o que ja foi pago fica de fora sozinho. */
  pagar(acerto: AcertoRequest): Observable<AcertoDeComissao> {
    return this.http.post<AcertoDeComissao>(this.url, acerto);
  }

  desfazer(id: number): Observable<AcertoDeComissao> {
    return this.http.delete<AcertoDeComissao>(`${this.url}/${id}`);
  }
}
