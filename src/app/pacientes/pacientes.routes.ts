import { MatPaginatorIntl } from '@angular/material/paginator';
import { Routes } from '@angular/router';
import { confirmarSalida } from '../comun/cambios';
import { PaginadorEs } from '../comun/paginador-es';
import { EditarCuestionario } from '../cuestionarios/editar-cuestionario';
import { ListadoCuestionarios } from '../cuestionarios/listado-cuestionarios';
import { FichaPaciente } from './ficha-paciente';
import { ListadoPacientes } from './listado-pacientes';

export const routes: Routes = [
  {
    path: '',
    providers: [{ provide: MatPaginatorIntl, useClass: PaginadorEs }],
    children: [
      { path: '', title: 'Pacientes', component: ListadoPacientes, pathMatch: 'full' },
      // Antes que el id de un paciente.
      { path: 'cuestionarios', title: 'Cuestionarios', component: ListadoCuestionarios },
      {
        path: 'cuestionarios/:id',
        title: 'Cuestionario',
        component: EditarCuestionario,
        canDeactivate: [confirmarSalida],
      },
      {
        path: ':id',
        title: 'Paciente',
        component: FichaPaciente,
        canDeactivate: [confirmarSalida],
      },
    ],
  },
];
