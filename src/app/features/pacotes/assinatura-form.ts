import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { provideDataBrasileira } from '../../core/i18n/data-pt-br';

import { PacoteService, Plano } from '../../core/api/pacote.service';
import { PessoaService } from '../../core/api/pessoa.service';
import { FormaPagamento, Pessoa } from '../../core/models/api.models';
import { paraDataIso } from '../../core/util/data';
import { mensagemDeErro } from '../../core/util/erro';
import { mostrarPendencias } from '../../core/util/pendencias';
import { RotuloPipe } from '../../core/util/rotulo';

/** Vende um pacote para um cliente, ja recebendo (ou nao) a primeira mensalidade. */
@Component({
  selector: 'app-assinatura-form',
  providers: [provideDataBrasileira()],
  imports: [
    CurrencyPipe, ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule,
    MatButtonModule, MatCheckboxModule, MatSelectModule, MatDatepickerModule,
    RotuloPipe,
  ],
  template: `
    <h2 mat-dialog-title>Vender pacote</h2>

    <mat-dialog-content>
      <form [formGroup]="formulario" class="formulario">
        <mat-form-field appearance="outline">
          <mat-label>Cliente</mat-label>
          <mat-select formControlName="clienteId">
            @for (cliente of clientes(); track cliente.id) {
              <mat-option [value]="cliente.id">{{ cliente.nome }}</mat-option>
            }
          </mat-select>
          <mat-error>Escolha o cliente</mat-error>
        </mat-form-field>

        <div class="par">
          <mat-form-field appearance="outline">
            <mat-label>Plano</mat-label>
            <mat-select formControlName="planoId">
              @for (plano of planos(); track plano.id) {
                <mat-option [value]="plano.id">{{ plano.nome }}</mat-option>
              }
            </mat-select>
            <mat-error>Escolha o plano</mat-error>
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Começa em</mat-label>
            <input matInput [matDatepicker]="seletor" formControlName="dataInicio" />
            <mat-datepicker-toggle matIconSuffix [for]="seletor" />
            <mat-datepicker #seletor />
          </mat-form-field>
        </div>

        @if (plano(); as p) {
          <p class="aviso-do-formulario">
            <strong>{{ p.preco | currency: 'BRL' }}</strong> por mês,
            {{ p.usosPorMes === null ? 'uso ilimitado' : p.usosPorMes + ' uso(s) por mês' }}.
            As proximas mensalidades vencem sempre nesse mesmo dia.
          </p>
        }

        <mat-form-field appearance="outline">
          <mat-label>Observações</mat-label>
          <input matInput formControlName="observacoes" />
        </mat-form-field>

        <mat-checkbox formControlName="receberAgora">Receber a primeira mensalidade agora</mat-checkbox>

        @if (formulario.controls.receberAgora.value) {
          <mat-form-field appearance="outline">
            <mat-label>Forma de pagamento</mat-label>
            <mat-select formControlName="formaPagamento">
              @for (forma of formas; track forma) {
                <mat-option [value]="forma">{{ forma | rotulo }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        }
      </form>
    </mat-dialog-content>

    @if (erro()) {
      <p class="erro-do-formulario" role="alert">{{ erro() }}</p>
    }

    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close [disabled]="salvando()">Cancelar</button>
      <button mat-flat-button (click)="salvar()" [disabled]="salvando()">Vender</button>
    </mat-dialog-actions>
  `,
})
export class AssinaturaForm {

  private readonly service = inject(PacoteService);
  private readonly dialog = inject(MatDialogRef<AssinaturaForm>);

  protected readonly formas: FormaPagamento[] = ['DINHEIRO', 'PIX', 'DEBITO', 'CREDITO', 'OUTRO'];
  protected readonly clientes = signal<Pessoa[]>([]);
  protected readonly planos = signal<Plano[]>([]);
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected readonly formulario = inject(FormBuilder).nonNullable.group({
    clienteId: [null as number | null, Validators.required],
    planoId: [null as number | null, Validators.required],
    dataInicio: [new Date(), Validators.required],
    observacoes: [''],
    receberAgora: [true],
    formaPagamento: ['PIX' as FormaPagamento],
  });

  private readonly planoId = toSignal(this.formulario.controls.planoId.valueChanges, { initialValue: null });
  protected readonly plano = computed(() => this.planos().find((p) => p.id === this.planoId()) ?? null);

  constructor() {
    inject(PessoaService).listar({ tipo: 'CLIENTE', tamanho: 500 })
      .subscribe({ next: (p) => this.clientes.set(p.conteudo) });
    this.service.listarPlanos().subscribe({ next: (lista) => this.planos.set(lista) });
  }

  protected salvar(): void {
    if (this.formulario.invalid) {
      mostrarPendencias(this.formulario);
      return;
    }

    this.salvando.set(true);
    this.erro.set(null);

    const valores = this.formulario.getRawValue();
    this.service.assinar({
      clienteId: valores.clienteId!,
      planoId: valores.planoId!,
      dataInicio: paraDataIso(valores.dataInicio),
      observacoes: valores.observacoes.trim() || null,
      pagamento: valores.receberAgora ? { formaPagamento: valores.formaPagamento } : null,
    }).subscribe({
      next: (salvo) => this.dialog.close(salvo),
      error: (falha: HttpErrorResponse) => {
        this.salvando.set(false);
        this.erro.set(mensagemDeErro(falha, 'Não consegui vender o pacote.'));
      },
    });
  }
}
