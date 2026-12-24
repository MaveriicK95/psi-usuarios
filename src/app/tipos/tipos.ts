import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, FormGroupDirective, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { obligatorio } from '../comun/formularios';
import { GRUPOS, Grupo, Permisos, TipoUsuario } from '../comun/modelo';
import { forkJoin } from 'rxjs';
import { UsuariosApi, mensajeDeError } from '../comun/usuarios-api';

@Component({
  selector: 'usr-tipos',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    ReactiveFormsModule,
    RouterLink,
  ],
  templateUrl: './tipos.html',
  styleUrls: ['../comun/pagina.scss', './tipos.scss'],
})
export class Tipos {
  private readonly api = inject(UsuariosApi);
  private readonly avisos = inject(MatSnackBar);
  private readonly directiva = viewChild.required(FormGroupDirective);
  private readonly tipos = signal<TipoUsuario[] | undefined>(undefined);
  /** Los demas profesionales solo los consultan. */
  protected readonly permisos = signal<Permisos | undefined>(undefined);

  protected readonly opciones = GRUPOS;
  protected readonly ocupado = signal(false);
  protected readonly error = signal('');
  protected readonly grupos = computed(() => {
    const tipos = this.tipos();
    return tipos
      ? GRUPOS.map((g) => ({ ...g, tipos: tipos.filter((t) => t.group === g.valor) }))
      : [];
  });
  protected readonly form = new FormGroup({
    group: new FormControl<Grupo>('PROFESIONAL', { nonNullable: true }),
    name: new FormControl('', { nonNullable: true, validators: obligatorio }),
  });

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.ocupado.set(true);
    this.error.set('');
    forkJoin([this.api.tipos(), this.api.permisos()]).subscribe({
      next: ([tipos, permisos]) => {
        this.tipos.set(tipos);
        this.permisos.set(permisos);
        this.ocupado.set(false);
      },
      error: (error) => this.fallo(error),
    });
  }

  protected crear(): void {
    if (this.ocupado() || this.form.invalid) return;
    const { group, name } = this.form.getRawValue();
    this.ocupado.set(true);
    this.error.set('');
    this.api.crearTipo(group, name.trim()).subscribe({
      next: () => {
        this.avisos.open('Tipo añadido', undefined, { duration: 4000 });
        // Con la directiva se olvida tambien que se ha enviado: si no, el campo vacio saldria en rojo.
        this.directiva().resetForm({ group, name: '' });
        this.cargar();
      },
      error: (error) => this.fallo(error),
    });
  }

  private fallo(error: unknown): void {
    this.error.set(mensajeDeError(error));
    this.ocupado.set(false);
  }
}
