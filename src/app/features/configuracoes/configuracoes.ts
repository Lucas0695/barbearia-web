import { Component, inject, signal } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatTabsModule } from '@angular/material/tabs';

import { ProfissionalService } from '../../core/api/profissional.service';
import { Profissional } from '../../core/models/api.models';
import { Folgas } from './folgas';
import { Funcionamento } from './funcionamento';
import { Taxas } from './taxas';

/** Regras da barbearia: quando abre, quem esta de folga e quanto a maquininha desconta. */
@Component({
  selector: 'app-configuracoes',
  imports: [MatCardModule, MatTabsModule, Funcionamento, Folgas, Taxas],
  template: `
    <mat-card>
      <mat-card-header>
        <mat-card-title>Configurações</mat-card-title>
      </mat-card-header>
      <mat-card-content>
        <mat-tab-group>
          <mat-tab label="Horário de funcionamento">
            <app-funcionamento [profissionais]="profissionais()" />
          </mat-tab>
          <mat-tab label="Folgas e feriados">
            <app-folgas [profissionais]="profissionais()" />
          </mat-tab>
          <mat-tab label="Taxas da maquininha">
            <app-taxas />
          </mat-tab>
        </mat-tab-group>
      </mat-card-content>
    </mat-card>
  `,
})
export class Configuracoes {

  protected readonly profissionais = signal<Profissional[]>([]);

  constructor() {
    inject(ProfissionalService).listar().subscribe({ next: (lista) => this.profissionais.set(lista) });
  }
}
