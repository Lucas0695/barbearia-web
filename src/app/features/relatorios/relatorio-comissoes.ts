import { Component, inject, input, signal } from '@angular/core';
import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { HttpErrorResponse } from '@angular/common/http';

import { RelatorioService } from '../../core/api/relatorio.service';
import { ErroApi, Profissional, RelatorioDeComissoes } from '../../core/models/api.models';
import { baixarCsv, dataHoraParaCsv, dataParaCsv, numeroParaCsv } from '../../core/util/csv';
import { FiltroDePeriodo, Periodo, mesCorrente } from './filtro-de-periodo';

/** Quanto cada profissional tem a receber de comissao. A conta e toda do backend. */
@Component({
  selector: 'app-relatorio-comissoes',
  imports: [
    CurrencyPipe, DatePipe, DecimalPipe, MatButtonModule, MatFormFieldModule, MatIconModule,
    MatProgressBarModule, MatSelectModule, FiltroDePeriodo,
  ],
  styleUrl: './relatorios.scss',
  template: `
    <div class="aba">
      <div class="barra">
        <app-filtro-de-periodo (mudou)="mudarPeriodo($event)" />
        @if (profissionais().length > 0) {
          <mat-form-field appearance="outline" class="filtro">
            <mat-label>Profissional</mat-label>
            <mat-select [value]="profissionalId()" (selectionChange)="mudarProfissional($event.value)">
              <mat-option [value]="null">Todos</mat-option>
              @for (p of profissionais(); track p.id) {
                <mat-option [value]="p.id">{{ p.nome }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        }
        <span class="espaco"></span>
        <button mat-flat-button (click)="exportar()" [disabled]="!relatorio()?.linhas?.length">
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
            <span class="rotulo">Comissao do periodo</span>
            <strong class="valor">{{ r.totais.comissao | currency: 'BRL' }}</strong>
            <span class="detalhe">em {{ r.totais.vendas }} venda(s)</span>
          </article>
          <article class="cartao indicador">
            <span class="rotulo">Servicos</span>
            <strong class="valor">{{ r.totais.servicos | currency: 'BRL' }}</strong>
            <span class="detalhe">ja sem o desconto</span>
          </article>
          <article class="cartao indicador">
            <span class="rotulo">Produtos</span>
            <strong class="valor">{{ r.totais.produtos | currency: 'BRL' }}</strong>
            <span class="detalhe">ja sem o desconto</span>
          </article>
        </section>

        <section class="cartao bloco">
          <h3>Por profissional</h3>
          <div class="rolagem">
            <table class="tabela">
              <thead>
                <tr>
                  <th>Profissional</th>
                  <th class="numero">Vendas</th>
                  <th class="numero">Servicos</th>
                  <th class="numero">Produtos</th>
                  <th class="numero">Comissao</th>
                </tr>
              </thead>
              <tbody>
                @for (p of r.porProfissional; track p.profissionalId) {
                  <tr>
                    <td>{{ p.nome }}</td>
                    <td class="numero">{{ p.resumo.vendas }}</td>
                    <td class="numero">{{ p.resumo.servicos | currency: 'BRL' }}</td>
                    <td class="numero">{{ p.resumo.produtos | currency: 'BRL' }}</td>
                    <td class="numero destaque">{{ p.resumo.comissao | currency: 'BRL' }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          @if (r.porProfissional.length === 0) {
            <p class="vazio">Nenhuma venda no periodo escolhido.</p>
          }
        </section>

        @if (r.linhas.length > 0) {
          <section class="cartao bloco">
            <h3>Venda a venda</h3>
            <div class="rolagem">
              <table class="tabela">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Data</th>
                    <th>Cliente</th>
                    <th>Profissional</th>
                    <th class="numero">Servicos</th>
                    <th class="numero">Produtos</th>
                    <th class="numero">Comissao</th>
                  </tr>
                </thead>
                <tbody>
                  @for (l of r.linhas; track l.vendaId) {
                    <tr>
                      <td class="fraco">{{ l.vendaId }}</td>
                      <td>{{ l.dataHora | date: 'dd/MM HH:mm' }}</td>
                      <td>{{ l.clienteNome ?? 'Avulso' }}</td>
                      <td>{{ l.profissionalNome }}</td>
                      <td class="numero">
                        {{ l.servicos | currency: 'BRL' }}
                        <small class="fraco">{{ l.percentualServico | number: '1.0-2' }}%</small>
                      </td>
                      <td class="numero">
                        {{ l.produtos | currency: 'BRL' }}
                        <small class="fraco">{{ l.percentualProduto | number: '1.0-2' }}%</small>
                      </td>
                      <td class="numero destaque">{{ l.comissao | currency: 'BRL' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
        }

        <p class="rodape">
          Vale o percentual do profissional no dia de cada venda &middot;
          {{ r.de | date: 'dd/MM/yyyy' }} a {{ r.ate | date: 'dd/MM/yyyy' }}
          &middot; gerado em {{ r.geradoEm | date: 'dd/MM/yyyy HH:mm' }}
        </p>
      }
    </div>
  `,
})
export class RelatorioComissoesAba {

  private readonly service = inject(RelatorioService);

  /** Vazio quando o usuario so pode ver as proprias comissoes: o seletor nem aparece. */
  readonly profissionais = input<Profissional[]>([]);

  protected readonly relatorio = signal<RelatorioDeComissoes | null>(null);
  protected readonly carregando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly profissionalId = signal<number | null>(null);
  private periodo: Periodo = mesCorrente();

  constructor() {
    this.carregar();
  }

  protected mudarPeriodo(periodo: Periodo): void {
    this.periodo = periodo;
    this.carregar();
  }

  protected mudarProfissional(id: number | null): void {
    this.profissionalId.set(id);
    this.carregar();
  }

  private carregar(): void {
    this.carregando.set(true);
    this.erro.set(null);

    this.service.comissoes(this.periodo.de, this.periodo.ate, this.profissionalId()).subscribe({
      next: (dados) => {
        this.relatorio.set(dados);
        this.carregando.set(false);
      },
      error: (falha: HttpErrorResponse) => {
        this.relatorio.set(null);
        this.carregando.set(false);
        this.erro.set((falha.error as ErroApi | null)?.mensagem ?? 'Nao consegui montar o relatorio.');
      },
    });
  }

  protected exportar(): void {
    const r = this.relatorio();
    if (!r) {
      return;
    }

    baixarCsv(`comissoes-${r.de}-a-${r.ate}.csv`, [
      {
        titulo: `Comissoes - ${dataParaCsv(r.de)} a ${dataParaCsv(r.ate)}`,
        cabecalho: ['Profissional', 'Vendas', 'Servicos', 'Produtos', 'Comissao'],
        linhas: r.porProfissional.map((p) => [
          p.nome, p.resumo.vendas, numeroParaCsv(p.resumo.servicos),
          numeroParaCsv(p.resumo.produtos), numeroParaCsv(p.resumo.comissao),
        ]),
      },
      {
        titulo: 'Venda a venda',
        cabecalho: ['Venda', 'Data', 'Cliente', 'Profissional', 'Servicos', '% servico',
                    'Produtos', '% produto', 'Comissao'],
        linhas: r.linhas.map((l) => [
          l.vendaId, dataHoraParaCsv(l.dataHora), l.clienteNome ?? 'Avulso', l.profissionalNome,
          numeroParaCsv(l.servicos), numeroParaCsv(l.percentualServico), numeroParaCsv(l.produtos),
          numeroParaCsv(l.percentualProduto), numeroParaCsv(l.comissao),
        ]),
      },
    ]);
  }
}
