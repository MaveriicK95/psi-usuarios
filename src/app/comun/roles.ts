import { Component, computed, inject, input, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { RolesForm } from './formularios';
import { GRUPOS, TipoUsuario } from './modelo';
import { UsuariosApi, mensajeDeError } from './usuarios-api';

/** Tipos de profesional y de cliente, y permiso de administrador. Comun al alta y a la ficha. */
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
        <mat-label>Tipos de usuario</mat-label>
        <mat-select formControlName="types" multiple required>
          @for (grupo of grupos(); track grupo.valor) {
            <mat-optgroup [label]="grupo.texto">
              @for (tipo of grupo.tipos; track tipo.code) {
                <mat-option [value]="tipo.code">{{ tipo.name }}</mat-option>
              }
            </mat-optgroup>
          }
        </mat-select>
        <mat-hint>Puede ser profesional y cliente a la vez</mat-hint>
        <mat-error>Elige al menos un tipo</mat-error>
      </mat-form-field>
      <mat-checkbox formControlName="admin">Administrador: puede gestionar usuarios</mat-checkbox>
    </div>
    @if (form().hasError('adminNoProfesional')) {
      <p class="aviso" role="alert">Solo un profesional puede ser administrador.</p>
    }
    @if (error()) {
      <p class="aviso" role="alert">
        No se han podido cargar los tipos. {{ error() }}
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

  readonly form = input.required<RolesForm>();
  protected readonly error = signal('');
  protected readonly grupos = computed(() =>
    GRUPOS.map((grupo) => ({
      ...grupo,
      tipos: this.tipos().filter((tipo) => tipo.group === grupo.valor),
    })).filter((grupo) => grupo.tipos.length),
  );

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.error.set('');
    this.api.tipos().subscribe({
      next: (tipos) => this.tipos.set(tipos),
      error: (error) => this.error.set(mensajeDeError(error)),
    });
  }
}
