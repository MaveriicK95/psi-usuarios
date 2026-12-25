import { MatPaginatorIntl } from '@angular/material/paginator';
import { Routes } from '@angular/router';
import { PaginadorEs } from '../comun/paginador-es';
import { Historia } from './historia';
import { ListadoPacientes } from './listado-pacientes';

export const routes: Routes = [
  {
    path: '',
    providers: [{ provide: MatPaginatorIntl, useClass: PaginadorEs }],
    children: [
      { path: '', component: ListadoPacientes, pathMatch: 'full' },
      {
        path: ':id',
        component: Historia,
        canDeactivate: [(historia: Historia) => historia.puedeSalir()],
      },
    ],
  },
];
