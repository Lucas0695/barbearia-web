import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { FormaPagamento } from '../models/api.models';
import { QuitarContaRequest, StatusConta } from './conta.service';

export interface ServicoDoPlano {
  id: number;
  nome: string;
}

/** Pacote mensal a venda. */
export interface Plano {
  id: number;
  nome: string;
  descricao: string | null;
  preco: number;
  /** Nulo = ilimitado. */
  usosPorMes: number | null;
  ativo: boolean;
  servicos: ServicoDoPlano[];
}

export interface PlanoRequest {
  nome: string;
  descricao: string | null;
  preco: number;
  usosPorMes: number | null;
  servicoIds: number[];
}

/** Tudo calculado pelo backend na hora: saldo acumulado, atraso e se pode usar. */
export interface SituacaoDaAssinatura {
  ilimitado: boolean;
  /** Nulo no ilimitado. */
  saldo: number | null;
  usos: number;
  vencidaDesde: string | null;
  valorEmAtraso: number;
  proximoVencimento: string | null;
  /** Nulo = liberado para usar. */
  motivoDoBloqueio: string | null;
}

export type StatusAssinatura = 'ATIVA' | 'CANCELADA';

/** Um cliente com pacote. */
export interface Assinatura {
  id: number;
  clienteId: number;
  clienteNome: string;
  clienteTelefone: string | null;
  planoId: number;
  planoNome: string;
  servicos: ServicoDoPlano[];
  preco: number;
  usosPorMes: number | null;
  dataInicio: string;
  status: StatusAssinatura;
  dataCancelamento: string | null;
  observacoes: string | null;
  situacao: SituacaoDaAssinatura;
}

export interface Mensalidade {
  id: number;
  inicio: string;
  usosLiberados: number | null;
  valor: number;
  vencimento: string;
  status: StatusConta;
  vencida: boolean;
  dataPagamento: string | null;
  valorPago: number | null;
  formaPagamento: FormaPagamento | null;
}

export interface UsoDoPacote {
  vendaId: number;
  dataHora: string;
  servicoNome: string;
  profissionalNome: string;
  quantidade: number;
}

export interface DetalheDaAssinatura {
  assinatura: Assinatura;
  mensalidades: Mensalidade[];
  usos: UsoDoPacote[];
}

export interface AssinaturaRequest {
  clienteId: number;
  planoId: number;
  dataInicio: string;
  observacoes: string | null;
  /** Preenchido, ja recebe a primeira mensalidade. */
  pagamento: QuitarContaRequest | null;
}

@Injectable({ providedIn: 'root' })
export class PacoteService {

  private readonly http = inject(HttpClient);
  private readonly planos = `${environment.apiUrl}/planos`;
  private readonly assinaturas = `${environment.apiUrl}/assinaturas`;

  listarPlanos(incluirInativos = false): Observable<Plano[]> {
    return this.http.get<Plano[]>(this.planos, { params: new HttpParams().set('incluirInativos', incluirInativos) });
  }

  salvarPlano(id: number | null, plano: PlanoRequest): Observable<Plano> {
    return id === null
      ? this.http.post<Plano>(this.planos, plano)
      : this.http.put<Plano>(`${this.planos}/${id}`, plano);
  }

  inativarPlano(id: number): Observable<Plano> {
    return this.http.delete<Plano>(`${this.planos}/${id}`);
  }

  reativarPlano(id: number): Observable<Plano> {
    return this.http.patch<Plano>(`${this.planos}/${id}/reativar`, {});
  }

  listar(status: StatusAssinatura): Observable<Assinatura[]> {
    return this.http.get<Assinatura[]>(this.assinaturas, { params: new HttpParams().set('status', status) });
  }

  /** So os ativos. Basta a tela VENDAS: e o que a comanda usa. */
  doCliente(clienteId: number): Observable<Assinatura[]> {
    return this.http.get<Assinatura[]>(`${this.assinaturas}/cliente/${clienteId}`);
  }

  detalhar(id: number): Observable<DetalheDaAssinatura> {
    return this.http.get<DetalheDaAssinatura>(`${this.assinaturas}/${id}`);
  }

  assinar(assinatura: AssinaturaRequest): Observable<DetalheDaAssinatura> {
    return this.http.post<DetalheDaAssinatura>(this.assinaturas, assinatura);
  }

  /** Vale a partir da proxima mensalidade. */
  reajustar(id: number, preco: number): Observable<DetalheDaAssinatura> {
    return this.http.put<DetalheDaAssinatura>(`${this.assinaturas}/${id}/preco`, { preco });
  }

  receber(id: number, mensalidadeId: number, baixa: QuitarContaRequest): Observable<DetalheDaAssinatura> {
    return this.http.post<DetalheDaAssinatura>(
      `${this.assinaturas}/${id}/mensalidades/${mensalidadeId}/receber`, baixa);
  }

  cancelar(id: number, perdoarDivida: boolean): Observable<DetalheDaAssinatura> {
    return this.http.delete<DetalheDaAssinatura>(
      `${this.assinaturas}/${id}`, { params: new HttpParams().set('perdoarDivida', perdoarDivida) });
  }
}
