import { Component, inject, input, signal } from '@angular/core';
import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { HttpErrorResponse } from '@angular/common/http';

import { RelatorioService } from '../../core/api/relatorio.service';
import { Profissional, RelatorioDeComissoes } from '../../core/models/api.models';
import { AuthService } from '../../core/auth/auth.service';
import { AcertoDeComissao, AcertoService } from '../../core/api/acerto.service';
import { confirmar } from '../../core/util/confirmacao';
import { mensagemDeErro } from '../../core/util/erro';
import { DadosDaBaixa, QuitarForm } from '../financeiro/quitar-form';
import { baixarCsv, dataHoraParaCsv, dataParaCsv, numeroParaCsv } from '../../core/util/csv';
import { FiltroDePeriodo, Periodo, mesCorrente } from './filtro-de-periodo';
import { RotuloPipe } from '../../core/util/rotulo';

/** Quanto cada profissional tem a receber de comissao. A conta e toda do backend. */
@Component({
  selector: 'app-relatorio-comissoes',
  imports: [
    CurrencyPipe, DatePipe, DecimalPipe, MatButtonModule, MatFormFieldModule, MatIconModule,
    MatProgressBarModule, MatSelectModule, MatDialogModule, FiltroDePeriodo,
    RotuloPipe,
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
            <span class="rotulo">Comissão do período</span>
            <strong class="valor">{{ r.totais.comissao | currency: 'BRL' }}</strong>
            <span class="detalhe">em {{ r.totais.vendas }} venda(s)</span>
          </article>
          <article class="cartao indicador">
            <span class="rotulo">Falta pagar</span>
            <strong class="valor">{{ r.totais.aPagar | currency: 'BRL' }}</strong>
            <span class="detalhe">já pago: {{ r.totais.pago | currency: 'BRL' }}</span>
          </article>
          <article class="cartao indicador">
            <span class="rotulo">Serviços</span>
            <strong class="valor">{{ r.totais.servicos | currency: 'BRL' }}</strong>
            <span class="detalhe">já sem o desconto</span>
          </article>
          @if (r.totais.pacotes > 0) {
            <article class="cartao indicador">
              <span class="rotulo">Pelo pacote mensal</span>
              <strong class="valor">{{ r.totais.pacotes | currency: 'BRL' }}</strong>
              <span class="detalhe">pelo preço de tabela</span>
            </article>
          }
          <article class="cartao indicador">
            <span class="rotulo">Produtos</span>
            <strong class="valor">{{ r.totais.produtos | currency: 'BRL' }}</strong>
            <span class="detalhe">já sem o desconto</span>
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
                  <th class="numero">Serviços</th>
                  <th class="numero">Pacotes</th>
                  <th class="numero">Produtos</th>
                  <th class="numero">Comissão</th>
                  <th class="numero">Falta pagar</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (p of r.porProfissional; track p.profissionalId) {
                  <tr>
                    <td>{{ p.nome }}</td>
                    <td class="numero">{{ p.resumo.vendas }}</td>
                    <td class="numero">{{ p.resumo.servicos | currency: 'BRL' }}</td>
                    <td class="numero">{{ p.resumo.pacotes | currency: 'BRL' }}</td>
                    <td class="numero">{{ p.resumo.produtos | currency: 'BRL' }}</td>
                    <td class="numero destaque">{{ p.resumo.comissao | currency: 'BRL' }}</td>
                    <td class="numero">{{ p.resumo.aPagar | currency: 'BRL' }}</td>
                    <td class="acoes">
                      @if (podePagar && p.resumo.aPagar > 0) {
                        <button mat-stroked-button (click)="pagar(p.profissionalId, p.nome, p.resumo.aPagar)">
                          Pagar
                        </button>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          @if (r.porProfissional.length === 0) {
            <p class="vazio">Nenhuma venda no período escolhido.</p>
          }
        </section>

        @if (acertos().length > 0) {
          <section class="cartao bloco">
            <h3>Acertos feitos</h3>
            <div class="rolagem">
              <table class="tabela">
                <thead>
                  <tr>
                    <th>Profissional</th>
                    <th>Período</th>
                    <th>Pago em</th>
                    <th class="numero">Vendas</th>
                    <th class="numero">Valor</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  @for (a of acertos(); track a.id) {
                    <tr [class.inativa]="a.status === 'CANCELADO'">
                      <td>{{ a.profissionalNome }}</td>
                      <td>{{ a.de | date: 'dd/MM' }} a {{ a.ate | date: 'dd/MM/yyyy' }}</td>
                      <td>
                        @if (a.status === 'CANCELADO') {
                          Desfeito
                        } @else {
                          {{ a.dataPagamento | date: 'dd/MM/yyyy' }}
                          <small class="fraco">{{ a.formaPagamento | rotulo }}</small>
                        }
                      </td>
                      <td class="numero">{{ a.quantidadeVendas }}</td>
                      <td class="numero destaque">{{ a.valor | currency: 'BRL' }}</td>
                      <td class="acoes">
                        @if (podePagar && a.status === 'PAGO') {
                          <button mat-button (click)="desfazer(a)">Desfazer</button>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
        }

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
                    <th class="numero">Serviços</th>
                    <th class="numero">Pacote</th>
                    <th class="numero">Produtos</th>
                    <th class="numero">Comissão</th>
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
                      <td class="numero">{{ l.pacotes | currency: 'BRL' }}</td>
                      <td class="numero">
                        {{ l.produtos | currency: 'BRL' }}
                        <small class="fraco">{{ l.percentualProduto | number: '1.0-2' }}%</small>
                      </td>
                      <td class="numero destaque">
                        {{ l.comissao | currency: 'BRL' }}
                        @if (l.acertoId) {
                          <small class="fraco">paga</small>
                        }
                      </td>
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
  private readonly acertoService = inject(AcertoService);
  private readonly dialog = inject(MatDialog);
  private readonly aviso = inject(MatSnackBar);
  private readonly auth = inject(AuthService);

  /** Pagar gera uma conta no Financeiro; e ninguem paga a propria comissao. */
  protected readonly podePagar = this.auth.podeEditar('FINANCEIRO') && !this.auth.presoNaPropriaAgenda();
  protected readonly acertos = signal<AcertoDeComissao[]>([]);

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

  protected pagar(profissionalId: number, nome: string, valor: number): void {
    // Guarda o periodo da tela: e o que a pessoa esta vendo que ela esta pagando.
    const { de, ate } = this.relatorio()!;
    const dados: DadosDaBaixa = {
      titulo: 'Pagar comissão de ' + nome,
      valor,
      vencimento: null,
      valorFixo: true,
      enviar: (baixa) => this.acertoService.pagar({
        profissionalId, de, ate,
        formaPagamento: baixa.formaPagamento,
        dataPagamento: baixa.dataPagamento,
        usarCaixa: baixa.usarCaixa,
      }),
    };
    this.dialog.open(QuitarForm, { data: dados, autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((acerto?: AcertoDeComissao) => {
        if (acerto) {
          this.aviso.open('Comissão paga', 'Fechar', { duration: 3000 });
          this.carregar();
        }
      });
  }

  protected desfazer(acerto: AcertoDeComissao): void {
    confirmar(this.dialog, {
      titulo: 'Desfazer acerto',
      texto: 'As vendas voltam a ficar com a comissão em aberto e o pagamento sai do Financeiro.',
      botao: 'Desfazer',
    }).subscribe(() => this.acertoService.desfazer(acerto.id).subscribe({
      next: () => {
        this.aviso.open('Acerto desfeito', 'Fechar', { duration: 3000 });
        this.carregar();
      },
      error: (falha: HttpErrorResponse) =>
        this.aviso.open(mensagemDeErro(falha, 'Não consegui desfazer.'), 'Fechar', { duration: 8000 }),
    }));
  }

  private carregar(): void {
    this.carregando.set(true);
    this.erro.set(null);

    this.acertoService.listar(this.periodo.de, this.periodo.ate, this.profissionalId())
      .subscribe({ next: (lista) => this.acertos.set(lista) });

    this.service.comissoes(this.periodo.de, this.periodo.ate, this.profissionalId()).subscribe({
      next: (dados) => {
        this.relatorio.set(dados);
        this.carregando.set(false);
      },
      error: (falha: HttpErrorResponse) => {
        this.relatorio.set(null);
        this.carregando.set(false);
        this.erro.set(mensagemDeErro(falha, 'Não consegui montar o relatório.'));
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
        titulo: `Comissões - ${dataParaCsv(r.de)} a ${dataParaCsv(r.ate)}`,
        cabecalho: ['Profissional', 'Vendas', 'Serviços', 'Pacotes', 'Produtos', 'Comissão', 'Pago', 'Falta pagar'],
        linhas: r.porProfissional.map((p) => [
          p.nome, p.resumo.vendas, numeroParaCsv(p.resumo.servicos), numeroParaCsv(p.resumo.pacotes),
          numeroParaCsv(p.resumo.produtos), numeroParaCsv(p.resumo.comissao),
          numeroParaCsv(p.resumo.pago), numeroParaCsv(p.resumo.aPagar),
        ]),
      },
      {
        titulo: 'Venda a venda',
        cabecalho: ['Venda', 'Data', 'Cliente', 'Profissional', 'Serviços', 'Pacote', '% serviço',
                    'Produtos', '% produto', 'Comissão', 'Situação'],
        linhas: r.linhas.map((l) => [
          l.vendaId, dataHoraParaCsv(l.dataHora), l.clienteNome ?? 'Avulso', l.profissionalNome,
          numeroParaCsv(l.servicos), numeroParaCsv(l.pacotes), numeroParaCsv(l.percentualServico),
          numeroParaCsv(l.produtos), numeroParaCsv(l.percentualProduto), numeroParaCsv(l.comissao),
          l.acertoId ? 'Paga' : 'Em aberto',
        ]),
      },
    ]);
  }
}
