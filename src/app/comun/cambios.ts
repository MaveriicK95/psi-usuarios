import { DestroyRef, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { CanDeactivateFn } from '@angular/router';
import { Observable, map, of } from 'rxjs';
import { Confirmar, Pregunta } from './confirmar';

/** Pantalla en la que se puede escribir algo y salir sin guardarlo. */
export interface ConCambios {
  hayCambios(): boolean;
}

/** Pregunta antes de perder algo escrito sin guardar. */
export function descartarCambios(pantalla: ConCambios, dialogo: MatDialog): Observable<boolean> {
  if (!pantalla.hayCambios()) return of(true);
  return dialogo
    .open<Confirmar, Pregunta, boolean>(Confirmar, {
      data: {
        titulo: 'Hay cambios sin guardar',
        texto: 'Si continúas, perderás lo que has escrito.',
        accion: 'Descartar',
      },
    })
    .afterClosed()
    .pipe(map(Boolean));
}

/** Para ir a otra pantalla. */
export const confirmarSalida: CanDeactivateFn<ConCambios> = (pantalla) =>
  descartarCambios(pantalla, inject(MatDialog));

/** Para cerrar o recargar la pestana: ahi solo se puede mostrar el aviso del navegador. */
export function avisarAlCerrar(pantalla: ConCambios): void {
  const avisar = (evento: Event) => {
    if (pantalla.hayCambios()) evento.preventDefault();
  };
  window.addEventListener('beforeunload', avisar);
  inject(DestroyRef).onDestroy(() => window.removeEventListener('beforeunload', avisar));
}
