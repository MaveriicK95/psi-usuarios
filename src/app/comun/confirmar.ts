import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';

export interface Pregunta {
  titulo: string;
  texto: string;
  accion: string;
}

/** Se cierra con `true` solo si se confirma. */
@Component({
  selector: 'usr-confirmar',
  imports: [MatButtonModule, MatDialogModule],
  template: `
    <h2 mat-dialog-title>{{ pregunta.titulo }}</h2>
    <mat-dialog-content>{{ pregunta.texto }}</mat-dialog-content>
    <mat-dialog-actions align="end">
      <button matButton type="button" mat-dialog-close>Cancelar</button>
      <button matButton="filled" type="button" [mat-dialog-close]="true">
        {{ pregunta.accion }}
      </button>
    </mat-dialog-actions>
  `,
})
export class Confirmar {
  protected readonly pregunta = inject<Pregunta>(MAT_DIALOG_DATA);
}
