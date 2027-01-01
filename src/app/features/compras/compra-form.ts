import { Component, computed, inject, signal } from '@angular/core';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { provideDataBrasileira } from '../../core/i18n/data-pt-br';
import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';

import { CompraRequest, CompraService } from '../../core/api/compra.service';
import { PessoaService } from '../../core/api/pessoa.service';
import { ProdutoService } from '../../core/api/produto.service';
import { ErroApi, FormaPagamento, Pessoa, Produto } from '../../core/models/api.models';
import { paraDataIso } from '../../core/util/data';
import { mostrarPendencias } from '../../core/util/pendencias';
import { MascaraDinheiro } from '../../core/util/mascara-dinheiro';
import { RotuloPipe } from '../../core/util/rotulo';

const FORMAS: FormaPagamento[] = ['DINHEIRO', 'PIX', 'DEBITO', 'CREDITO', 'OUTRO'];

/**
 * Lancamento da compra.
 *
 * Os totais na tela sao previa para o operador conferir contra a nota - quem calcula e
 * grava e o backend, inclusive o rateio do frete. Mandar total daqui seria confiar no
 * navegador para dizer quanto a barbearia gastou.
 */
@Component({
  selector: 'app-compra-form',
  providers: [provideDataBrasileira()],
  imports: [
    CurrencyPipe, ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule,
    MatSelectModule, MatButtonModule, MatIconModule, MatDatepickerModule, MatTooltipModule,
    MatSlideToggleModule,
    MascaraDinheiro,
    RotuloPipe,
  ],
  templateUrl: './compra-form.html',
  styleUrl: './compra-form.scss',
})
export class CompraForm {

  private readonly fb = inject(FormBuilder);
  private readonly service = inject(CompraService);
  private readonly pessoaService = inject(PessoaService);
  private readonly produtoService = inject(ProdutoService);
  private readonly dialog = inject(MatDialogRef<CompraForm>);

  protected readonly fornecedores = signal<Pessoa[]>([]);
  protected readonly produtos = signal<Produto[]>([]);
  protected readonly salvando = signal(false);
  protected readonly erroDaApi = signal<string | null>(null);
  protected readonly formas = FORMAS;

  /** Recalculado a cada digito para a previa acompanhar o que esta sendo digitado. */
  protected readonly valores = signal({ produtos: 0, frete: 0, desconto: 0, total: 0 });

  protected readonly formulario = this.fb.nonNullable.group({
    fornecedorId: [null as number | null, [Validators.required]],
    numeroDocumento: [''],
    dataCompra: [new Date()],
    formaPagamento: ['PIX' as FormaPagamento, [Validators.required]],
    aPrazo: [false],
    parcelas: [1, [Validators.required, Validators.min(1), Validators.max(24)]],
    primeiroVencimento: [daquiA30Dias(), [Validators.required]],
    frete: [0],
    desconto: [0],
    observacoes: [''],
    itens: this.fb.array([this.novoItem()]),
  });

  protected get itens(): FormArray {
    return this.formulario.controls.itens;
  }

  protected readonly semFornecedor = computed(() => this.fornecedores().length === 0);

  constructor() {
    this.pessoaService.fornecedoresAtivos()
      .subscribe({ next: (lista) => this.fornecedores.set(lista) });
    this.produtoService.listar()
      .subscribe({ next: (lista) => this.produtos.set(lista) });

    this.formulario.valueChanges.subscribe(() => this.recalcular());

    // Desligados na compra a vista, para um valor invalido escondido nao travar o salvar.
    const { aPrazo, parcelas, primeiroVencimento } = this.formulario.controls;
    parcelas.disable();
    primeiroVencimento.disable();
    aPrazo.valueChanges.subscribe((ligado) => {
      parcelas[ligado ? 'enable' : 'disable']();
      primeiroVencimento[ligado ? 'enable' : 'disable']();
    });
    this.recalcular();
  }

  protected adicionarItem(): void {
    this.itens.push(this.novoItem());
  }

