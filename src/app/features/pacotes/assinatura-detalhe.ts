import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';

import { AuthService } from '../../core/auth/auth.service';
import { DetalheDaAssinatura, Mensalidade, PacoteService } from '../../core/api/pacote.service';
import { mensagemDeErro } from '../../core/util/erro';
import { DadosDaBaixa, QuitarForm } from '../financeiro/quitar-form';
import { MascaraDinheiro } from '../../core/util/mascara-dinheiro';
import { RotuloPipe } from '../../core/util/rotulo';

/** O pacote de um cliente: saldo, mensalidades (com o recebimento) e onde foi usado. */
@Component({
  selector: 'app-assinatura-detalhe',
  imports: [
    CurrencyPipe, DatePipe, ReactiveFormsModule, MatDialogModule, MatButtonModule,
    MatCheckboxModule, MatFormFieldModule, MatInputModule, MatProgressBarModule,
    MascaraDinheiro,
    RotuloPipe,
  ],
  templateUrl: './assinatura-detalhe.html',
  styles: `
    .conteudo { min-width: min(40rem, calc(100vw - 6rem)); }
    .numeros {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
      gap: 0.75rem;
    }
    .numeros .cartao { display: flex; flex-direction: column; gap: 0.25rem; }
    .numeros strong { font-size: 1.125rem; }
    small { color: var(--app-texto-fraco); font-size: 0.75rem; }
    h3 { margin: 1.25rem 0 0.5rem; font-size: 0.9375rem; }
    table { border-collapse: collapse; font-size: 0.875rem; }
    td { padding: 0.375rem 0.5rem; border-bottom: 1px solid var(--app-borda); }
    .bloqueio {
      margin: 0 0 0.75rem;
      padding: 0.5rem 0.75rem;
      border-radius: 0.5rem;
      background: color-mix(in srgb, var(--app-vermelho) 14%, transparent);
      color: #ff9b98;
    }
    .linha { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; margin-top: 1rem; }
  `,
})
export class AssinaturaDetalhe {

  private readonly service = inject(PacoteService);
  private readonly dialog = inject(MatDialog);
  private readonly aviso = inject(MatSnackBar);
  private readonly id = inject<number>(MAT_DIALOG_DATA);

  protected readonly podeEditar = inject(AuthService).podeEditar('PACOTES');
  protected readonly detalhe = signal<DetalheDaAssinatura | null>(null);
  protected readonly erro = signal<string | null>(null);
  protected readonly salvando = signal(false);
  /** Qual painel esta aberto no rodape. */
  protected readonly painel = signal<'reajuste' | 'cancelamento' | null>(null);

  protected readonly novoPreco = new FormControl<number | null>(null, [Validators.required, Validators.min(0.01)]);
  protected readonly perdoarDivida = new FormControl(false, { nonNullable: true });

  /** Quem ja foi embora ainda pode pagar o que ficou devendo. */
  protected readonly devendo = computed(() =>
    this.detalhe()?.mensalidades.some((m) => m.status === 'PENDENTE') ?? false);

  constructor() {
    this.service.detalhar(this.id).subscribe({
      next: (d) => this.detalhe.set(d),
      error: (falha: HttpErrorResponse) => this.erro.set(mensagemDeErro(falha, 'Não consegui abrir o pacote.')),
    });
  }

  protected receber(mensalidade: Mensalidade): void {
    const dados: DadosDaBaixa = {
      titulo: 'Receber mensalidade de ' + this.detalhe()!.assinatura.clienteNome,
      valor: mensalidade.valor,
      vencimento: mensalidade.vencimento,
      enviar: (baixa) => this.service.receber(this.id, mensalidade.id, baixa),
    };
    this.dialog.open(QuitarForm, { data: dados, autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((atualizado?: DetalheDaAssinatura) => {
        if (atualizado) {
          this.detalhe.set(atualizado);
          this.avisar('Mensalidade recebida');
        }
      });
  }

  protected reajustar(): void {
    if (this.novoPreco.invalid) {
      this.novoPreco.markAsTouched();
      return;
    }
    this.enviar(this.service.reajustar(this.id, Number(this.novoPreco.value)), 'Preço reajustado');
  }

  protected cancelar(): void {
    this.enviar(this.service.cancelar(this.id, this.perdoarDivida.value), 'Pacote cancelado');
  }

  private enviar(chamada: ReturnType<PacoteService['reajustar']>, mensagem: string): void {
    this.salvando.set(true);
    this.erro.set(null);
    chamada.subscribe({
      next: (d) => {
        this.detalhe.set(d);
        this.painel.set(null);
        this.salvando.set(false);
        this.avisar(mensagem);
      },
      error: (falha: HttpErrorResponse) => {
        this.salvando.set(false);
        this.erro.set(mensagemDeErro(falha, 'Não consegui salvar.'));
      },
    });
  }

  private avisar(texto: string): void {
    this.aviso.open(texto, 'Fechar', { duration: 3000 });
  }
}
