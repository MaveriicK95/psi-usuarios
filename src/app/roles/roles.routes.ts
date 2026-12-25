import { Routes } from '@angular/router';
import { ListadoRoles } from './listado-roles';

/** Aparte de los usuarios: psi los cuelga juntos de Administracion. */
export const routes: Routes = [{ path: '', title: 'Roles', component: ListadoRoles }];
