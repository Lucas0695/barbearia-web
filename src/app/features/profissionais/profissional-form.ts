import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import { ErroApi, Profissional, Usuario } from '../../core/models/api.models';
import { ProfissionalRequest, ProfissionalService } from '../../core/api/profissional.service';
import { UsuarioService } from '../../core/api/usuario.service';
import { Mascara, mascarar } from '../../core/util/mascara';
import { mostrarPendencias } from '../../core/util/pendencias';

/**
 * Cadastro e edicao de profissional.
 *
 * O vinculo com um usuario e opcional: o barbeiro tem cadastro proprio e nao
 * precisa de login. Quando ele ganha acesso ao sistema, e aqui que se amarra.
 */
@Component({
  selector: 'app-profissional-form',
  imports: [
    ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule,
    MatButtonModule, MatSelectModule, Mascara,
  ],
  template: `
    <h2 mat-dialog-title>{{ profissional ? 'Editar profissional' : 'Novo profissional' }}</h2>

    <mat-dialog-content>
      <form [formGroup]="formulario" class="campos">
        <mat-form-field appearance="outline">
          <mat-label>Nome</mat-label>
          <input matInput formControlName="nome" />
          @if (formulario.controls.nome.touched && formulario.controls.nome.invalid) {
            <mat-error>Informe o nome</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Telefone</mat-label>
          <input matInput formControlName="telefone" appMascara="telefone" placeholder="(44) 99999-8888" />
          <mat-error>Informe o DDD e o número completo</mat-error>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Login no sistema</mat-label>
          <mat-select formControlName="usuarioId">
            <mat-option [value]="null">Sem login</mat-option>
            @for (usuario of usuarios(); track usuario.id) {
              <mat-option [value]="usuario.id">{{ usuario.nome }} ({{ usuario.login }})</mat-option>
            }
          </mat-select>
          <mat-hint>Opcional. Serve para o barbeiro acessar a própria agenda.</mat-hint>
        </mat-form-field>

        <div class="lado-a-lado">
          <mat-form-field appearance="outline">
            <mat-label>Comissão em serviços</mat-label>
            <input matInput type="number" formControlName="comissaoServico" min="0" max="100" step="0.01" />
            <span matTextSuffix>%</span>
            @if (formulario.controls.comissaoServico.invalid) {
              <mat-error>De 0 a 100</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Comissão em produtos</mat-label>
            <input matInput type="number" formControlName="comissaoProduto" min="0" max="100" step="0.01" />
            <span matTextSuffix>%</span>
            @if (formulario.controls.comissaoProduto.invalid) {
              <mat-error>De 0 a 100</mat-error>
            }
          </mat-form-field>
        </div>
        <p class="dica">Vale para as próximas vendas. As já lançadas mantêm o percentual da época.</p>

        @if (erro()) {
          <p class="erro" role="alert">{{ erro() }}</p>
        }
      </form>
    </mat-dialog-content>

    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close [disabled]="salvando()">Cancelar</button>
      <button mat-flat-button (click)="salvar()" [disabled]="salvando()">Salvar</button>
    </mat-dialog-actions>
  `,
  styles: `
    .campos {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      padding-top: 0.5rem;
      min-width: min(26rem, calc(100vw - 6rem));
    }

    .lado-a-lado {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      margin-top: 0.5rem;

      mat-form-field {
        flex: 1 1 10rem;
      }
    }

    .dica {
      margin: 0;
      font-size: 0.8125rem;
      color: var(--mat-sys-on-surface-variant);
    }

    .erro {
      margin: 0.5rem 0 0;
      color: var(--mat-sys-error);
      font-size: 0.875rem;
    }
  `,
})
export class ProfissionalForm {

  private readonly fb = inject(FormBuilder);
  private readonly service = inject(ProfissionalService);
  private readonly usuarioService = inject(UsuarioService);
  private readonly dialog = inject(MatDialogRef<ProfissionalForm>);

  protected readonly profissional = inject<Profissional | null>(MAT_DIALOG_DATA);
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly usuarios = signal<Usuario[]>([]);

  protected readonly formulario = this.fb.nonNullable.group({
    nome: [this.profissional?.nome ?? '', [Validators.required, Validators.maxLength(150)]],
    telefone: [mascarar('telefone', this.profissional?.telefone)],
    usuarioId: [this.profissional?.usuarioId ?? null as number | null],
    comissaoServico: [this.profissional?.comissaoServico ?? 0, [Validators.min(0), Validators.max(100)]],
    comissaoProduto: [this.profissional?.comissaoProduto ?? 0, [Validators.min(0), Validators.max(100)]],
  });

  constructor() {
    // Listar usuarios exige ADMIN ou MASTER; para os demais a lista fica vazia
    // e o campo vira so "Sem login", em vez de quebrar a tela.
    this.usuarioService.listar().subscribe({
      next: (lista) => this.usuarios.set(lista.filter((u) => u.role !== 'MASTER' && u.ativo)),
      error: () => this.usuarios.set([]),
    });
  }

  protected salvar(): void {
    if (this.formulario.invalid) {
      mostrarPendencias(this.formulario);
      return;
    }

    this.salvando.set(true);
    this.erro.set(null);

    const valores = this.formulario.getRawValue();
    const corpo: ProfissionalRequest = {
      nome: valores.nome.trim(),
      telefone: valores.telefone.trim() || null,
      usuarioId: valores.usuarioId,
      // Campo apagado chega nulo; para quem digita, vazio quer dizer "sem comissao".
      comissaoServico: Number(valores.comissaoServico) || 0,
      comissaoProduto: Number(valores.comissaoProduto) || 0,
    };

    const requisicao = this.profissional
      ? this.service.atualizar(this.profissional.id, corpo)
      : this.service.criar(corpo);

    requisicao.subscribe({
      next: (salvo) => this.dialog.close(salvo),
      error: (falha: HttpErrorResponse) => {
        this.salvando.set(false);
        // 409 de nome repetido ou de usuario ja vinculado a outro profissional.
        const corpoDoErro = falha.error as ErroApi | null;
        this.erro.set(corpoDoErro?.mensagem ?? 'Não consegui salvar.');
      },
    });
  }
}
