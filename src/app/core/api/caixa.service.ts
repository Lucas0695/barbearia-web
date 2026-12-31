import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

export type TipoMovimentoCaixa = 'TROCO' | 'VENDA' | 'RECEBIMENTO' | 'PAGAMENTO' | 'SUPRIMENTO' | 'SANGRIA';

export interface MovimentoDoCaixa {
  id: number;
  dataHora: string;
  tipo: TipoMovimentoCaixa;
  /** Entrada positiva, saida negativa. */
  valor: number;
  descricao: string;
  usuarioNome: string;
}

export interface Caixa {
  id: number;
  abertoEm: string;
  abertoPor: string;
  /** Nulo enquanto esta aberto. */
  fechadoEm: string | null;
  fechadoPor: string | null;
  esperado: number;
  contado: number | null;
  /** contado - esperado: negativo = faltou. */
  diferenca: number | null;
  observacoes: string | null;
  /** Nulo na listagem de fechados. */
  movimentos: MovimentoDoCaixa[] | null;
}

@Injectable({ providedIn: 'root' })
export class CaixaService {

  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/caixas`;

  /** Nulo quando nao ha caixa aberto (o backend responde 204). */
  atual(): Observable<Caixa | null> {
    return this.http.get<Caixa | null>(`${this.url}/atual`);
  }

  listarFechados(de: string, ate: string): Observable<Caixa[]> {
    return this.http.get<Caixa[]>(this.url, { params: new HttpParams().set('de', de).set('ate', ate) });
  }

  buscar(id: number): Observable<Caixa> {
    return this.http.get<Caixa>(`${this.url}/${id}`);
  }

  abrir(troco: number): Observable<Caixa> {
    return this.http.post<Caixa>(`${this.url}/abrir`, { troco });
  }

  movimentar(tipo: 'SANGRIA' | 'SUPRIMENTO', valor: number, motivo: string): Observable<Caixa> {
    return this.http.post<Caixa>(`${this.url}/movimentos`, { tipo, valor, motivo });
  }

  fechar(valorContado: number, observacoes: string | null): Observable<Caixa> {
    return this.http.post<Caixa>(`${this.url}/fechar`, { valorContado, observacoes });
  }
}
