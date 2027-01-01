import { Directive, ElementRef, forwardRef, inject } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/** As colunas de dinheiro sao NUMERIC(10,2): ate 99.999.999,99. */
const MAXIMO_DE_DIGITOS = 10;

const FORMATO = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Campo de dinheiro, com os centavos entrando pela direita: 3, 35, 350, 3500 vira 35,00.
 * `<input matInput formControlName="preco" appDinheiro />`
 *
 * O formulario continua guardando number (ou null, vazio); o texto com virgula e so da tela.
 * O campo nao pode ser type="number", que nao aceita "1.234,56".
 */
@Directive({
  selector: 'input[appDinheiro]',
  host: {
    inputmode: 'numeric',
    autocomplete: 'off',
    '(input)': 'aoDigitar($event)',
    '(click)': 'aoClicar()',
    '(blur)': 'aoSair()',
  },
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => MascaraDinheiro), multi: true }],
})
export class MascaraDinheiro implements ControlValueAccessor {

  private readonly campo = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private valor: number | null = null;
  private avisarMudanca: (valor: number | null) => void = () => undefined;
  protected aoSair: () => void = () => undefined;

  writeValue(valor: number | string | null): void {
    this.valor = valor === null || valor === undefined || valor === '' ? null : Number(valor);
    this.mostrar();
  }

  registerOnChange(avisar: (valor: number | null) => void): void {
    this.avisarMudanca = avisar;
  }

  registerOnTouched(avisar: () => void): void {
    this.aoSair = avisar;
  }

  setDisabledState(desabilitado: boolean): void {
    this.campo.disabled = desabilitado;
  }

  protected aoDigitar(evento: Event): void {
    const digitos = this.campo.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, MAXIMO_DE_DIGITOS);
    const apagando = (evento as InputEvent).inputType?.startsWith('delete') ?? false;

    // Apagar em cima do 0,00 esvazia o campo; senao nunca daria para deixa-lo em branco.
    const esvaziou = digitos === '' || (apagando && Number(digitos) === 0 && this.valor === 0);
    this.valor = esvaziou ? null : Number(digitos) / 100;

    this.mostrar();
    this.cursorNoFim();
    this.avisarMudanca(this.valor);
  }

  /** Quem toca no meio do numero digitaria no lugar errado. Selecao (duplo toque) fica como esta. */
  protected aoClicar(): void {
    if (this.campo.selectionStart === this.campo.selectionEnd) {
      this.cursorNoFim();
    }
  }

  private mostrar(): void {
    this.campo.value = this.valor === null ? '' : FORMATO.format(this.valor);
  }

  private cursorNoFim(): void {
    const fim = this.campo.value.length;
    this.campo.setSelectionRange(fim, fim);
  }
}
