import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatToolbarModule } from '@angular/material/toolbar';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';

import { AuthService } from '../core/auth/auth.service';
import { CodigoTela } from '../core/models/api.models';
import { AlterarLoginForm } from './alterar-login-form';
import { AlterarSenhaForm } from './alterar-senha-form';

interface ItemDeMenu {
  rota: string;
  titulo: string;
  icone: string;
  tela: CodigoTela;
  /** Falso enquanto a tela nao existe (Fase 9B). Aparece no menu, mas desabilitada. */
  pronta: boolean;
}

/** Ordem do menu. Cada item so aparece se o /me liberou a tela correspondente. */
const MENU: ItemDeMenu[] = [
  { rota: '/clientes', titulo: 'Clientes', icone: 'people', tela: 'CLIENTES', pronta: true },
  { rota: '/fornecedores', titulo: 'Fornecedores', icone: 'local_shipping', tela: 'FORNECEDORES', pronta: true },
  { rota: '/servicos', titulo: 'Servicos', icone: 'content_cut', tela: 'SERVICOS', pronta: true },
  { rota: '/profissionais', titulo: 'Profissionais', icone: 'badge', tela: 'PROFISSIONAIS', pronta: true },
  { rota: '/produtos', titulo: 'Produtos', icone: 'inventory_2', tela: 'PRODUTOS', pronta: true },
  { rota: '/agenda', titulo: 'Agenda', icone: 'event', tela: 'AGENDA', pronta: true },
  { rota: '/vendas', titulo: 'Vendas', icone: 'point_of_sale', tela: 'VENDAS', pronta: true },
  { rota: '/pacotes', titulo: 'Pacotes', icone: 'card_membership', tela: 'PACOTES', pronta: true },
  { rota: '/caixa', titulo: 'Caixa', icone: 'payments', tela: 'CAIXA', pronta: true },
  { rota: '/compras', titulo: 'Compras', icone: 'add_shopping_cart', tela: 'COMPRAS', pronta: true },
  { rota: '/financeiro', titulo: 'Financeiro', icone: 'account_balance_wallet', tela: 'FINANCEIRO', pronta: true },
  { rota: '/relatorios', titulo: 'Relatorios', icone: 'bar_chart', tela: 'RELATORIOS', pronta: true },
  { rota: '/lembretes', titulo: 'Lembretes', icone: 'chat', tela: 'LEMBRETES', pronta: true },
  { rota: '/configuracoes', titulo: 'Configuracoes', icone: 'settings', tela: 'CONFIGURACOES', pronta: true },
];

/** O que o balcao mais usa, em ordem. Na barra de baixo do celular entram os 3 primeiros liberados. */
const MAIS_USADAS: CodigoTela[] = ['AGENDA', 'VENDAS', 'CLIENTES', 'CAIXA', 'FINANCEIRO'];

/**
 * Casca do sistema: barra superior, menu lateral e o conteudo.
 *
 * O menu e montado a partir das telas que o /me devolveu - nao ha lista fixa por
 * papel. Quem so tem CLIENTES ve um item so.
 */
@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet, RouterLink, RouterLinkActive, MatToolbarModule, MatSidenavModule,
    MatListModule, MatIconModule, MatButtonModule, MatMenuModule, MatDialogModule,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {

  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly aviso = inject(MatSnackBar);
  private readonly breakpoints = inject(BreakpointObserver);

  /** No celular o menu vira gaveta sobreposta; no desktop fica fixo ao lado. */
  protected readonly telaPequena = toSignal(
    this.breakpoints.observe(Breakpoints.Handset).pipe(map((r) => r.matches)),
    { initialValue: false },
  );

  // Comeca fechada: no desktop o [opened] ignora isso e o menu fica fixo; no celular,
  // abrir por cima do conteudo logo na entrada esconde justamente o painel do dia.
  protected readonly gavetaAberta = signal(false);
  protected readonly perfil = this.auth.perfil;

  protected readonly itens = computed(() => {
    // Depende de perfil() para recalcular quando o /me chega.
    this.perfil();
    return MENU.filter((item) => this.auth.podeVisualizar(item.tela));
  });

  protected readonly atalhos = computed(() =>
    MAIS_USADAS.map((tela) => this.itens().find((item) => item.tela === tela))
      .filter((item) => item !== undefined)
      .slice(0, 3));

  /** Usuarios e auditoria nao tem tela propria: quem manda e o papel, igual no backend. */
  protected readonly podeGerenciarUsuarios = computed(() => {
    const papel = this.perfil()?.role;
    return papel === 'ADMIN' || papel === 'MASTER';
  });

  /** So MASTER troca de barbearia - os demais pertencem a uma empresa fixa. */
  protected readonly ehMaster = computed(() => this.perfil()?.role === 'MASTER');

  protected readonly iniciais = computed(() => {
    const nome = this.perfil()?.nome ?? '';
    return nome.trim().charAt(0).toUpperCase() || '?';
  });

  protected alternarGaveta(): void {
    this.gavetaAberta.update((aberta) => !aberta);
  }

  /** No celular, clicar num item fecha a gaveta - senao ela cobre o conteudo. */
  protected aoNavegar(): void {
    if (this.telaPequena()) {
      this.gavetaAberta.set(false);
    }
  }

  protected alterarLogin(): void {
    this.dialog.open(AlterarLoginForm, { autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((novo?: string) => {
        if (novo) {
          this.aviso.open('Pronto. Da proxima vez, entre com ' + novo, 'Fechar', { duration: 6000 });
        }
      });
  }

  protected alterarSenha(): void {
    this.dialog.open(AlterarSenhaForm, { autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((trocou?: boolean) => {
        if (trocou) {
          this.aviso.open('Senha alterada', 'Fechar', { duration: 4000 });
        }
      });
  }

  protected sair(): void {
    this.auth.sair();
  }
}
