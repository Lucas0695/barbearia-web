import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { provideDataBrasileira } from '../../core/i18n/data-pt-br';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';

import { Pessoa, ErroApi } from '../../core/models/api.models';
import { PessoaService } from '../../core/api/pessoa.service';
import { Conta, ContaRequest, ContaService, TipoConta } from '../../core/api/conta.service';
import { paraDataIso } from '../../core/util/data';
import { mostrarPendencias } from '../../core/util/pendencias';
import { MascaraDinheiro } from '../../core/util/mascara-dinheiro';

/** Categorias sugeridas. E texto livre - cada barbearia organiza do seu jeito. */
const CATEGORIAS = [
  'ALUGUEL', 'ENERGIA', 'AGUA', 'INTERNET', 'SALARIO',
  'FORNECEDOR', 'IMPOSTO', 'MARKETING', 'OUTROS',
];

@Component({
  selector: 'app-conta-form',
  providers: [provideDataBrasileira()],
  imports: [
    ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule,
    MatButtonModule, MatSelectModule, MatDatepickerModule, MatButtonToggleModule,
    MatAutocompleteModule,
    MascaraDinheiro, CurrencyPipe,
  ],
  templateUrl: './conta-form.html',
  styles: `
    .campos {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      padding-top: 0.5rem;
      min-width: min(28rem, 82vw);
    }

    .lado-a-lado {
      display: flex;
      gap: 0.75rem;

      mat-form-field {
        flex: 1;
      }
    }

    .previa {
      margin: 0;
      padding: 0.5rem 0.75rem;
      border-radius: 0.5rem;
      background: var(--mat-sys-surface-container-high);
      font-size: 0.8125rem;
    }

    .erro {
      margin: 0;
      color: var(--mat-sys-error);
      font-size: 0.875rem;
    }
  `,
})
export class ContaForm {

  private readonly fb = inject(FormBuilder);
  private readonly service = inject(ContaService);
  private readonly pessoaService = inject(PessoaService);
  private readonly dialog = inject(MatDialogRef<ContaForm>);

  protected readonly conta = inject<Conta | null>(MAT_DIALOG_DATA);
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly clientes = signal<Pessoa[]>([]);
  protected readonly categorias = CATEGORIAS;

  protected readonly formulario = this.fb.nonNullable.group({
    tipo: [this.conta?.tipo ?? 'PAGAR' as TipoConta, Validators.required],
    descricao: [this.conta?.descricao ?? '', [Validators.required, Validators.maxLength(200)]],
    categoria: [this.conta?.categoria ?? ''],
    valor: [this.conta?.valor ?? 0, [Validators.required, Validators.min(0.01)]],
    dataVencimento: [
      this.conta ? new Date(this.conta.dataVencimento + 'T00:00:00') : new Date(),
      Validators.required,
    ],
    pessoaId: [this.conta?.pessoaId ?? null as number | null],
    observacoes: [this.conta?.observacoes ?? ''],
    parcelas: [1, [Validators.min(1), Validators.max(120)]],
  });

  private readonly parcelasEscolhidas = toSignal(this.formulario.controls.parcelas.valueChanges, {
    initialValue: this.formulario.controls.parcelas.value,
  });

  private readonly valorEscolhido = toSignal(this.formulario.controls.valor.valueChanges, {
    initialValue: this.formulario.controls.valor.value,
  });

  /** Deixa claro que "parcelas" cria N contas do MESMO valor, e nao divide o total. */
  protected readonly previaDeParcelas = computed(() => {
    const n = Number(this.parcelasEscolhidas() ?? 1);
    if (this.conta || n <= 1) {
      return null;
    }
    const valor = Number(this.valorEscolhido() ?? 0);
    return { quantidade: n, valor, total: valor * n };
  });

  protected readonly tipoEhPagar = computed(
    () => this.formulario.controls.tipo.value === 'PAGAR');

  constructor() {
    this.pessoaService.listar({ tipo: 'CLIENTE', tamanho: 500 })
      .subscribe({ next: (p) => this.clientes.set(p.conteudo) });
  }

  protected salvar(): void {
    if (this.formulario.invalid) {
      mostrarPendencias(this.formulario);
      return;
    }

    this.salvando.set(true);
    this.erro.set(null);

    const valores = this.formulario.getRawValue();
    const corpo: ContaRequest = {
      tipo: valores.tipo,
      descricao: valores.descricao.trim(),
      categoria: valores.categoria.trim() || null,
      valor: Number(valores.valor),
      dataVencimento: paraDataIso(valores.dataVencimento),
      pessoaId: valores.pessoaId,
      observacoes: valores.observacoes.trim() || null,
    };

    // Parcelas so na criacao: editar uma conta nao gera novas.
    if (!this.conta && Number(valores.parcelas) > 1) {
      corpo.parcelas = Number(valores.parcelas);
    }

    // criar devolve uma lista (pode gerar parcelas); atualizar devolve uma conta so.
    const requisicao = this.conta
      ? this.service.atualizar(this.conta.id, corpo).pipe(map((c) => [c]))
      : this.service.criar(corpo);

    requisicao.subscribe({
      next: (salvas) => this.dialog.close(salvas),
      error: (falha: HttpErrorResponse) => {
        this.salvando.set(false);
        const corpoDoErro = falha.error as ErroApi | null;
        this.erro.set(corpoDoErro?.mensagem ?? 'Não consegui salvar a conta.');
      },
    });
  }
}
