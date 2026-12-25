import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatRadioModule } from '@angular/material/radio';
import { catchError, debounceTime, of, startWith, switchMap, tap } from 'rxjs';
import { mensajeDeError } from '../comun/usuarios-api';
import { Paciente, PacientesApi } from './pacientes-api';

/** Se cierra con `true` si se ha cambiado. */
@Component({
  selector: 'usr-elegir-terapeuta',
  imports: [
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatRadioModule,
    ReactiveFormsModule,
  ],
  template: `
    <h2 mat-dialog-title>
      {{ paciente.terapeuta ? 'Cambiar terapeuta' : 'Asignar terapeuta' }}
    </h2>
    <mat-dialog-content>
      @if (paciente.esTerapeuta) {
        <p>Al cambiarlo dejarás de ver este paciente y su historia.</p>
      }
      @if (error()) {
        <p class="aviso" role="alert">{{ error() }}</p>
      }
      <mat-form-field subscriptSizing="dynamic">
        <mat-label>Buscar profesional de Medicina</mat-label>
        <input matInput [formControl]="buscar" maxlength="100" autocomplete="off" />
      </mat-form-field>
      <mat-radio-group aria-label="Terapeuta" [formControl]="elegido">
        @for (medico of medicos(); track medico.id) {
          @if (medico.id !== paciente.terapeuta?.id) {
            <mat-radio-button [value]="medico.id"
              >{{ medico.nombre }} {{ medico.apellido1 }} {{ medico.apellido2 }}</mat-radio-button
            >
          }
        } @empty {
          <p>Nadie coincide.</p>
        }
      </mat-radio-group>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button matButton type="button" mat-dialog-close>Cancelar</button>
      <button
        matButton="filled"
        type="button"
        [disabled]="ocupado() || !elegido.value"
        (click)="guardar()"
      >
        Guardar
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    mat-form-field {
      display: block;
      width: 360px;
      max-width: 100%;
      margin: 8px 0;
    }
    mat-radio-group {
      display: grid;
      /* Los botones ocupan mas de lo que se ve: sin esto sale una barra de desplazamiento. */
      padding-bottom: 8px;
    }
    p {
      max-width: 360px;
    }
    .aviso {
      color: var(--mat-sys-error);
    }
  `,
})
export class ElegirTerapeuta {
  private readonly api = inject(PacientesApi);
  private readonly dialogo = inject<MatDialogRef<ElegirTerapeuta, boolean>>(MatDialogRef);
  protected readonly paciente = inject<Paciente>(MAT_DIALOG_DATA);

  protected readonly ocupado = signal(false);
  protected readonly error = signal('');
  protected readonly elegido = new FormControl('', { nonNullable: true });
  protected readonly buscar = new FormControl('', { nonNullable: true });
  protected readonly medicos = toSignal(
    this.buscar.valueChanges.pipe(
      debounceTime(300),
      startWith(''),
      // Lo elegido puede no estar en la nueva lista: no se guarda a alguien que no se ve.
      tap(() => this.elegido.reset()),
      switchMap((texto) =>
        this.api.medicos(texto.trim()).pipe(
          catchError((error) => {
            this.error.set(mensajeDeError(error));
            return of([]);
          }),
        ),
      ),
    ),
  );

  protected guardar(): void {
    this.ocupado.set(true);
    this.error.set('');
    this.api.cambiarTerapeuta(this.paciente.id, this.elegido.value).subscribe({
      next: () => this.dialogo.close(true),
      error: (error) => {
        this.error.set(mensajeDeError(error));
        this.ocupado.set(false);
      },
    });
  }
}
