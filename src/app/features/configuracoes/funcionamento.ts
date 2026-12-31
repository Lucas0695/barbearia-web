import { Component, inject, input, signal } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';

import { AuthService } from '../../core/auth/auth.service';
import { ConfiguracaoService, HorarioDoDia } from '../../core/api/configuracao.service';
import { Profissional } from '../../core/models/api.models';
import { mensagemDeErro } from '../../core/util/erro';

const DIAS = ['Segunda', 'Terca', 'Quarta', 'Quinta', 'Sexta', 'Sabado', 'Domingo'];

/** Expediente da barbearia e, se for diferente, o de cada profissional. */
@Component({
  selector: 'app-funcionamento',
  imports: [
    ReactiveFormsModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule,
    MatSelectModule,
  ],
  template: `
    <div class="aba">
      <div class="barra">
        <mat-form-field appearance="outline" subscriptSizing="dynamic" floatLabel="always">
          <mat-label>Horario de quem</mat-label>
          <mat-select placeholder="Barbearia" [value]="profissionalId()" (selectionChange)="trocar($event.value)">
            <mat-option [value]="null">Barbearia</mat-option>
            @for (p of profissionais(); track p.id) {
              <mat-option [value]="p.id">{{ p.nome }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
      </div>

      @if (!definido()) {
        <p class="aviso-do-formulario">
          @if (profissionalId() === null) {
            Nenhum horario definido: hoje a agenda aceita marcar a qualquer hora. O que esta abaixo
            e so uma sugestao, e passa a valer quando voce salvar.
          } @else {
            Esse profissional segue o horario da barbearia. Mude e salve abaixo so se o dele for diferente.
          }
        </p>
      }

      <div [formGroup]="formulario">
        <div formArrayName="dias">
          @for (dia of dias.controls; track dia; let i = $index) {
            <div class="dia" [formGroupName]="i">
              <mat-checkbox formControlName="aberto">{{ nomes[i] }}</mat-checkbox>
              @if (dia.get('aberto')?.value) {
                <mat-form-field appearance="outline" subscriptSizing="dynamic">
                  <mat-label>Abre</mat-label>
                  <input matInput type="time" formControlName="abre" />
                </mat-form-field>
                <mat-form-field appearance="outline" subscriptSizing="dynamic">
                  <mat-label>Fecha</mat-label>
                  <input matInput type="time" formControlName="fecha" />
                </mat-form-field>
                <mat-form-field appearance="outline" subscriptSizing="dynamic">
                  <mat-label>Intervalo de</mat-label>
                  <input matInput type="time" formControlName="intervaloInicio" />
                </mat-form-field>
                <mat-form-field appearance="outline" subscriptSizing="dynamic">
                  <mat-label>ate</mat-label>
                  <input matInput type="time" formControlName="intervaloFim" />
                </mat-form-field>
              } @else {
                <span class="fechado">Fechado</span>
              }
            </div>
          }
        </div>
      </div>

      @if (erro()) {
        <p class="erro" role="alert">{{ erro() }}</p>
      }

      @if (podeEditar) {
        <div class="barra">
          <span class="espaco"></span>
          @if (definido()) {
            <button mat-button (click)="remover()" [disabled]="salvando()">
              {{ profissionalId() === null ? 'Deixar a agenda sem limite de horario' : 'Voltar a seguir a barbearia' }}
            </button>
          }
          <button mat-flat-button (click)="salvar()" [disabled]="salvando()">Salvar horario</button>
        </div>
      }
    </div>
  `,
  styles: `
    .aba { padding-top: 1rem; }
    .dia {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
      min-height: 3.5rem;
      padding: 0.375rem 0;
      border-bottom: 1px solid var(--app-borda);
    }
    .dia mat-checkbox { width: 7rem; }
    .dia mat-form-field { width: 7rem; }
    .fechado { color: var(--app-texto-fraco); }
    .erro { color: var(--app-vermelho); }
    .barra { margin-top: 1rem; }
    @media (max-width: 600px) {
      .dia { display: grid; grid-template-columns: 1fr 1fr; padding: 0.5rem 0 0.75rem; }
      .dia mat-checkbox { grid-column: 1 / -1; }
      .dia mat-form-field { width: auto; min-width: 0; }
    }
  `,
})
export class Funcionamento {

