import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { AuthService } from '../../core/auth/auth.service';
import { ProdutoService } from '../../core/api/produto.service';
import { Produto } from '../../core/models/api.models';
import { MovimentacaoForm } from './movimentacao-form';
import { ProdutoForm } from './produto-form';

@Component({
  selector: 'app-produtos',
  imports: [
    CurrencyPipe, ReactiveFormsModule, MatCardModule, MatTableModule, MatButtonModule,
    MatIconModule, MatFormFieldModule, MatInputModule, MatProgressBarModule,
    MatSlideToggleModule, MatTooltipModule, MatDialogModule,
  ],
  templateUrl: './produtos.html',
  styleUrl: './produtos.scss',
})
export class Produtos {

  private readonly service = inject(ProdutoService);
  private readonly dialog = inject(MatDialog);
  private readonly aviso = inject(MatSnackBar);
  private readonly auth = inject(AuthService);

  protected readonly colunas = ['nome', 'precoVenda', 'precoCusto', 'margem', 'estoque', 'situacao', 'acoes'];
  protected readonly produtos = signal<Produto[]>([]);
  protected readonly carregando = signal(false);
  protected readonly incluirInativos = signal(false);
  protected readonly soEstoqueBaixo = signal(false);

  protected readonly busca = new FormControl('', { nonNullable: true });
  protected readonly podeEditar = this.auth.podeEditar('PRODUTOS');

  constructor() {
    this.busca.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe(() => this.carregar());

    this.carregar();
  }

  protected carregar(): void {
    this.carregando.set(true);

    this.service.listar({
      busca: this.busca.value.trim() || undefined,
      incluirInativos: this.incluirInativos(),
      estoqueBaixo: this.soEstoqueBaixo(),
    }).subscribe({
      next: (lista) => {
        this.produtos.set(lista);
        this.carregando.set(false);
      },
      error: () => this.carregando.set(false),
    });
  }

  protected alternarInativos(mostrar: boolean): void {
    this.incluirInativos.set(mostrar);
    this.carregar();
  }

  /** Lista de reposicao: o que esta no estoque minimo ou abaixo dele. */
  protected alternarEstoqueBaixo(so: boolean): void {
    this.soEstoqueBaixo.set(so);
    this.carregar();
  }

  protected abrirFormulario(produto: Produto | null): void {
    this.dialog.open(ProdutoForm, { data: produto, autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((salvo?: Produto) => {
        if (salvo) {
          this.aviso.open(produto ? 'Produto atualizado' : 'Produto cadastrado', 'Fechar', { duration: 3000 });
          this.carregar();
        }
      });
  }

  /** Unico caminho para mexer em estoque e custo - o cadastro nao altera esses campos. */
  protected abrirMovimentacao(produto: Produto): void {
    this.dialog.open(MovimentacaoForm, { data: produto, autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((lancada?: unknown) => {
        if (lancada) {
          this.aviso.open('Estoque atualizado', 'Fechar', { duration: 3000 });
          this.carregar();
        }
      });
  }

  protected inativar(produto: Produto): void {
    this.service.inativar(produto.id).subscribe({
      next: () => {
        this.aviso.open(produto.nome + ' foi desativado', 'Fechar', { duration: 3000 });
        this.carregar();
      },
    });
  }

  protected reativar(produto: Produto): void {
    this.service.reativar(produto.id).subscribe({
      next: () => {
        this.aviso.open(produto.nome + ' foi reativado', 'Fechar', { duration: 3000 });
        this.carregar();
      },
    });
  }
}
