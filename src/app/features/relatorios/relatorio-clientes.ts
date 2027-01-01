import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { HttpErrorResponse } from '@angular/common/http';

import { RelatorioService } from '../../core/api/relatorio.service';
import { ErroApi, RelatorioDeClientes } from '../../core/models/api.models';
import { baixarCsv, dataHoraParaCsv, dataParaCsv, numeroParaCsv } from '../../core/util/csv';
import { formatarTelefone } from '../../core/util/telefone';
import { FiltroDePeriodo, Periodo, mesCorrente } from './filtro-de-periodo';

/** Quem veio no periodo, quantas vezes e quanto deixou. */
@Component({
  selector: 'app-relatorio-clientes',
  imports: [
    CurrencyPipe, DatePipe, MatButtonModule, MatIconModule, MatProgressBarModule, FiltroDePeriodo,
  ],
  styleUrl: './relatorios.scss',
  template: `
    <div class="aba">
      <div class="barra">
        <app-filtro-de-periodo (mudou)="carregar($event)" />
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
            <span class="rotulo">Clientes atendidos</span>
            <strong class="valor">{{ r.totais.clientesAtendidos }}</strong>
            <span class="detalhe">de {{ r.totais.clientesAtivos }} ativos no cadastro</span>
          </article>
          <article class="cartao indicador">
            <span class="rotulo">Clientes novos</span>
            <strong class="valor">{{ r.totais.clientesNovos }}</strong>
            <span class="detalhe">cadastrados no período</span>
          </article>
          <article class="cartao indicador">
            <span class="rotulo">Gasto médio</span>
            <strong class="valor">{{ r.totais.mediaPorCliente | currency: 'BRL' }}</strong>
            <span class="detalhe">por cliente, em {{ r.totais.atendimentos }} atendimento(s)</span>
          </article>
          <article class="cartao indicador">
            <span class="rotulo">Sem cadastro</span>
            <strong class="valor">{{ r.totais.valorAvulso | currency: 'BRL' }}</strong>
            <span class="detalhe">{{ r.totais.vendasAvulsas }} venda(s) avulsa(s), fora da lista</span>
          </article>
        </section>

        <section class="cartao bloco">
          <h3>Do que mais gastou ao que menos gastou</h3>
          <div class="rolagem">
            <table class="tabela">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Telefone</th>
                  <th class="numero">Atendimentos</th>
                  <th class="numero">Ticket médio</th>
                  <th class="numero">Total</th>
                  <th>Última vez no período</th>
                </tr>
              </thead>
              <tbody>
                @for (l of r.linhas; track l.clienteId) {
                  <tr>
                    <td>
                      {{ l.nome }}
                      @if (l.novo) {
                        <span class="etiqueta ativo">Novo</span>
                      }
                    </td>
                    <td class="fraco">{{ telefone(l.telefone) }}</td>
                    <td class="numero">{{ l.atendimentos }}</td>
                    <td class="numero">{{ l.ticketMedio | currency: 'BRL' }}</td>
                    <td class="numero destaque">{{ l.total | currency: 'BRL' }}</td>
                    <td>{{ l.ultimaVisita | date: 'dd/MM/yyyy HH:mm' }}</td>
                  </tr>
                }
              </tbody>
              <tfoot>
                <tr>
                  <td colspan="2">Total</td>
                  <td class="numero">{{ r.totais.atendimentos }}</td>
                  <td></td>
                  <td class="numero destaque">{{ r.totais.total | currency: 'BRL' }}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
          @if (r.linhas.length === 0) {
            <p class="vazio">Nenhum cliente cadastrado foi atendido no período.</p>
          }
        </section>

        <p class="rodape">
          {{ r.de | date: 'dd/MM/yyyy' }} a {{ r.ate | date: 'dd/MM/yyyy' }}
          &middot; gerado em {{ r.geradoEm | date: 'dd/MM/yyyy HH:mm' }}
        </p>
      }
    </div>
  `,
})
export class RelatorioClientesAba {

  private readonly service = inject(RelatorioService);

  protected readonly relatorio = signal<RelatorioDeClientes | null>(null);
  protected readonly carregando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly telefone = formatarTelefone;

  constructor() {
    this.carregar(mesCorrente());
  }

  protected carregar(periodo: Periodo): void {
    this.carregando.set(true);
    this.erro.set(null);

    this.service.clientes(periodo.de, periodo.ate).subscribe({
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

  protected exportar(): void {
    const r = this.relatorio();
    if (!r) {
      return;
    }

    baixarCsv(`clientes-${r.de}-a-${r.ate}.csv`, [
      {
        titulo: `Clientes atendidos - ${dataParaCsv(r.de)} a ${dataParaCsv(r.ate)}`,
        cabecalho: ['Cliente', 'Telefone', 'Atendimentos', 'Ticket médio', 'Total', 'Última vez', 'Novo'],
        linhas: r.linhas.map((l) => [
          l.nome, l.telefone ? formatarTelefone(l.telefone) : '', l.atendimentos,
          numeroParaCsv(l.ticketMedio), numeroParaCsv(l.total), dataHoraParaCsv(l.ultimaVisita),
          l.novo ? 'Sim' : 'Não',
        ]),
      },
      {
        titulo: 'Totais',
        cabecalho: ['Ativos no cadastro', 'Novos', 'Atendidos', 'Atendimentos', 'Total', 'Gasto médio',
                    'Vendas avulsas', 'Valor avulso'],
        linhas: [[
          r.totais.clientesAtivos, r.totais.clientesNovos, r.totais.clientesAtendidos, r.totais.atendimentos,
          numeroParaCsv(r.totais.total), numeroParaCsv(r.totais.mediaPorCliente),
          r.totais.vendasAvulsas, numeroParaCsv(r.totais.valorAvulso),
        ]],
      },
    ]);
  }
}
