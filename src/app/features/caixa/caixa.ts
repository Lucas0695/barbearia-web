import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe, NgTemplateOutlet } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTabsModule } from '@angular/material/tabs';

import { AuthService } from '../../core/auth/auth.service';
import { Caixa, CaixaService, TipoMovimentoCaixa } from '../../core/api/caixa.service';
import { FiltroDePeriodo, Periodo, mesCorrente } from '../relatorios/filtro-de-periodo';
import { AcaoDoCaixa, CaixaForm } from './caixa-form';

const ROTULOS: Record<TipoMovimentoCaixa, string> = {
  TROCO: 'Troco inicial',
  VENDA: 'Venda',
  RECEBIMENTO: 'Recebimento',
  PAGAMENTO: 'Pagamento',
  SUPRIMENTO: 'Reforço',
  SANGRIA: 'Retirada',
};

/** A gaveta de dinheiro: abrir com troco, retirar, reforcar e conferir no fim do dia. */
@Component({
  selector: 'app-caixa',
  imports: [
    CurrencyPipe, DatePipe, NgTemplateOutlet, MatCardModule, MatTabsModule, MatButtonModule, MatIconModule,
    MatProgressBarModule, MatDialogModule, FiltroDePeriodo,
  ],
  templateUrl: './caixa.html',
  styles: `
    .aba { padding-top: 1rem; }
    .esperado { display: flex; flex-direction: column; gap: 0.25rem; margin-bottom: 1rem; }
    .esperado strong { font-size: 1.75rem; color: var(--app-dourado); }
    small { display: block; color: var(--app-texto-fraco); font-size: 0.75rem; }
    table { border-collapse: collapse; font-size: 0.875rem; }
    th { padding: 0.5rem; text-align: left; font-weight: 500; color: var(--app-texto-fraco); }
    th.numero { text-align: right; }
    td { padding: 0.5rem; border-bottom: 1px solid var(--app-borda); }
    .entrada { color: var(--app-verde); }
    .saida { color: #ff9b98; }
    .clicavel { cursor: pointer; }
    .clicavel:hover { background: var(--app-cartao-alto); }
  `,
})
export class CaixaTela {

  private readonly service = inject(CaixaService);
  private readonly dialog = inject(MatDialog);

  protected readonly podeEditar = inject(AuthService).podeEditar('CAIXA');
  protected readonly rotulos = ROTULOS;

  protected readonly carregando = signal(true);
  protected readonly atual = signal<Caixa | null>(null);
  protected readonly fechados = signal<Caixa[]>([]);
  /** O caixa antigo aberto para conferencia. */
  protected readonly escolhido = signal<Caixa | null>(null);
  private periodo: Periodo = mesCorrente();

  /** Esquecer de fechar mistura dois dias na mesma conferencia. */
  protected readonly abertoDeOutroDia = computed(() => {
    const caixa = this.atual();
    return caixa !== null && new Date(caixa.abertoEm).toDateString() !== new Date().toDateString();
  });

  constructor() {
    this.carregar();
  }

  protected carregar(): void {
    this.carregando.set(true);
    this.service.atual().subscribe({
      next: (caixa) => {
        this.atual.set(caixa);
        this.carregando.set(false);
      },
      error: () => this.carregando.set(false),
    });
    this.carregarFechados(this.periodo);
  }

  protected carregarFechados(periodo: Periodo): void {
    this.periodo = periodo;
    this.escolhido.set(null);
    this.service.listarFechados(periodo.de, periodo.ate).subscribe({ next: (lista) => this.fechados.set(lista) });
  }

  protected agir(acao: AcaoDoCaixa): void {
    this.dialog.open(CaixaForm, { data: { acao, esperado: this.atual()?.esperado ?? 0 }, autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((caixa?: Caixa) => {
        if (caixa) {
          this.carregar();
        }
      });
  }

  protected alternar(caixa: Caixa): void {
    if (this.escolhido()?.id === caixa.id) {
      this.escolhido.set(null);
      return;
    }
    this.service.buscar(caixa.id).subscribe({ next: (completo) => this.escolhido.set(completo) });
  }
}
