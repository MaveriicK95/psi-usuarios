import { Routes } from '@angular/router';
import { Perfil } from './perfil';

/** Aparte de la gestion de usuarios, porque la ve cualquiera que haya iniciado sesion. */
export const routes: Routes = [{ path: '', component: Perfil }];
