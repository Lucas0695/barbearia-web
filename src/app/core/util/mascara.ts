import { Directive, ElementRef, Injector, inject, input } from '@angular/core';
import { AbstractControl, NG_VALIDATORS, NgControl, ValidationErrors, Validator } from '@angular/forms';

export type TipoDeMascara = 'telefone' | 'documento' | 'cnpj';

/** Quantidades de digitos que formam um valor completo. A ultima e o limite do campo. */
const TAMANHOS: Record<TipoDeMascara, number[]> = {
  telefone: [10, 11],
  documento: [11, 14],
  cnpj: [14],
};

function soDigitos(texto: string | null | undefined): string {
  return (texto ?? '').replace(/\D/g, '');
}

/** Numero colado ou vindo do banco com o 55 do Brasil na frente: aqui so interessa DDD + numero. */
function semCodigoDoPais(digitos: string): string {
  return digitos.length >= 12 && digitos.length <= 13 && digitos.startsWith('55') ? digitos.slice(2) : digitos;
}

/** Poe cada separador so quando existe digito depois dele; senao o apagar ficaria preso nele. */
function encaixar(digitos: string, molde: string): string {
  let saida = '';
  let i = 0;
  for (const caractere of molde) {
    if (i >= digitos.length) {
      break;
    }
    saida += caractere === '0' ? digitos[i++] : caractere;
  }
  return saida + digitos.slice(i);
}

/** Aplica a mascara, inclusive em valor incompleto. Nao corta o que passa do tamanho. */
export function mascarar(tipo: TipoDeMascara, valor: string | null | undefined): string {
  let digitos = soDigitos(valor);
  if (tipo === 'telefone') {
    digitos = semCodigoDoPais(digitos);
    return encaixar(digitos, digitos.length > 10 ? '(00) 00000-0000' : '(00) 0000-0000');
  }
  return encaixar(digitos, tipo === 'documento' && digitos.length <= 11 ? '000.000.000-00' : '00.000.000/0000-00');
}

/**
 * Mascara de digitacao, que tambem recusa o valor incompleto:
 * `<input matInput formControlName="telefone" appMascara="telefone" />`.
 *
 * O formulario fica com o texto mascarado; quem guarda so os numeros e o backend.
 */
@Directive({
  selector: 'input[appMascara]',
  host: { '(focus)': 'lembrar()', '(input)': 'aplicar()', inputmode: 'numeric' },
  providers: [{ provide: NG_VALIDATORS, useExisting: Mascara, multi: true }],
})
export class Mascara implements Validator {

  readonly appMascara = input.required<TipoDeMascara>();

  private readonly campo = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  // Pego na hora do uso: o NgControl injeta os validadores, e este e um deles.
  private readonly injetor = inject(Injector);
  private digitosAntes = 0;

  validate(controle: AbstractControl): ValidationErrors | null {
    const quantidade = soDigitos(controle.value).length;
    return quantidade === 0 || TAMANHOS[this.appMascara()].includes(quantidade) ? null : { incompleto: true };
  }

  protected lembrar(): void {
    this.digitosAntes = soDigitos(this.campo.value).length;
  }

  protected aplicar(): void {
    const tipo = this.appMascara();
    const digitado = this.campo.value;
    const cursor = this.campo.selectionStart ?? digitado.length;
    const digitosAteOCursor = soDigitos(digitado.slice(0, cursor)).length;

    let digitos = soDigitos(digitado);
    // So tira o 55 do que foi colado. Digitando, um numero a mais no DDD 55 (RS) perderia o DDD.
    if (tipo === 'telefone' && digitos.length - this.digitosAntes > 1) {
      digitos = semCodigoDoPais(digitos);
    }
    digitos = digitos.slice(0, TAMANHOS[tipo].at(-1));
    this.digitosAntes = digitos.length;

    const mascarado = mascarar(tipo, digitos);
    this.campo.value = mascarado;
    this.injetor.get(NgControl).control?.setValue(mascarado);

    // Sem isto, corrigir um numero no meio jogaria o cursor para o fim.
    const posicao = cursor === digitado.length ? mascarado.length : posicaoDoDigito(mascarado, digitosAteOCursor);
    this.campo.setSelectionRange(posicao, posicao);
  }
}

function posicaoDoDigito(texto: string, quantidade: number): number {
  let vistos = 0;
  for (let i = 0; i < texto.length; i++) {
    if (vistos === quantidade) {
      return i;
    }
    if (/\d/.test(texto[i])) {
      vistos++;
    }
  }
  return texto.length;
}
