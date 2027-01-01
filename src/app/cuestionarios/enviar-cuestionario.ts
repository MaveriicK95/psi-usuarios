import { Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatRadioModule } from '@angular/material/radio';
import { RouterLink } from '@angular/router';
import { mensajeDeError } from '../comun/usuarios-api';
import { Cuestionario, CuestionariosApi } from './cuestionarios-api';

/** Si se ha enviado, se cierra diciendo si se ha podido avisar al paciente. */
@Component({
  selector: 'usr-enviar-cuestionario',
  imports: [MatButtonModule, MatDialogModule, MatRadioModule, ReactiveFormsModule, RouterLink],
  template: `
    <h2 mat-dialog-title>Enviar cuestionario</h2>
    <mat-dialog-content>
      <p>Lo encontrará al entrar en su espacio. Le avisaremos por correo, sin decir cuál es.</p>
      @if (error()) {
        <p class="aviso" role="alert">{{ error() }}</p>
      }
      <mat-radio-group aria-label="Cuestionario" [formControl]="elegido">
        @for (cuestionario of cuestionarios(); track cuestionario.id) {
          <mat-radio-button
            [value]="cuestionario.id"
            [disabled]="pendientes.includes(cuestionario.id)"
          >
            {{ cuestionario.nombre }}
            @if (pendientes.includes(cuestionario.id)) {
              (pendiente de contestar)
            }
          </mat-radio-button>
        }
      </mat-radio-group>
      <p><a routerLink="/pacientes/cuestionarios" mat-dialog-close>Ver o crear cuestionarios</a></p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button matButton type="button" mat-dialog-close>Cancelar</button>
      <button
        matButton="filled"
        type="button"
        [disabled]="ocupado() || !elegido.value"
        (click)="enviar()"
      >
        Enviar
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    mat-radio-group {
      display: grid;
      overflow-wrap: anywhere;
    }
    a {
      color: var(--psi-link, #066b5c);
    }
    .aviso {
      color: var(--mat-sys-error);
    }
  `,
})
export class EnviarCuestionario {
  private readonly api = inject(CuestionariosApi);
  private readonly dialogo = inject<MatDialogRef<EnviarCuestionario, boolean>>(MatDialogRef);
  private readonly datos = inject<{ paciente: string; pendientes: number[] }>(MAT_DIALOG_DATA);

  /** Ya los tiene sin contestar. */
  protected readonly pendientes = this.datos.pendientes;
  protected readonly cuestionarios = signal<Cuestionario[]>([]);
  protected readonly elegido = new FormControl<number | null>(null);
  protected readonly ocupado = signal(false);
  protected readonly error = signal('');

  constructor() {
    this.api.lista().subscribe({
      next: (lista) => this.cuestionarios.set(lista),
      error: (error) => this.error.set(mensajeDeError(error)),
    });
  }

  protected enviar(): void {
    this.ocupado.set(true);
    this.error.set('');
    this.api.enviar(this.datos.paciente, this.elegido.value!).subscribe({
      next: (avisado) => this.dialogo.close(avisado),
      error: (error) => {
        this.error.set(mensajeDeError(error));
        this.ocupado.set(false);
      },
    });
  }
}
