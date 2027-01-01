import { Component, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { provideDataBrasileira } from '../../core/i18n/data-pt-br';

import { AuthService } from '../../core/auth/auth.service';
import { Bloqueio, ConfiguracaoService } from '../../core/api/configuracao.service';
import { Profissional } from '../../core/models/api.models';
import { paraDataHoraLocal } from '../../core/util/data';
import { mensagemDeErro } from '../../core/util/erro';
import { mostrarPendencias } from '../../core/util/pendencias';

/** Feriado, ferias, dentista: periodos em que nao da para marcar horario. */
@Component({
  selector: 'app-folgas',
  providers: [provideDataBrasileira()],
  imports: [
    DatePipe, ReactiveFormsModule, MatButtonModule, MatCheckboxModule, MatDatepickerModule,
    MatFormFieldModule, MatIconModule, MatInputModule, MatSelectModule, MatTooltipModule,
  ],
  template: `
    <div class="aba">
      @if (podeEditar) {
        <form [formGroup]="formulario" class="nova" (ngSubmit)="salvar()">
          <mat-form-field appearance="outline" subscriptSizing="dynamic" floatLabel="always">
            <mat-label>Quem</mat-label>
            <mat-select placeholder="Barbearia inteira" formControlName="profissionalId">
              <mat-option [value]="null">Barbearia inteira</mat-option>
              @for (p of profissionais(); track p.id) {
                <mat-option [value]="p.id">{{ p.nome }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline" class="data" subscriptSizing="dynamic">
            <mat-label>De</mat-label>
            <input matInput [matDatepicker]="seletorDe" formControlName="de" />
            <mat-datepicker-toggle matIconSuffix [for]="seletorDe" />
            <mat-datepicker #seletorDe />
          </mat-form-field>

          <mat-form-field appearance="outline" class="data" subscriptSizing="dynamic">
            <mat-label>Até</mat-label>
            <input matInput [matDatepicker]="seletorAte" formControlName="ate" />
            <mat-datepicker-toggle matIconSuffix [for]="seletorAte" />
            <mat-datepicker #seletorAte />
          </mat-form-field>

          <mat-checkbox formControlName="diaInteiro">Dia inteiro</mat-checkbox>

          @if (!formulario.controls.diaInteiro.value) {
            <mat-form-field appearance="outline" class="hora" subscriptSizing="dynamic">
              <mat-label>Das</mat-label>
              <input matInput type="time" formControlName="horaDe" />
            </mat-form-field>
            <mat-form-field appearance="outline" class="hora" subscriptSizing="dynamic">
              <mat-label>Às</mat-label>
              <input matInput type="time" formControlName="horaAte" />
            </mat-form-field>
          }

          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Motivo</mat-label>
            <input matInput formControlName="motivo" placeholder="Feriado, férias..." />
          </mat-form-field>

          <button mat-flat-button type="submit" [disabled]="salvando()">Bloquear</button>
        </form>
      }

      @if (erro()) {
        <p class="erro" role="alert">{{ erro() }}</p>
      }
      @if (jaMarcados(); as n) {
        <p class="aviso-do-formulario" role="alert">
          Já existem {{ n }} horário(s) marcado(s) nesse período. Eles continuam na agenda: avise os
          clientes e remarque.
        </p>
      }

      @for (b of bloqueios(); track b.id) {
        <div class="folga">
          <div>
            <strong>{{ b.profissionalNome ?? 'Barbearia inteira' }}</strong>
            {{ b.motivo ? '- ' + b.motivo : '' }}
            <small>{{ b.inicio | date: 'dd/MM/yyyy HH:mm' }} até {{ b.fim | date: 'dd/MM/yyyy HH:mm' }}</small>
          </div>
          @if (podeEditar) {
            <button mat-icon-button (click)="remover(b)" matTooltip="Remover" aria-label="Remover folga">
              <mat-icon>delete</mat-icon>
            </button>
          }
        </div>
      } @empty {
        <p class="vazio">Nenhuma folga marcada daqui para a frente.</p>
      }
    </div>
  `,
  styles: `
    .aba { padding-top: 1rem; }
    .nova { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; margin-bottom: 1rem; }
    .data { width: 10rem; }
    .hora { width: 8rem; }
    .folga {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0.5rem 0;
      border-bottom: 1px solid var(--app-borda);
    }
    small { display: block; color: var(--app-texto-fraco); }
    .erro { color: var(--app-vermelho); }
    @media (max-width: 600px) {
      .nova mat-form-field { flex: 1 1 8rem; min-width: 0; }
      .nova button { flex: 1 1 100%; height: 2.75rem; }
    }
  `,
})
export class Folgas {

  readonly profissionais = input<Profissional[]>([]);

  private readonly service = inject(ConfiguracaoService);
  private readonly aviso = inject(MatSnackBar);

  protected readonly podeEditar = inject(AuthService).podeEditar('CONFIGURACOES');
  protected readonly bloqueios = signal<Bloqueio[]>([]);
  protected readonly jaMarcados = signal(0);
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected readonly formulario = inject(FormBuilder).nonNullable.group({
    profissionalId: [null as number | null],
    de: [new Date(), Validators.required],
    ate: [new Date(), Validators.required],
    diaInteiro: [true],
    horaDe: ['12:00', Validators.required],
    horaAte: ['18:00', Validators.required],
    motivo: [''],
  });

  constructor() {
    this.carregar();
  }

  private carregar(): void {
    this.service.bloqueios().subscribe({ next: (lista) => this.bloqueios.set(lista) });
  }

  protected salvar(): void {
    if (this.formulario.invalid) {
      mostrarPendencias(this.formulario);
      return;
    }

    const v = this.formulario.getRawValue();
    this.salvando.set(true);
    this.erro.set(null);
    this.jaMarcados.set(0);

    this.service.bloquear({
      profissionalId: v.profissionalId,
      inicio: paraDataHoraLocal(v.de, v.diaInteiro ? '00:00' : v.horaDe),
      fim: v.diaInteiro ? paraDataHoraLocal(v.ate, '23:59') : paraDataHoraLocal(v.ate, v.horaAte),
      motivo: v.motivo.trim() || null,
    }).subscribe({
      next: (bloqueio) => {
        this.salvando.set(false);
        this.jaMarcados.set(bloqueio.agendamentosNoPeriodo ?? 0);
        this.formulario.controls.motivo.reset();
        this.aviso.open('Período bloqueado', 'Fechar', { duration: 3000 });
        this.carregar();
      },
      error: (falha: HttpErrorResponse) => {
        this.salvando.set(false);
        this.erro.set(mensagemDeErro(falha, 'Não consegui bloquear.'));
      },
    });
  }

  protected remover(bloqueio: Bloqueio): void {
    this.service.desbloquear(bloqueio.id).subscribe({
      next: () => {
        this.aviso.open('Período liberado', 'Fechar', { duration: 3000 });
        this.carregar();
      },
    });
  }
}
