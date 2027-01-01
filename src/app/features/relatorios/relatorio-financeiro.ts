import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { HttpErrorResponse } from '@angular/common/http';

import { RelatorioService } from '../../core/api/relatorio.service';
import { ErroApi, LinhaFinanceira, RelatorioFinanceiro } from '../../core/models/api.models';
import { baixarCsv, dataParaCsv, numeroParaCsv } from '../../core/util/csv';
import { FiltroDePeriodo, Periodo, mesCorrente } from './filtro-de-periodo';
import { RotuloPipe, rotulo } from '../../core/util/rotulo';

/** Entradas, saidas e em que se gastou. Os totais vem prontos do backend. */
@Component({
  selector: 'app-relatorio-financeiro',
  imports: [
    CurrencyPipe, DatePipe, DecimalPipe, MatButtonModule, MatIconModule, MatProgressBarModule,
    FiltroDePeriodo,
    RotuloPipe,
  ],
  styleUrl: './relatorios.scss',
  template: `
    <div class="aba">
      <div class="barra">
        <app-filtro-de-periodo (mudou)="carregar($event)" />
        <span class="espaco"></span>
        <button mat-flat-button (click)="exportar()" [disabled]="!relatorio()">
          <mat-icon>download</mat-icon>
          Exportar CSV
        </button>
      </div>

      @if (carregando()) {
        <mat-progress-bar mode="indeterminate" />
      }
      @if (erro()) {
        <p class="vazio" role="alert">{{ erro() }}</p>
      }

      @if (relatorio(); as r) {
        <section class="indicadores">
          <article class="cartao indicador">
            <span class="rotulo">Entradas</span>
            <strong class="valor">{{ r.totais.entradas | currency: 'BRL' }}</strong>
            <span class="detalhe">
              vendas {{ r.totais.faturamentoDeVendas | currency: 'BRL' }} &middot;
              contas {{ r.totais.contasRecebidas | currency: 'BRL' }}
            </span>
          </article>
          <article class="cartao indicador">
            <span class="rotulo">Saídas</span>
            <strong class="valor">{{ r.totais.saidas | currency: 'BRL' }}</strong>
            <span class="detalhe">
              contas pagas no período
              @if (r.totais.taxas > 0) {
                &middot; {{ r.totais.taxas | currency: 'BRL' }} de maquininha
              }
            </span>
          </article>
          <article class="cartao indicador" [class.alerta]="r.totais.saldo < 0">
            <span class="rotulo">Saldo</span>
            <strong class="valor">{{ r.totais.saldo | currency: 'BRL' }}</strong>
            <span class="detalhe">entradas menos saídas</span>
          </article>
          <article class="cartao indicador">
            <span class="rotulo">A receber</span>
            <strong class="valor">{{ r.totais.aReceber | currency: 'BRL' }}</strong>
            <span class="detalhe">vencido, no total: {{ r.totais.vencidoAReceber | currency: 'BRL' }}</span>
          </article>
          <article class="cartao indicador" [class.alerta]="r.totais.vencidoAPagar > 0">
            <span class="rotulo">A pagar</span>
            <strong class="valor">{{ r.totais.aPagar | currency: 'BRL' }}</strong>
            <span class="detalhe">vencido, no total: {{ r.totais.vencidoAPagar | currency: 'BRL' }}</span>
          </article>
        </section>

        <div class="quebras">
          @for (grupo of grupos; track grupo.tipo) {
            <section class="cartao bloco">
              <h3>{{ grupo.titulo }}</h3>
              @for (c of categorias(r, grupo.tipo); track c.categoria) {
                <div class="linha-de-quebra">
                  <span>{{ c.categoria | rotulo }}</span>
                  <span class="fraco">{{ c.quantidade }}x</span>
                  <strong>{{ c.total | currency: 'BRL' }}</strong>
                  <span class="percentual">{{ c.percentual | number: '1.0-1' }}%</span>
                </div>
              } @empty {
                <p class="vazio">Nada no período.</p>
              }
            </section>
          }
        </div>

        @for (lista of listas(r); track lista.titulo) {
          <section class="cartao bloco">
            <h3>{{ lista.titulo }}</h3>
            <div class="rolagem">
              <table class="tabela">
                <thead>
                  <tr>
                    <th>{{ lista.data }}</th>
                    <th>Descrição</th>
                    <th>Categoria</th>
                    <th>Pessoa</th>
                    <th>Pagamento</th>
                    <th class="numero">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  @for (l of lista.linhas; track l.id) {
                    <tr>
                      <td [class.vermelho]="l.vencida">{{ l.data | date: 'dd/MM/yyyy' }}</td>
                      <td>{{ descricao(l) }}</td>
                      <td class="fraco">{{ (l.categoria | rotulo) || '-' }}</td>
                      <td>{{ l.pessoaNome ?? '-' }}</td>
                      <td class="fraco">{{ (l.formaPagamento | rotulo) || '-' }}</td>
                      <td class="numero destaque">
                        {{ (l.tipo === 'PAGAR' ? -l.valor : l.valor) | currency: 'BRL' }}
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            @if (lista.linhas.length === 0) {
              <p class="vazio">Nenhuma conta no período.</p>
            }
          </section>
        }

        <p class="rodape">
          {{ r.de | date: 'dd/MM/yyyy' }} a {{ r.ate | date: 'dd/MM/yyyy' }}
          &middot; gerado em {{ r.geradoEm | date: 'dd/MM/yyyy HH:mm' }}
        </p>
      }
    </div>
  `,
})
export class RelatorioFinanceiroAba {

