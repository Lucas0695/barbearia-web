import { Component, inject, input, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { HttpErrorResponse } from '@angular/common/http';

import { RelatorioService } from '../../core/api/relatorio.service';
import { ContagemDaAgenda, ErroApi, Profissional, RelatorioDaAgenda } from '../../core/models/api.models';
import { baixarCsv, dataHoraParaCsv, dataParaCsv, numeroParaCsv } from '../../core/util/csv';
import { FiltroDePeriodo, Periodo, mesCorrente } from './filtro-de-periodo';

/** Na ordem do backend: 1 = segunda ... 7 = domingo. */
const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

/** Quanto se perde com falta e quando a casa enche. */
@Component({
  selector: 'app-relatorio-agenda',
  imports: [
    DatePipe, DecimalPipe, MatButtonModule, MatFormFieldModule, MatIconModule, MatProgressBarModule,
    MatSelectModule, MatTooltipModule, FiltroDePeriodo,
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
            <span class="rotulo">Agendamentos</span>
            <strong class="valor">{{ r.totais.agendamentos }}</strong>
            <span class="detalhe">{{ r.totais.emAberto }} ainda em aberto</span>
          </article>
          <article class="cartao indicador">
            <span class="rotulo">Concluídos</span>
            <strong class="valor">{{ r.totais.concluidos }}</strong>
            <span class="detalhe">atendimentos realizados</span>
          </article>
          <article class="cartao indicador" [class.alerta]="r.totais.faltas > 0">
            <span class="rotulo">Faltas</span>
            <strong class="valor">{{ r.totais.faltas }}</strong>
            <span class="detalhe">
              @if (r.totais.taxaDeFalta !== null) {
                {{ r.totais.taxaDeFalta | number: '1.0-1' }}% de quem deveria ter vindo
              } @else {
                nenhum horário encerrado ainda
              }
            </span>
          </article>
          <article class="cartao indicador">
            <span class="rotulo">Cancelados</span>
            <strong class="valor">{{ r.totais.cancelados }}</strong>
            <span class="detalhe">
              @if (r.totais.taxaDeCancelamento !== null) {
                {{ r.totais.taxaDeCancelamento | number: '1.0-1' }}% do total
              } @else {
                nenhum agendamento
              }
            </span>
          </article>
        </section>

        @if (r.porHora.length > 0) {
          <div class="quebras">
            <section class="cartao bloco">
              <h3>Por dia da semana</h3>
              <div class="grafico">
                @for (c of r.porDiaDaSemana; track c.valor) {
                  <div class="coluna-do-grafico" [matTooltip]="c.quantidade + ' agendamento(s)'">
                    <div class="barra-grafico" [style.height]="altura(c, r.porDiaDaSemana)"></div>
                    <span class="dia">{{ dia(c.valor) }}</span>
                  </div>
                }
              </div>
            </section>
            <section class="cartao bloco">
              <h3>Por hora de início</h3>
              <div class="grafico">
                @for (c of r.porHora; track c.valor) {
                  <div class="coluna-do-grafico" [matTooltip]="c.quantidade + ' agendamento(s)'">
                    <div class="barra-grafico" [style.height]="altura(c, r.porHora)"></div>
                    <span class="dia">{{ c.valor }}h</span>
                  </div>
                }
              </div>
            </section>
          </div>
        }

        <div class="quebras">
          @for (g of [{ titulo: 'Por profissional', itens: r.porProfissional },
                      { titulo: 'Por serviço', itens: r.porServico }]; track g.titulo) {
            <section class="cartao bloco">
              <h3>{{ g.titulo }}</h3>
              <div class="rolagem">
                <table class="tabela">
                  <thead>
                    <tr>
                      <th>Nome</th>
                      <th class="numero">Total</th>
                      <th class="numero">Concl.</th>
                      <th class="numero">Faltas</th>
                      <th class="numero">Canc.</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (i of g.itens; track i.id) {
                      <tr>
                        <td>{{ i.nome }}</td>
                        <td class="numero destaque">{{ i.agendamentos }}</td>
                        <td class="numero">{{ i.concluidos }}</td>
                        <td class="numero" [class.vermelho]="i.faltas > 0">{{ i.faltas }}</td>
                        <td class="numero fraco">{{ i.cancelados }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
              @if (g.itens.length === 0) {
                <p class="vazio">Nenhum agendamento no período.</p>
              }
            </section>
          }
        </div>

        <p class="rodape">
          {{ r.de | date: 'dd/MM/yyyy' }} a {{ r.ate | date: 'dd/MM/yyyy' }}
          @if (r.profissionalNome) {
            &middot; {{ r.profissionalNome }}
          }
          &middot; gerado em {{ r.geradoEm | date: 'dd/MM/yyyy HH:mm' }}
        </p>
      }
    </div>
  `,
})
export class RelatorioAgendaAba {

  private readonly service = inject(RelatorioService);

  /** Vazio quando o usuario so pode ver a propria agenda: o seletor nem aparece. */
  readonly profissionais = input<Profissional[]>([]);

  protected readonly relatorio = signal<RelatorioDaAgenda | null>(null);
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

  protected dia(valor: number): string {
    return DIAS[valor - 1];
  }

  protected altura(c: ContagemDaAgenda, todas: ContagemDaAgenda[]): string {
    const maior = Math.max(...todas.map((t) => t.quantidade));
    return Math.max(2, Math.round((c.quantidade / maior) * 100)) + '%';
  }

  private carregar(): void {
    this.carregando.set(true);
    this.erro.set(null);

    this.service.agenda(this.periodo.de, this.periodo.ate, this.profissionalId()).subscribe({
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

    const grupo = (titulo: string, itens: RelatorioDaAgenda['porServico']) => ({
      titulo,
      cabecalho: ['Nome', 'Agendamentos', 'Concluídos', 'Faltas', 'Cancelados'],
      linhas: itens.map((i) => [i.nome, i.agendamentos, i.concluidos, i.faltas, i.cancelados]),
    });

    baixarCsv(`agenda-${r.de}-a-${r.ate}.csv`, [
      {
        titulo: `Agenda - ${dataParaCsv(r.de)} a ${dataParaCsv(r.ate)}`
          + (r.profissionalNome ? ` - ${r.profissionalNome}` : ''),
        cabecalho: ['Início', 'Cliente', 'Profissional', 'Serviço', 'Situação'],
        linhas: r.linhas.map((l) => [
          dataHoraParaCsv(l.inicio), l.clienteNome, l.profissionalNome, l.servicoNome, l.status,
        ]),
      },
      {
        titulo: 'Totais',
        cabecalho: ['Agendamentos', 'Concluídos', 'Em aberto', 'Faltas', 'Cancelados', 'Faltas %', 'Cancelados %'],
        linhas: [[
          r.totais.agendamentos, r.totais.concluidos, r.totais.emAberto, r.totais.faltas, r.totais.cancelados,
          numeroParaCsv(r.totais.taxaDeFalta, 1), numeroParaCsv(r.totais.taxaDeCancelamento, 1),
        ]],
      },
      grupo('Por profissional', r.porProfissional),
      grupo('Por serviço', r.porServico),
      {
        titulo: 'Por dia da semana',
        cabecalho: ['Dia', 'Agendamentos'],
        linhas: r.porDiaDaSemana.map((c) => [this.dia(c.valor), c.quantidade]),
      },
      {
        titulo: 'Por hora',
        cabecalho: ['Hora', 'Agendamentos'],
        linhas: r.porHora.map((c) => [c.valor + 'h', c.quantidade]),
      },
    ]);
  }
}
