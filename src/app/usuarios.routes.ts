import { MatPaginatorIntl } from '@angular/material/paginator';
import { Routes } from '@angular/router';
import { Alta } from './alta/alta';
import { PaginadorEs } from './comun/paginador-es';
import { Ficha } from './ficha/ficha';
import { Listado } from './listado/listado';
import { Tipos } from './tipos/tipos';

/** Lo que carga psi. Los enlaces son relativos: psi decide de que ruta cuelga. */
export const routes: Routes = [
  {
    path: '',
    providers: [{ provide: MatPaginatorIntl, useClass: PaginadorEs }],
    children: [
      { path: '', component: Listado, pathMatch: 'full' },
      { path: 'nuevo', component: Alta },
      { path: 'tipos', component: Tipos },
      { path: ':id', component: Ficha },
    ],
  },
];