  private readonly service = inject(RelatorioService);

  protected readonly relatorio = signal<RelatorioFinanceiro | null>(null);
  protected readonly carregando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected readonly grupos = [
    { tipo: 'PAGAR', titulo: 'Despesas por categoria' },
    { tipo: 'RECEBER', titulo: 'Contas recebidas por categoria' },
  ] as const;

  constructor() {
    this.carregar(mesCorrente());
  }

  protected carregar(periodo: Periodo): void {
    this.carregando.set(true);
    this.erro.set(null);

    this.service.financeiro(periodo.de, periodo.ate).subscribe({
      next: (dados) => {
        this.relatorio.set(dados);
        this.carregando.set(false);
      },
      error: (falha: HttpErrorResponse) => {
        this.relatorio.set(null);
        this.carregando.set(false);
        this.erro.set((falha.error as ErroApi | null)?.mensagem ?? 'Não consegui montar o relatório.');
      },
    });
  }

  protected categorias(r: RelatorioFinanceiro, tipo: 'PAGAR' | 'RECEBER') {
    return r.porCategoria.filter((c) => c.tipo === tipo);
  }

  protected listas(r: RelatorioFinanceiro) {
    return [
      { titulo: 'Contas pagas e recebidas', data: 'Pagamento', linhas: r.realizadas },
      { titulo: 'Em aberto com vencimento no período', data: 'Vencimento', linhas: r.emAberto },
    ];
  }

  protected descricao(l: LinhaFinanceira): string {
    return l.parcela ? `${l.descricao} (${l.parcela}/${l.totalParcelas})` : l.descricao;
  }

  protected exportar(): void {
    const r = this.relatorio();
    if (!r) {
      return;
    }

    const contas = (linhas: LinhaFinanceira[]) => linhas.map((l) => [
      dataParaCsv(l.data), l.tipo === 'PAGAR' ? 'A pagar' : 'A receber', this.descricao(l),
      rotulo(l.categoria), l.pessoaNome ?? '', rotulo(l.formaPagamento), numeroParaCsv(l.valor),
    ]);
    const colunas = ['Tipo', 'Descrição', 'Categoria', 'Pessoa', 'Pagamento', 'Valor'];

    baixarCsv(`financeiro-${r.de}-a-${r.ate}.csv`, [
      {
        titulo: `Financeiro - ${dataParaCsv(r.de)} a ${dataParaCsv(r.ate)}`,
        cabecalho: ['Vendas', 'Contas recebidas', 'Entradas', 'Saídas', 'Saldo', 'A receber', 'A pagar',
                    'Vencido a receber', 'Vencido a pagar'],
        linhas: [[
          r.totais.faturamentoDeVendas, r.totais.contasRecebidas, r.totais.entradas, r.totais.saidas,
          r.totais.saldo, r.totais.aReceber, r.totais.aPagar, r.totais.vencidoAReceber, r.totais.vencidoAPagar,
        ].map((v) => numeroParaCsv(v))],
      },
      {
        titulo: 'Por categoria',
        cabecalho: ['Tipo', 'Categoria', 'Contas', 'Total', '%'],
        linhas: r.porCategoria.map((c) => [
          c.tipo === 'PAGAR' ? 'Despesa' : 'Recebimento', rotulo(c.categoria), c.quantidade,
          numeroParaCsv(c.total), numeroParaCsv(c.percentual, 1),
        ]),
      },
      { titulo: 'Contas pagas e recebidas', cabecalho: ['Pagamento em', ...colunas], linhas: contas(r.realizadas) },
      { titulo: 'Em aberto', cabecalho: ['Vencimento', ...colunas], linhas: contas(r.emAberto) },
    ]);
  }
}