  readonly profissionais = input<Profissional[]>([]);

  private readonly fb = inject(FormBuilder);
  private readonly service = inject(ConfiguracaoService);
  private readonly aviso = inject(MatSnackBar);

  protected readonly podeEditar = inject(AuthService).podeEditar('CONFIGURACOES');
  protected readonly nomes = DIAS;
  protected readonly profissionalId = signal<number | null>(null);
  protected readonly definido = signal(true);
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected readonly formulario = this.fb.group({
    dias: this.fb.array<FormGroup>(DIAS.map((_, i) => this.fb.group({
      diaSemana: [i + 1], aberto: [true], abre: [''], fecha: [''], intervaloInicio: [''], intervaloFim: [''],
    }))),
  });

  protected get dias(): FormArray<FormGroup> {
    return this.formulario.controls.dias;
  }

  constructor() {
    if (!this.podeEditar) {
      this.formulario.disable();
    }
    this.carregar();
  }

  protected trocar(id: number | null): void {
    this.profissionalId.set(id);
    this.carregar();
  }

  private carregar(): void {
    const id = this.profissionalId();
    this.erro.set(null);
    this.service.horarios(id).subscribe({
      next: (dias) => {
        // Resposta atrasada de um profissional que ja nao e o escolhido.
        if (id === this.profissionalId()) {
          this.mostrar(dias);
        }
      },
      error: (falha: HttpErrorResponse) => this.erro.set(mensagemDeErro(falha, 'Nao consegui carregar.')),
    });
  }

  private mostrar(dias: HorarioDoDia[]): void {
    this.definido.set(dias.length > 0);
    DIAS.forEach((_, i) => {
      const dia = dias.find((d) => d.diaSemana === i + 1);
      const domingo = i === 6;
      // Dia fechado (ou nada definido) ganha uma sugestao, para nao digitar do zero ao abrir.
      this.dias.at(i).patchValue({
        aberto: dia ? dia.aberto : !domingo,
        abre: dia?.abre?.slice(0, 5) ?? '09:00',
        fecha: dia?.fecha?.slice(0, 5) ?? '19:00',
        intervaloInicio: dia?.intervaloInicio?.slice(0, 5) ?? '',
        intervaloFim: dia?.intervaloFim?.slice(0, 5) ?? '',
      });
    });
  }

  protected salvar(): void {
    const dias: HorarioDoDia[] = this.dias.getRawValue().map((d) => ({
      diaSemana: d['diaSemana'],
      aberto: d['aberto'],
      abre: d['abre'] || null,
      fecha: d['fecha'] || null,
      intervaloInicio: d['intervaloInicio'] || null,
      intervaloFim: d['intervaloFim'] || null,
    }));
    this.salvando.set(true);
    this.erro.set(null);
    this.service.salvarHorarios(this.profissionalId(), dias).subscribe({
      next: (salvos) => {
        this.salvando.set(false);
        this.mostrar(salvos);
        this.aviso.open('Horario salvo', 'Fechar', { duration: 3000 });
      },
      error: (falha: HttpErrorResponse) => this.falhou(falha),
    });
  }

  protected remover(): void {
    this.salvando.set(true);
    this.service.removerHorarios(this.profissionalId()).subscribe({
      next: () => {
        this.salvando.set(false);
        this.carregar();
      },
      error: (falha: HttpErrorResponse) => this.falhou(falha),
    });
  }

  private falhou(falha: HttpErrorResponse): void {
    this.salvando.set(false);
    this.erro.set(mensagemDeErro(falha, 'Nao consegui salvar o horario.'));
  }
}
