import { Routes } from '@angular/router';

import {
  guardaDeGestaoDeUsuarios, guardaDeLogin, guardaDeTela,
} from './core/auth/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/login/login').then((m) => m.Login),
  },
  {
    path: '',
    canActivate: [guardaDeLogin],
    loadComponent: () => import('./layout/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inicio' },
      {
        path: 'inicio',
        loadComponent: () => import('./features/inicio/inicio').then((m) => m.Inicio),
      },
      {
        // Clientes e Fornecedores sao a mesma tela: a diferenca e o papel, que vem daqui.
        path: 'clientes',
        canActivate: [guardaDeTela('CLIENTES')],
        data: { papel: 'CLIENTE' },
        loadComponent: () => import('./features/pessoas/pessoas').then((m) => m.Pessoas),
      },
      {
        path: 'fornecedores',
        canActivate: [guardaDeTela('FORNECEDORES')],
        data: { papel: 'FORNECEDOR' },
        loadComponent: () => import('./features/pessoas/pessoas').then((m) => m.Pessoas),
      },
      {
        path: 'compras',
        canActivate: [guardaDeTela('COMPRAS')],
        loadComponent: () => import('./features/compras/compras').then((m) => m.Compras),
      },
      {
        path: 'servicos',
        canActivate: [guardaDeTela('SERVICOS')],
        loadComponent: () => import('./features/servicos/servicos').then((m) => m.Servicos),
      },
      {
        path: 'produtos',
        canActivate: [guardaDeTela('PRODUTOS')],
        loadComponent: () => import('./features/produtos/produtos').then((m) => m.Produtos),
      },
      {
        path: 'profissionais',
        canActivate: [guardaDeTela('PROFISSIONAIS')],
        loadComponent: () =>
          import('./features/profissionais/profissionais').then((m) => m.Profissionais),
      },
      {
        path: 'agenda',
        canActivate: [guardaDeTela('AGENDA')],
        loadComponent: () => import('./features/agenda/agenda').then((m) => m.Agenda),
      },
      {
        path: 'vendas',
        canActivate: [guardaDeTela('VENDAS')],
        loadComponent: () => import('./features/vendas/vendas').then((m) => m.Vendas),
      },
      {
        path: 'pacotes',
        canActivate: [guardaDeTela('PACOTES')],
        loadComponent: () => import('./features/pacotes/pacotes').then((m) => m.Pacotes),
      },
      {
        path: 'caixa',
        canActivate: [guardaDeTela('CAIXA')],
        loadComponent: () => import('./features/caixa/caixa').then((m) => m.CaixaTela),
      },
      {
        path: 'configuracoes',
        canActivate: [guardaDeTela('CONFIGURACOES')],
        loadComponent: () =>
          import('./features/configuracoes/configuracoes').then((m) => m.Configuracoes),
      },
      {
        path: 'relatorios',
        canActivate: [guardaDeTela('RELATORIOS')],
        loadComponent: () => import('./features/relatorios/relatorios').then((m) => m.Relatorios),
      },
      {
        path: 'financeiro',
        canActivate: [guardaDeTela('FINANCEIRO')],
        loadComponent: () => import('./features/financeiro/financeiro').then((m) => m.Financeiro),
      },
      {
        path: 'lembretes',
        canActivate: [guardaDeTela('LEMBRETES')],
        loadComponent: () => import('./features/lembretes/lembretes').then((m) => m.Lembretes),
      },
      {
        path: 'empresas',
        loadComponent: () =>
          import('./features/empresas/escolher-empresa').then((m) => m.EscolherEmpresa),
      },
      {
        path: 'auditoria',
        canActivate: [guardaDeGestaoDeUsuarios],
        loadComponent: () => import('./features/auditoria/auditoria').then((m) => m.Auditoria),
      },
      {
        path: 'usuarios',
        canActivate: [guardaDeGestaoDeUsuarios],
        loadComponent: () => import('./features/usuarios/usuarios').then((m) => m.Usuarios),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
