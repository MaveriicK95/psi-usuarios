import { Component, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { Subscription, debounceTime } from 'rxjs';
import { ALaVista } from '../comun/a-la-vista';
import { Pagina } from '../comun/modelo';
import { UsuariosApi, mensajeDeError } from '../comun/usuarios-api';
import { Paciente, PacientesApi } from './pacientes-api';

/** Se conserva al abrir a alguien y volver. No va en la direccion porque se busca por nombre y documento. */
@Injectable({ providedIn: 'root' })
class Memoria {
  filtros = { buscar: '', sinTerapeuta: false };
  numero = 0;
  tamano = 20;
}

/** Cada terapeuta ve los suyos. Nietzsche los ve todos, y desde aqui encuentra los que no tienen terapeuta. */
@Component({
  selector: 'usr-listado-pacientes',
  imports: [
    ALaVista,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatProgressBarModule,
    MatTableModule,
    ReactiveFormsModule,
    RouterLink,
  ],
  templateUrl: './listado-pacientes.html',
  styleUrls: ['../comun/pagina.scss', '../listado/listado.scss'],
})
export class ListadoPacientes {
  private readonly api = inject(PacientesApi);
  private peticion?: Subscription;
  private readonly memoria = inject(Memoria);

  protected readonly nietzsche = signal(false);
  protected readonly columnas = computed(() => [
    'nombre',
    'documento',
    ...(this.nietzsche() ? ['terapeuta'] : []),
  ]);
  protected readonly form = new FormGroup({
    buscar: new FormControl('', { nonNullable: true }),
    sinTerapeuta: new FormControl(false, { nonNullable: true }),
  });
  protected readonly hayFiltros = signal(false);
  protected readonly pagina = signal<Pagina<Paciente> | undefined>(undefined);
  protected readonly cargando = signal(false);
  protected readonly error = signal('');

  constructor() {
    this.form.setValue(this.memoria.filtros);
    // Si falla, se ve como un terapeuta: users decide igualmente que pacientes devuelve.
    inject(UsuariosApi)
      .permisos()
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (permisos) => this.nietzsche.set(!!permisos.nietzsche),
        error: () => undefined,
      });
    this.cargar();
    this.form.valueChanges.pipe(debounceTime(300), takeUntilDestroyed()).subscribe(() => {
      this.memoria.numero = 0;
      this.cargar();
    });
  }

  protected nombreCompleto(paciente: Paciente): string {
    const apellidos = [paciente.apellido1, paciente.apellido2].filter(Boolean).join(' ');
    return `${apellidos}, ${paciente.nombre}`;
  }

  protected cambiarPagina(evento: PageEvent): void {
    this.memoria.numero = evento.pageIndex;
    this.memoria.tamano = evento.pageSize;
    this.cargar();
  }

  protected cargar(): void {
    this.peticion?.unsubscribe();
    this.cargando.set(true);
    this.error.set('');
    this.memoria.filtros = this.form.getRawValue();
    const { buscar, sinTerapeuta } = this.memoria.filtros;
    this.hayFiltros.set(!!buscar.trim() || sinTerapeuta);
    this.peticion = this.api
      .pagina(this.memoria.numero, this.memoria.tamano, buscar.trim(), sinTerapeuta)
      .subscribe({
        next: (pagina) => {
          if (
            !pagina.content.length &&
            this.memoria.numero >= pagina.totalPages &&
            pagina.totalPages
          ) {
            // Ya no hay tantas paginas como cuando se salio.
            this.memoria.numero = pagina.totalPages - 1;
            this.cargar();
            return;
          }
          this.pagina.set(pagina);
          this.cargando.set(false);
        },
        error: (error) => {
          this.error.set(mensajeDeError(error));
          this.cargando.set(false);
        },
      });
  }
}
