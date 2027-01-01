import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { Respuestas } from './cuestionarios-api';

@Component({
  selector: 'usr-ver-respuestas',
  imports: [DatePipe, MatButtonModule, MatDialogModule],
  template: `
    <h2 mat-dialog-title>{{ envio.nombre }}</h2>
    <mat-dialog-content>
      <p>
        <strong>{{ envio.puntuacion }} de {{ envio.maximo }}</strong>
        @if (envio.rango) {
          ({{ envio.rango }})
        }
        · Contestado el {{ envio.contestado | date: 'dd/MM/yyyy HH:mm' }}
      </p>
      <p>{{ datos.instrucciones }}</p>
      <ol>
        @for (r of datos.respuestas; track $index) {
          <li [class.alerta]="r.alerta">
            {{ r.pregunta }}
            <div>
              <strong>{{ r.respuesta }}</strong> ({{ r.puntos }})
              @if (r.alerta) {
                · Conviene revisarlo cuanto antes
              }
            </div>
          </li>
        }
      </ol>
      @if (envio.rango) {
        <p class="nota">La puntuación orienta, pero no es un diagnóstico.</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button matButton="filled" type="button" mat-dialog-close>Cerrar</button>
    </mat-dialog-actions>
  `,
  styles: `
    h2,
    li {
      overflow-wrap: anywhere;
    }
    ol {
      padding-left: 24px;
    }
    li {
      padding: 8px;
      color: var(--mat-sys-on-surface);
    }
    .alerta {
      border-radius: 8px;
      background: var(--psi-aviso-fondo);
      color: var(--psi-aviso);
    }
    .nota {
      font: var(--mat-sys-body-small);
    }
  `,
})
export class VerRespuestas {
  protected readonly datos = inject<Respuestas>(MAT_DIALOG_DATA);
  protected readonly envio = this.datos.cuestionario;
}
