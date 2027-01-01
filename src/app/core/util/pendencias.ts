import { AbstractControl } from '@angular/forms';

/**
 * Marca os campos que faltam e rola ate o primeiro. Em formulario alto, so marcar deixava o
 * campo vermelho fora da tela, e parecia que o botao de salvar nao funcionava.
 */
export function mostrarPendencias(formulario: AbstractControl): void {
  formulario.markAllAsTouched();

  // Espera o Angular desenhar os erros.
  setTimeout(() => {
    const onde = [...document.querySelectorAll('mat-dialog-container')].at(-1) ?? document;
    onde.querySelector('.mat-form-field-invalid, .erro, .erro-do-formulario')
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, 50);
}
