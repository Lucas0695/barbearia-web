import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';

import { AuthService } from '../../core/auth/auth.service';
import { CompraService } from '../../core/api/compra.service';
import { Compra, ErroApi } from '../../core/models/api.models';
import { paraDataIso } from '../../core/util/data';
import { CompraForm } from './compra-form';
import { RotuloPipe } from '../../core/util/rotulo';

/**
 * Compras do mes. Lista, e nao tabela, pelo mesmo motivo da agenda: cabe no celular,
 * e cada compra precisa mostrar os itens sem abrir outra tela.
 */
@Component({
  selector: 'app-compras',
  imports: [
    CurrencyPipe, DatePipe, MatCardModule, MatButtonModule, MatIconModule,
    MatProgressBarModule, MatMenuModule, MatTooltipModule, MatDialogModule,
    RotuloPipe,
  ],
  templateUrl: './compras.html',
  styleUrl: './compras.scss',
})
export class Compras {

  private readonly service = inject(CompraService);
  private readonly dialog = inject(MatDialog);
  private readonly aviso = inject(MatSnackBar);
  private readonly auth = inject(AuthService);

  protected readonly compras = signal<Compra[]>([]);
  protected readonly carregando = signal(false);
  protected readonly mes = signal(new Date());
  protected readonly expandida = signal<number | null>(null);

  protected readonly podeEditar = this.auth.podeEditar('COMPRAS');

  /** Canceladas continuam na lista, mas nao entram na conta do mes. */
  protected readonly totalDoMes = computed(() =>
    this.compras()
      .filter((c) => c.status === 'FINALIZADA')
      .reduce((soma, c) => soma + Number(c.valorTotal), 0));

  protected readonly quantidadeValida = computed(() =>
    this.compras().filter((c) => c.status === 'FINALIZADA').length);

  constructor() {
    this.carregar();
  }

  protected carregar(): void {
    this.carregando.set(true);

    this.service.listar({ de: this.primeiroDia(), ate: this.ultimoDia() }).subscribe({
      next: (lista) => {
        this.compras.set(lista);
        this.carregando.set(false);
      },
      error: () => this.carregando.set(false),
    });
  }

  protected mudarMes(meses: number): void {
    const novo = new Date(this.mes());
    novo.setDate(1);
    novo.setMonth(novo.getMonth() + meses);
    this.mes.set(novo);
    this.carregar();
  }

  protected alternarDetalhes(compra: Compra): void {
    this.expandida.update((atual) => (atual === compra.id ? null : compra.id));
  }

  protected abrirFormulario(): void {
    this.dialog.open(CompraForm, { autoFocus: 'first-tabbable', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((salva?: Compra) => {
        if (salva) {
          this.aviso.open('Compra lançada: estoque e conta a pagar atualizados', 'Fechar', { duration: 4000 });
          // A compra pode ser de outro mes (nota que chegou atrasada): vai para o mes dela.
          this.mes.set(new Date(salva.dataCompra + 'T00:00:00'));
          this.carregar();
        }
      });
  }

  protected cancelar(compra: Compra): void {
    this.service.cancelar(compra.id).subscribe({
      next: () => {
        this.aviso.open('Compra estornada: saiu do estoque e a conta foi cancelada', 'Fechar', { duration: 4000 });
        this.carregar();
      },
      // Compra a prazo com parcela ja paga: a API recusa e diz o que fazer.
      error: (falha: HttpErrorResponse) => {
        if (falha.status === 400 || falha.status === 409) {
          const mensagem = (falha.error as ErroApi | null)?.mensagem;
          this.aviso.open(mensagem ?? 'Não consegui estornar a compra.', 'Fechar', { duration: 8000 });
        }
      },
    });
  }

  private primeiroDia(): string {
    const d = new Date(this.mes());
    d.setDate(1);
    return paraDataIso(d);
  }

  private ultimoDia(): string {
    const d = new Date(this.mes());
    d.setMonth(d.getMonth() + 1, 0);
    return paraDataIso(d);
  }
}
