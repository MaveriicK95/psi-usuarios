import { Routes } from '@angular/router';
import { confirmarSalida } from '../comun/cambios';
import { MiEspacio } from './mi-espacio';
import { Responder } from './responder';

export const routes: Routes = [
  { path: '', title: 'Mi espacio', component: MiEspacio, pathMatch: 'full' },
  {
    path: 'cuestionarios/:id',
    title: 'Cuestionario',
    component: Responder,
    canDeactivate: [confirmarSalida],
  },
];
