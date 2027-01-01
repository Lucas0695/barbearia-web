import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { provideDataBrasileira } from '../../core/i18n/data-pt-br';

import { AuthService } from '../../core/auth/auth.service';
import { Conta, ContaService, ResumoFinanceiro, StatusConta, TipoConta } from '../../core/api/conta.service';
import { paraDataIso } from '../../core/util/data';
import { ContaForm } from './conta-form';
import { mensagemDeErro } from '../../core/util/erro';
import { DadosDaBaixa, QuitarForm } from './quitar-form';
import { RotuloPipe } from '../../core/util/rotulo';

/**
 * Contas a pagar e a receber do mes, com o fechamento em cima.
 *
 * O resumo separa previsto de realizado de proposito: misturar os dois e o jeito
 * classico de achar que tem dinheiro em caixa que ainda nao chegou.
 */
@Component({
  selector: 'app-financeiro',
  providers: [provideDataBrasileira()],
  imports: [
    CurrencyPipe, DatePipe, ReactiveFormsModule, MatCardModule, MatTableModule, MatButtonModule,
    MatIconModule, MatFormFieldModule, MatInputModule, MatSelectModule,
    MatDatepickerModule, MatProgressBarModule, MatMenuModule, MatTooltipModule,
    MatDialogModule,
    RotuloPipe,
  ],
  templateUrl: './financeiro.html',
  styleUrl: './financeiro.scss',
})
export class Financeiro {

  private readonly service = inject(ContaService);
  private readonly dialog = inject(MatDialog);
  private readonly aviso = inject(MatSnackBar);
  private readonly auth = inject(AuthService);

  protected readonly colunas = ['vencimento', 'descricao', 'categoria', 'valor', 'situacao', 'acoes'];
  protected readonly contas = signal<Conta[]>([]);
  protected readonly resumo = signal<ResumoFinanceiro | null>(null);
  protected readonly carregando = signal(false);

  private readonly hoje = new Date();
  protected readonly de = signal(new Date(this.hoje.getFullYear(), this.hoje.getMonth(), 1));
  protected readonly ate = signal(new Date(this.hoje.getFullYear(), this.hoje.getMonth() + 1, 0));

  protected readonly filtroDeTipo = new FormControl<TipoConta | null>(null);
  protected readonly filtroDeStatus = new FormControl<StatusConta | null>(null);

  protected readonly podeEditar = this.auth.podeEditar('FINANCEIRO');

  constructor() {
    this.filtroDeTipo.valueChanges.subscribe(() => this.carregar());
    this.filtroDeStatus.valueChanges.subscribe(() => this.carregar());
    this.carregar();
  }

  protected carregar(): void {
    this.carregando.set(true);
    const de = paraDataIso(this.de());
    const ate = paraDataIso(this.ate());

    this.service.listar({
      de, ate,
      tipo: this.filtroDeTipo.value ?? undefined,
      status: this.filtroDeStatus.value ?? undefined,
    }).subscribe({
      next: (lista) => {
        this.contas.set(lista);
        this.carregando.set(false);
      },
      error: () => this.carregando.set(false),
    });

    // O resumo ignora os filtros de tipo/status: ele e o fechamento do periodo inteiro.
    this.service.resumo(de, ate).subscribe({ next: (r) => this.resumo.set(r) });
  }

  protected mudarMes(meses: number): void {
    const base = new Date(this.de());
    base.setMonth(base.getMonth() + meses);
    this.de.set(new Date(base.getFullYear(), base.getMonth(), 1));
    this.ate.set(new Date(base.getFullYear(), base.getMonth() + 1, 0));
    this.carregar();
  }

  protected abrirFormulario(conta: Conta | null): void {
    this.dialog.open(ContaForm, { data: conta, autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((salvas?: Conta[]) => {
        if (salvas?.length) {
          const mensagem = salvas.length > 1
            ? salvas.length + ' contas criadas'
            : (conta ? 'Conta atualizada' : 'Conta criada');
          this.aviso.open(mensagem, 'Fechar', { duration: 3000 });
          this.carregar();
        }
      });
  }

  protected quitar(conta: Conta): void {
    const dados: DadosDaBaixa = {
      titulo: (conta.tipo === 'PAGAR' ? 'Pagar: ' : 'Receber: ') + conta.descricao,
      valor: conta.valor,
      vencimento: conta.dataVencimento,
      diasEmAtraso: conta.diasEmAtraso,
      enviar: (baixa) => this.service.quitar(conta.id, baixa),
    };

    this.dialog.open(QuitarForm, { data: dados, autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((quitada?: Conta) => {
        if (quitada) {
          this.aviso.open(conta.tipo === 'PAGAR' ? 'Conta paga' : 'Recebimento registrado',
            'Fechar', { duration: 3000 });
          this.carregar();
        }
      });
  }

  /** Estornar devolve a conta para em aberto e limpa os dados do pagamento. */
  protected estornar(conta: Conta): void {
    this.service.estornar(conta.id).subscribe({
      next: () => {
        this.aviso.open('Baixa estornada', 'Fechar', { duration: 3000 });
        this.carregar();
      },
      error: (falha: HttpErrorResponse) => this.recusado(falha),
    });
  }

  protected cancelar(conta: Conta): void {
    this.service.cancelar(conta.id).subscribe({
      next: () => {
        this.aviso.open('Conta cancelada', 'Fechar', { duration: 3000 });
        this.carregar();
      },
      error: (falha: HttpErrorResponse) => this.recusado(falha),
    });
  }

  /** Ex: conta de comissao so se desfaz pelo acerto. Os outros erros o interceptor ja mostra. */
  private recusado(falha: HttpErrorResponse): void {
    if (falha.status === 400 || falha.status === 409) {
      this.aviso.open(mensagemDeErro(falha, 'Não consegui.'), 'Fechar', { duration: 8000 });
    }
  }

  protected rotuloDaParcela(conta: Conta): string | null {
    if (conta.parcela === null || conta.totalParcelas === null) {
      return null;
    }
    return conta.parcela + '/' + conta.totalParcelas;
  }
}
