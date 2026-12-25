import { Component, computed, inject, input, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { RolesForm } from './formularios';
import { Permisos, TipoUsuario, agruparTipos } from './modelo';
import { forkJoin } from 'rxjs';
import { UsuariosApi, mensajeDeError } from './usuarios-api';

/** Tipos de profesional y de cliente, y permisos que solo puede dar un superusuario. Comun al alta y a la ficha. */
@Component({
  selector: 'usr-roles',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatSelectModule,
  ],
  template: `
    <div class="roles" [formGroup]="form()">
      <mat-form-field>
        <mat-label>Roles</mat-label>
        <mat-select formControlName="types" multiple required>
          @for (grupo of grupos(); track grupo.valor) {
            <mat-optgroup [label]="grupo.texto">
              @for (tipo of grupo.tipos; track tipo.code) {
                <mat-option [value]="tipo.code"
                  >{{ tipo.name }}{{ tipo.deletedOn ? ' (eliminado)' : '' }}</mat-option
                >
              }
            </mat-optgroup>
          }
        </mat-select>
        <mat-hint>Puede ser profesional y cliente a la vez</mat-hint>
        <mat-error>Elige al menos un rol</mat-error>
      </mat-form-field>
      @if (permisos()?.superuser || form().controls.admin.value) {
        <mat-checkbox formControlName="admin">Administrador</mat-checkbox>
      }
      @if (permisos()?.superuser) {
        <mat-checkbox formControlName="socrates">Sócrates</mat-checkbox>
        <mat-checkbox formControlName="nietzsche">Nietzsche</mat-checkbox>
      }
    </div>
    @if (form().hasError('noProfesional')) {
      <p class="aviso" role="alert">
        Solo un profesional puede
        {{ form().controls.admin.value ? 'ser administrador' : 'tener ese permiso' }}.
      </p>
    }
    @if (error()) {
      <p class="aviso" role="alert">
        No se han podido cargar los roles. {{ error() }}
        <button matButton type="button" (click)="cargar()">Reintentar</button>
      </p>
    }
  `,
  styles: `
    .roles {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      gap: 8px 16px;
      margin-bottom: 8px;
    }
    mat-form-field {
      flex: 0 1 420px;
    }
    mat-checkbox {
      margin-top: 8px;
    }
    .aviso {
      margin: 0 0 16px;
      color: var(--mat-sys-error);
    }
  `,
})
export class Roles {
  private readonly api = inject(UsuariosApi);
  private readonly tipos = signal<TipoUsuario[]>([]);
  protected readonly permisos = signal<Permisos | undefined>(undefined);

  readonly form = input.required<RolesForm>();
  protected readonly error = signal('');
  /** Los eliminados solo salen si el usuario ya los tenia, para poder quitarselos. */
  protected readonly grupos = computed(() => {
    const { types } = this.form().getRawValue();
    return agruparTipos(this.tipos().filter((t) => !t.deletedOn || types.includes(t.code)));
  });

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.error.set('');
    forkJoin([this.api.tipos(), this.api.permisos()]).subscribe({
      next: ([tipos, permisos]) => {
        if (permisos.superuser) {
          this.form().controls.admin.enable();
          this.form().controls.socrates.enable();
          this.form().controls.nietzsche.enable();
        }
        this.tipos.set(tipos);
        this.permisos.set(permisos);
      },
      error: (error) => this.error.set(mensajeDeError(error)),
    });
  }
}
