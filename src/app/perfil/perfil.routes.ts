import { Routes } from '@angular/router';
import { confirmarSalida } from '../comun/cambios';
import { Perfil } from './perfil';

/** Aparte de la gestion de usuarios, porque la ve cualquiera que haya iniciado sesion. */
export const routes: Routes = [
  { path: '', title: 'Mi perfil', component: Perfil, canDeactivate: [confirmarSalida] },
];
