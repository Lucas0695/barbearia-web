import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import { PacoteService, Plano, ServicoDoPlano } from '../../core/api/pacote.service';
import { ServicoService } from '../../core/api/servico.service';
import { mensagemDeErro } from '../../core/util/erro';
import { mostrarPendencias } from '../../core/util/pendencias';
import { MascaraDinheiro } from '../../core/util/mascara-dinheiro';

/** Cadastro do plano. Mudar aqui vale para as proximas vendas e mensalidades. */
@Component({
  selector: 'app-plano-form',
  imports: [
    ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule,
    MatCheckboxModule, MatSelectModule,
    MascaraDinheiro,
  ],
  template: `
    <h2 mat-dialog-title>{{ plano ? 'Editar plano' : 'Novo plano' }}</h2>

    <mat-dialog-content>
      <form [formGroup]="formulario" class="formulario">
        <mat-form-field appearance="outline">
          <mat-label>Nome</mat-label>
          <input matInput formControlName="nome" placeholder="Corte ilimitado" />
          <mat-error>Informe o nome</mat-error>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Descrição</mat-label>
          <input matInput formControlName="descricao" />
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Serviços que o pacote cobre</mat-label>
          <mat-select formControlName="servicoIds" multiple>
            @for (servico of servicos(); track servico.id) {
              <mat-option [value]="servico.id">{{ servico.nome }}</mat-option>
            }
          </mat-select>
          <mat-error>Escolha pelo menos um serviço</mat-error>
        </mat-form-field>

        <div class="par">
          <mat-form-field appearance="outline" floatLabel="always">
            <mat-label>Mensalidade</mat-label>
            <span matTextPrefix>R$&nbsp;</span>
            <input matInput appDinheiro formControlName="preco" />
            <mat-error>Informe o valor</mat-error>
          </mat-form-field>

          @if (!formulario.controls.ilimitado.value) {
            <mat-form-field appearance="outline">
              <mat-label>Usos por mês</mat-label>
              <input matInput type="number" min="1" formControlName="usosPorMes" />
              <mat-error>Pelo menos 1</mat-error>
            </mat-form-field>
          }
        </div>

        <mat-checkbox formControlName="ilimitado">Ilimitado</mat-checkbox>

        @if (plano) {
          <p class="aviso-do-formulario">
            Quem já assina continua pagando o preço que contratou. Para reajustar, abra o
            pacote do cliente.
          </p>
        }
      </form>
    </mat-dialog-content>

    @if (erro()) {
      <p class="erro-do-formulario" role="alert">{{ erro() }}</p>
    }

    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close [disabled]="salvando()">Cancelar</button>
      <button mat-flat-button (click)="salvar()" [disabled]="salvando()">Salvar</button>
    </mat-dialog-actions>
  `,
})
export class PlanoForm {

  private readonly service = inject(PacoteService);
  private readonly dialog = inject(MatDialogRef<PlanoForm>);

  protected readonly plano = inject<Plano | null>(MAT_DIALOG_DATA);
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly servicos = signal<ServicoDoPlano[]>(this.plano?.servicos ?? []);

  protected readonly formulario = inject(FormBuilder).nonNullable.group({
    nome: [this.plano?.nome ?? '', [Validators.required, Validators.maxLength(120)]],
    descricao: [this.plano?.descricao ?? ''],
    servicoIds: [this.plano?.servicos.map((s) => s.id) ?? [], Validators.required],
    preco: [this.plano?.preco ?? null as number | null, [Validators.required, Validators.min(0.01)]],
    usosPorMes: [this.plano?.usosPorMes ?? 4, [Validators.required, Validators.min(1)]],
    ilimitado: [this.plano !== null && this.plano.usosPorMes === null],
  });

  constructor() {
    inject(ServicoService).listar().subscribe({
      next: (ativos) => {
        // Servico desativado que o plano ja cobre continua na lista, senao sumiria ao salvar.
        const antigos = (this.plano?.servicos ?? []).filter((s) => !ativos.some((a) => a.id === s.id));
        this.servicos.set([...ativos, ...antigos]);
      },
    });
  }

  protected salvar(): void {
    const valores = this.formulario.getRawValue();
    const usosInvalidos = !valores.ilimitado && this.formulario.controls.usosPorMes.invalid;
    const c = this.formulario.controls;
    if (c.nome.invalid || c.servicoIds.invalid || c.preco.invalid || usosInvalidos) {
      mostrarPendencias(this.formulario);
      return;
    }

    this.salvando.set(true);
    this.erro.set(null);

    this.service.salvarPlano(this.plano?.id ?? null, {
      nome: valores.nome.trim(),
      descricao: valores.descricao.trim() || null,
      preco: Number(valores.preco),
      usosPorMes: valores.ilimitado ? null : Number(valores.usosPorMes),
      servicoIds: valores.servicoIds,
    }).subscribe({
      next: (salvo) => this.dialog.close(salvo),
      error: (falha: HttpErrorResponse) => {
        this.salvando.set(false);
        this.erro.set(mensagemDeErro(falha, 'Não consegui salvar o plano.'));
      },
    });
  }
}
