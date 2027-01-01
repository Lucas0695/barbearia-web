import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';

import { AuthService } from '../../core/auth/auth.service';
import { ServicoService } from '../../core/api/servico.service';
import { Servico } from '../../core/models/api.models';
import { ServicoForm } from './servico-form';

@Component({
  selector: 'app-servicos',
  imports: [
    CurrencyPipe, MatCardModule, MatTableModule, MatButtonModule, MatIconModule,
    MatProgressBarModule, MatSlideToggleModule, MatTooltipModule, MatDialogModule,
  ],
  templateUrl: './servicos.html',
  styleUrl: './servicos.scss',
})
export class Servicos {

  private readonly service = inject(ServicoService);
  private readonly dialog = inject(MatDialog);
  private readonly aviso = inject(MatSnackBar);
  private readonly auth = inject(AuthService);

  protected readonly colunas = ['nome', 'descricao', 'preco', 'duracao', 'situacao', 'acoes'];
  protected readonly servicos = signal<Servico[]>([]);
  protected readonly carregando = signal(false);
  protected readonly incluirInativos = signal(false);

  protected readonly podeEditar = this.auth.podeEditar('SERVICOS');

  constructor() {
    this.carregar();
  }

  protected carregar(): void {
    this.carregando.set(true);

    this.service.listar(this.incluirInativos()).subscribe({
      next: (lista) => {
        this.servicos.set(lista);
        this.carregando.set(false);
      },
      error: () => this.carregando.set(false),
    });
  }

  protected alternarInativos(mostrar: boolean): void {
    this.incluirInativos.set(mostrar);
    this.carregar();
  }

  protected abrirFormulario(servico: Servico | null): void {
    this.dialog.open(ServicoForm, { data: servico, autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((salvo?: Servico) => {
        if (salvo) {
          this.aviso.open(servico ? 'Serviço atualizado' : 'Serviço cadastrado', 'Fechar', { duration: 3000 });
          this.carregar();
        }
      });
  }

  /** Exclusao logica: o servico some da lista mas as vendas antigas continuam validas. */
  protected inativar(servico: Servico): void {
    this.service.inativar(servico.id).subscribe({
      next: () => {
        this.aviso.open(servico.nome + ' foi desativado', 'Fechar', { duration: 3000 });
        this.carregar();
      },
    });
  }

  protected reativar(servico: Servico): void {
    this.service.reativar(servico.id).subscribe({
      next: () => {
        this.aviso.open(servico.nome + ' foi reativado', 'Fechar', { duration: 3000 });
        this.carregar();
      },
    });
  }
}
