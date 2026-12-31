import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { AuthService } from '../../core/auth/auth.service';
import { PessoaService } from '../../core/api/pessoa.service';
import { PapelDePessoa, Pessoa } from '../../core/models/api.models';
import { formatarTelefone } from '../../core/util/telefone';
import { DadosDoFormularioDePessoa, PessoaForm } from './pessoa-form';

/**
 * Uma tela so, usada como "Clientes" e como "Fornecedores".
 *
 * As duas fazem exatamente a mesma coisa com o mesmo registro - no banco e uma tabela
 * unica com dois papeis - entao duplicar o componente so criaria dois lugares para
 * corrigir o mesmo bug. O papel vem do `data` da rota.
 */
@Component({
  selector: 'app-pessoas',
  imports: [
    ReactiveFormsModule, MatCardModule, MatTableModule, MatButtonModule, MatIconModule,
    MatFormFieldModule, MatInputModule, MatPaginatorModule, MatProgressBarModule,
    MatSlideToggleModule, MatTooltipModule, MatDialogModule,
  ],
  templateUrl: './pessoas.html',
  styleUrl: './pessoas.scss',
})
export class Pessoas {

  private readonly service = inject(PessoaService);
  private readonly dialog = inject(MatDialog);
  private readonly aviso = inject(MatSnackBar);
  private readonly auth = inject(AuthService);
  private readonly rota = inject(ActivatedRoute);

  protected readonly papel: PapelDePessoa = this.rota.snapshot.data['papel'] ?? 'CLIENTE';
  protected readonly ehFornecedor = this.papel === 'FORNECEDOR';

  protected readonly titulo = this.ehFornecedor ? 'Fornecedores' : 'Clientes';
  protected readonly rotuloDoNovo = this.ehFornecedor ? 'Novo fornecedor' : 'Novo cliente';
  protected readonly nomeNoSingular = this.ehFornecedor ? 'Fornecedor' : 'Cliente';

  protected readonly colunas = this.ehFornecedor
    ? ['nome', 'documento', 'telefone', 'email', 'situacao', 'acoes']
    : ['nome', 'telefone', 'email', 'situacao', 'acoes'];

  protected readonly pessoas = signal<Pessoa[]>([]);
  protected readonly total = signal(0);
  protected readonly pagina = signal(0);
  protected readonly tamanho = signal(20);
  protected readonly carregando = signal(false);
  protected readonly incluirInativos = signal(false);

  protected readonly busca = new FormControl('', { nonNullable: true });

  /** Sem permissao de edicao, a tela vira somente leitura - o backend tambem barra. */
  protected readonly podeEditar = this.auth.podeEditar(this.ehFornecedor ? 'FORNECEDORES' : 'CLIENTES');

  constructor() {
    // Espera o usuario parar de digitar antes de consultar a API.
    this.busca.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe(() => {
        this.pagina.set(0);
        this.carregar();
      });

    this.carregar();

    // O atalho "Novo cliente" do painel inicial chega como ?novo=1 e ja abre o formulario.
    if (this.rota.snapshot.queryParamMap.get('novo') && this.podeEditar) {
      this.abrirFormulario(null);
    }
  }

  protected carregar(): void {
    this.carregando.set(true);

    this.service.listar({
      tipo: this.papel,
      busca: this.busca.value.trim() || undefined,
      incluirInativos: this.incluirInativos(),
      pagina: this.pagina(),
      tamanho: this.tamanho(),
    }).subscribe({
      next: (resultado) => {
        this.pessoas.set(resultado.conteudo);
        this.total.set(resultado.totalItens);
        this.carregando.set(false);
      },
      error: () => this.carregando.set(false),
    });
  }

  protected mudarPagina(evento: PageEvent): void {
    this.pagina.set(evento.pageIndex);
    this.tamanho.set(evento.pageSize);
    this.carregar();
  }

  protected alternarInativos(mostrar: boolean): void {
    this.incluirInativos.set(mostrar);
    this.pagina.set(0);
    this.carregar();
  }

  protected abrirFormulario(pessoa: Pessoa | null): void {
    const dados: DadosDoFormularioDePessoa = { pessoa, papel: this.papel };

    this.dialog.open(PessoaForm, { data: dados, autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((salva?: Pessoa) => {
        if (salva) {
          this.aviso.open(
            this.nomeNoSingular + (pessoa ? ' atualizado' : ' cadastrado'), 'Fechar', { duration: 3000 });
          this.carregar();
        }
      });
  }

  /** Nada e apagado: o DELETE do backend so marca a pessoa como inativa. */
  protected inativar(pessoa: Pessoa): void {
    this.service.inativar(pessoa.id).subscribe({
      next: () => {
        this.aviso.open(pessoa.nome + ' foi desativado', 'Fechar', { duration: 3000 });
        this.carregar();
      },
    });
  }

  protected reativar(pessoa: Pessoa): void {
    this.service.reativar(pessoa.id).subscribe({
      next: () => {
        this.aviso.open(pessoa.nome + ' foi reativado', 'Fechar', { duration: 3000 });
        this.carregar();
      },
    });
  }

  /** Quem tem os dois papeis ganha uma etiqueta, para nao parecer cadastro duplicado. */
  protected outroPapel(pessoa: Pessoa): string | null {
    if (this.ehFornecedor) {
      return pessoa.ehCliente ? 'tambem cliente' : null;
    }
    return pessoa.ehFornecedor ? 'tambem fornecedor' : null;
  }

  protected readonly formatarTelefone = formatarTelefone;
}
