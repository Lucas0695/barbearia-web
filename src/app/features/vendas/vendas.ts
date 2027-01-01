import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { provideDataBrasileira } from '../../core/i18n/data-pt-br';

import { AuthService } from '../../core/auth/auth.service';
import { VendaService } from '../../core/api/venda.service';
import { Venda } from '../../core/models/api.models';
import { paraDataIso } from '../../core/util/data';
import { mensagemDeErro } from '../../core/util/erro';
import { Comanda, DadosDaComanda } from './comanda';
import { RotuloPipe } from '../../core/util/rotulo';

/** Vendas do dia, com o fechamento do caixa embaixo. */
@Component({
  selector: 'app-vendas',
  providers: [provideDataBrasileira()],
  imports: [
    CurrencyPipe, DatePipe, MatCardModule, MatTableModule, MatButtonModule, MatIconModule,
    MatFormFieldModule, MatInputModule, MatDatepickerModule, MatProgressBarModule,
    MatTooltipModule, MatDialogModule,
    RotuloPipe,
  ],
  templateUrl: './vendas.html',
  styleUrl: './vendas.scss',
})
export class Vendas {

  private readonly service = inject(VendaService);
  private readonly dialog = inject(MatDialog);
  private readonly aviso = inject(MatSnackBar);
  private readonly auth = inject(AuthService);

  protected readonly colunas = ['hora', 'cliente', 'profissional', 'itens', 'pagamento', 'total', 'acoes'];
  protected readonly vendas = signal<Venda[]>([]);
  protected readonly carregando = signal(false);
  protected readonly dia = signal(new Date());

  protected readonly podeEditar = this.auth.podeEditar('VENDAS');

  /** Canceladas nao entram no fechamento - so no historico. */
  private readonly validas = computed(() => this.vendas().filter((v) => v.status === 'FINALIZADA'));

  protected readonly totalDoDia = computed(() =>
    this.validas().reduce((soma, v) => soma + v.total, 0));

  protected readonly lucroDoDia = computed(() =>
    this.validas().reduce((soma, v) => soma + v.lucroBruto, 0));

  /** Quanto entrou em cada forma de pagamento - o fechamento que o dono confere. */
  protected readonly porFormaDePagamento = computed(() => {
    const mapa = new Map<string, number>();
    for (const venda of this.validas()) {
      for (const pagamento of venda.pagamentos) {
        const forma = pagamento.formaPagamento;
        mapa.set(forma, (mapa.get(forma) ?? 0) + pagamento.valor);
      }
    }
    return [...mapa.entries()].map(([forma, valor]) => ({ forma, valor }));
  });

  protected readonly taxasDoDia = computed(() =>
    this.validas().reduce((soma, v) => soma + v.taxaTotal, 0));

  constructor() {
    this.carregar();
  }

  protected carregar(): void {
    this.carregando.set(true);
    const data = paraDataIso(this.dia());

    this.service.listar({ de: data, ate: data }).subscribe({
      next: (lista) => {
        this.vendas.set(lista);
        this.carregando.set(false);
      },
      error: () => this.carregando.set(false),
    });
  }

  protected mudarDia(dias: number): void {
    const novo = new Date(this.dia());
    novo.setDate(novo.getDate() + dias);
    this.dia.set(novo);
    this.carregar();
  }

  protected irParaHoje(): void {
    this.dia.set(new Date());
    this.carregar();
  }

  protected escolherDia(data: Date | null): void {
    if (data) {
      this.dia.set(data);
      this.carregar();
    }
  }

  protected abrirComanda(): void {
    const dados: DadosDaComanda = {};

    this.dialog.open(Comanda, { data: dados, autoFocus: 'first-tabbable', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((venda?: Venda) => {
        if (venda) {
          this.aviso.open('Venda lançada', 'Fechar', { duration: 3000 });
          // A venda pode ter data de outro dia (ex: veio de um horario passado).
          this.dia.set(new Date(venda.dataHora));
          this.carregar();
        }
      });
  }

  /** Cancelar estorna: sai dos totais e devolve produto ao estoque. */
  protected cancelar(venda: Venda): void {
    this.service.cancelar(venda.id).subscribe({
      next: () => {
        this.aviso.open('Venda estornada', 'Fechar', { duration: 3000 });
        this.carregar();
      },
      // Ex: a comissao dessa venda ja foi paga ao profissional.
      error: (falha: HttpErrorResponse) => {
        if (falha.status === 400 || falha.status === 409) {
          this.aviso.open(mensagemDeErro(falha, 'Não consegui estornar.'), 'Fechar', { duration: 8000 });
        }
      },
    });
  }

  /** Resumo dos itens para caber numa celula: "2x Corte, 1x Pomada". */
  protected resumoDosItens(venda: Venda): string {
    return venda.itens
      .map((i) => i.quantidade + 'x ' + i.descricao + (i.assinaturaId ? ' (pacote)' : ''))
      .join(', ');
  }

  protected formasDaVenda(venda: Venda): string {
    return venda.pagamentos.map((p) => p.formaPagamento).join(' + ')
      || (venda.itens.some((i) => i.assinaturaId) ? 'PACOTE' : '-');
  }
}
