import { MatPaginatorIntl } from '@angular/material/paginator';
import { Routes } from '@angular/router';
import { Alta } from './alta/alta';
import { confirmarSalida } from './comun/cambios';
import { PaginadorEs } from './comun/paginador-es';
import { Ficha } from './ficha/ficha';
import { Listado } from './listado/listado';

/** Lo que carga psi. Los enlaces son relativos: psi decide de que ruta cuelga. */
export const routes: Routes = [
  {
    path: '',
    providers: [{ provide: MatPaginatorIntl, useClass: PaginadorEs }],
    children: [
      { path: '', title: 'Usuarios', component: Listado, pathMatch: 'full' },
      { path: 'nuevo', title: 'Nuevo usuario', component: Alta, canDeactivate: [confirmarSalida] },
      {
        path: ':id',
        title: 'Ficha de usuario',
        component: Ficha,
        canDeactivate: [confirmarSalida],
      },
    ],
  },
];