  protected removerItem(indice: number): void {
    if (this.itens.length > 1) {
      this.itens.removeAt(indice);
    }
  }

  /**
   * Ao escolher o produto, o campo de custo ja vem com o ultimo custo conhecido - na
   * maioria das compras o preco nao mudou, e quando mudou e so digitar por cima.
   */
  protected aoEscolherProduto(indice: number, produtoId: number): void {
    const produto = this.produtos().find((p) => p.id === produtoId);
    const grupo = this.itens.at(indice);

    if (produto && !grupo.get('custoUnitario')?.value) {
      grupo.get('custoUnitario')?.setValue(Number(produto.precoCusto) || null);
    }
  }

  protected estoqueAtual(indice: number): number | null {
    const produtoId = this.itens.at(indice).get('produtoId')?.value;
    return this.produtos().find((p) => p.id === produtoId)?.estoque ?? null;
  }

  protected subtotal(indice: number): number {
    const grupo = this.itens.at(indice).value;
    return (Number(grupo.quantidade) || 0) * (Number(grupo.custoUnitario) || 0);
  }

  protected salvar(): void {
    if (this.formulario.invalid) {
      mostrarPendencias(this.formulario);
      return;
    }

    this.salvando.set(true);
    this.erroDaApi.set(null);
    const valores = this.formulario.getRawValue();

    const corpo: CompraRequest = {
      fornecedorId: valores.fornecedorId!,
      numeroDocumento: valores.numeroDocumento?.trim() || null,
      dataCompra: valores.dataCompra ? paraDataIso(valores.dataCompra) : null,
      frete: Number(valores.frete) || 0,
      desconto: Number(valores.desconto) || 0,
      formaPagamento: valores.formaPagamento,
      parcelas: valores.aPrazo ? Number(valores.parcelas) : 1,
      primeiroVencimento: valores.aPrazo && valores.primeiroVencimento
        ? paraDataIso(valores.primeiroVencimento) : null,
      observacoes: valores.observacoes?.trim() || null,
      itens: valores.itens.map((item: Record<string, unknown>) => ({
        produtoId: Number(item['produtoId']),
        quantidade: Number(item['quantidade']),
        custoUnitario: Number(item['custoUnitario']),
      })),
    };

    this.service.criar(corpo).subscribe({
      next: (salva) => this.dialog.close(salva),
      error: (erro: HttpErrorResponse) => {
        this.salvando.set(false);
        // Fornecedor inativo, produto inativo, desconto maior que a compra: tudo isso se
        // corrige aqui dentro, entao a mensagem fica no dialogo, nao num toast.
        if (erro.status === 400 || erro.status === 404 || erro.status === 409) {
          this.erroDaApi.set((erro.error as ErroApi)?.mensagem ?? 'Não consegui lançar a compra.');
        }
      },
    });
  }

  /** Previa. Os centavos que sobram da divisao vao para a ultima, no backend. */
  protected valorDaParcela(): number {
    const parcelas = Number(this.formulario.controls.parcelas.value) || 1;
    return Math.floor(Math.round(this.valores().total * 100) / parcelas) / 100;
  }

  private novoItem() {
    return this.fb.nonNullable.group({
      produtoId: [null as number | null, [Validators.required]],
      quantidade: [1, [Validators.required, Validators.min(1), Validators.max(9999)]],
      custoUnitario: [null as number | null, [Validators.required, Validators.min(0)]],
    });
  }

  private recalcular(): void {
    const produtos = this.itens.controls.reduce((soma, _grupo, i) => soma + this.subtotal(i), 0);
    const frete = Number(this.formulario.controls.frete.value) || 0;
    const desconto = Number(this.formulario.controls.desconto.value) || 0;

    this.valores.set({ produtos, frete, desconto, total: produtos + frete - desconto });
  }
}

function daquiA30Dias(): Date {
  const data = new Date();
  data.setDate(data.getDate() + 30);
  return data;
}
