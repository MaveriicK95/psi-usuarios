import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { obligatorio } from '../comun/formularios';
import { GRUPOS, Grupo, TipoUsuario } from '../comun/modelo';
import { UsuariosApi, mensajeDeError } from '../comun/usuarios-api';

/** Alta de un rol o, si recibe uno, cambio de nombre. Se cierra con `true` si se ha guardado. */
@Component({
  selector: 'usr-editar-rol',
  imports: [
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    ReactiveFormsModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ rol ? 'Cambiar nombre' : 'Nuevo rol' }}</h2>
    <form [formGroup]="form" (ngSubmit)="guardar()" novalidate>
      <mat-dialog-content>
        @if (error()) {
          <p class="aviso" role="alert">{{ error() }}</p>
        }
        @if (!rol) {
          <mat-form-field>
            <mat-label>Grupo</mat-label>
            <mat-select formControlName="group">
              @for (grupo of grupos; track grupo.valor) {
                <mat-option [value]="grupo.valor">{{ grupo.texto }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        }
        <mat-form-field>
          <mat-label>Nombre del rol</mat-label>
          <input matInput formControlName="name" maxlength="50" autocomplete="off" required />
          <mat-error>El nombre es obligatorio</mat-error>
        </mat-form-field>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button matButton type="button" mat-dialog-close>Cancelar</button>
        <button matButton="filled" type="submit" [disabled]="ocupado()">Guardar</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    mat-form-field {
      display: block;
      width: 320px;
      max-width: 100%;
      /* Si no, el dialogo corta la etiqueta del primer campo. */
      margin-top: 8px;
    }
    .aviso {
      max-width: 320px;
      color: var(--mat-sys-error);
    }
  `,
})
export class EditarRol {
  private readonly api = inject(UsuariosApi);
  private readonly dialogo = inject<MatDialogRef<EditarRol, boolean>>(MatDialogRef);
  protected readonly rol = inject<TipoUsuario | null>(MAT_DIALOG_DATA);

  protected readonly grupos = GRUPOS;
  protected readonly ocupado = signal(false);
  protected readonly error = signal('');
  protected readonly form = new FormGroup({
    group: new FormControl<Grupo>('PROFESIONAL', { nonNullable: true }),
    name: new FormControl(this.rol?.name ?? '', { nonNullable: true, validators: obligatorio }),
  });

  protected guardar(): void {
    if (this.ocupado() || this.form.invalid) return;
    const { group, name } = this.form.getRawValue();
    this.ocupado.set(true);
    this.error.set('');
    const operacion = this.rol
      ? this.api.renombrarTipo(this.rol.code, name.trim())
      : this.api.crearTipo(group, name.trim());
    operacion.subscribe({
      next: () => this.dialogo.close(true),
      error: (error) => {
        this.error.set(mensajeDeError(error));
        this.ocupado.set(false);
      },
    });
  }
}
