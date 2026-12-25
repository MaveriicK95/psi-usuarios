import { MatPaginatorIntl } from '@angular/material/paginator';
import { Routes } from '@angular/router';
import { confirmarSalida } from '../comun/cambios';
import { PaginadorEs } from '../comun/paginador-es';
import { Historia } from './historia';
import { ListadoPacientes } from './listado-pacientes';

export const routes: Routes = [
  {
    path: '',
    providers: [{ provide: MatPaginatorIntl, useClass: PaginadorEs }],
    children: [
      { path: '', title: 'Pacientes', component: ListadoPacientes, pathMatch: 'full' },
      {
        path: ':id',
        title: 'Historia',
        component: Historia,
        canDeactivate: [confirmarSalida],
      },
    ],
  },
];
