import { DatePipe } from '@angular/common';
import { Component, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { Subscription, debounceTime, distinctUntilChanged, forkJoin, map } from 'rxjs';
import { ALaVista } from '../comun/a-la-vista';
import {
  Estado,
  Filtros,
  Pagina,
  ResumenUsuario,
  TipoUsuario,
  agruparTipos,
} from '../comun/modelo';
import { UsuariosApi, mensajeDeError } from '../comun/usuarios-api';

const SIN_FILTROS: Filtros = { buscar: '', rol: [], estado: '' };

/** Se conserva al abrir a alguien y volver. No va en la direccion porque se busca por nombre y documento. */
@Injectable({ providedIn: 'root' })
class Memoria {
  readonly filtros = signal(SIN_FILTROS);
  numero = 0;
  tamano = 20;
}

@Component({
  selector: 'usr-listado',
  imports: [
    ALaVista,
    DatePipe,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatProgressBarModule,
    MatSelectModule,
    MatTableModule,
    ReactiveFormsModule,
    RouterLink,
  ],
  templateUrl: './listado.html',
  styleUrls: ['../comun/pagina.scss', './listado.scss'],
})
export class Listado {
  private readonly api = inject(UsuariosApi);
  private peticion?: Subscription;
  private readonly memoria = inject(Memoria);

  protected readonly columnas = ['nombre', 'documento', 'roles', 'estado', 'alta', 'baja'];
  protected readonly estados: { valor: Estado; texto: string }[] = [
    { valor: 'ALTA', texto: 'Alta' },
    { valor: 'BLOQUEADO', texto: 'Bloqueado' },
    { valor: 'BAJA', texto: 'Baja' },
  ];
  protected readonly form = new FormGroup({
    buscar: new FormControl('', { nonNullable: true }),
    rol: new FormControl<string[]>([], { nonNullable: true }),
    estado: new FormControl<Estado | ''>('', { nonNullable: true }),
  });
  /** Los que se estan aplicando, que pueden ir por detras de los elegidos. */
  protected readonly filtros = this.memoria.filtros;
  protected readonly hayFiltros = computed(() => {
    const { buscar, rol, estado } = this.filtros();
    return !!(buscar || rol.length || estado);
  });
  private readonly tipos = signal<TipoUsuario[]>([]);
  protected readonly grupos = computed(() =>
    agruparTipos(this.tipos().filter((tipo) => !tipo.deletedOn)),
  );
  /** Socrates y Nietzsche solo aparecen si quien ha iniciado sesion es uno de ellos. */
  protected readonly permisos = signal<{ code: string; name: string }[]>([]);
  private readonly nombres = computed(
    () => new Map([...this.permisos(), ...this.tipos()].map(({ code, name }) => [code, name])),
  );
  protected readonly pagina = signal<Pagina<ResumenUsuario> | undefined>(undefined);
  protected readonly cargando = signal(false);
  protected readonly error = signal('');
  protected readonly errorRoles = signal('');

  constructor() {
    // Aqui, y no al crearlo, para que Quitar filtros los deje vacios.
    this.form.setValue(this.filtros());
    this.cargarRoles();
    this.cargar();
    this.form.valueChanges
      .pipe(
        debounceTime(300),
        map(() => {
          const filtros = this.form.getRawValue();
          return { ...filtros, buscar: filtros.buscar.trim() };
        }),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
        takeUntilDestroyed(),
      )
      .subscribe((filtros) => {
        this.filtros.set(filtros);
        this.memoria.numero = 0;
        this.cargar();
      });
  }

  protected nombreCompleto(usuario: ResumenUsuario): string {
    const apellidos = [usuario.apellido1, usuario.apellido2].filter(Boolean).join(' ');
    return `${apellidos}, ${usuario.nombre}`;
  }

  /** El color depende del grupo, no del tipo, porque se pueden crear tipos nuevos. */
  protected roles(usuario: ResumenUsuario): { code: string; name: string; clase: string }[] {
    return usuario.roles.map((code) => ({
      code,
      name: this.nombres().get(code) ?? code,
      clase: code.split('_')[1].toLowerCase(),
    }));
  }

  protected estado(usuario: ResumenUsuario): string {
    if (usuario.estado === 'BAJA') return 'Baja';
    return usuario.bloqueado ? 'Bloqueado' : 'Alta';
  }

  protected cambiarPagina(evento: PageEvent): void {
    this.memoria.numero = evento.pageIndex;
    this.memoria.tamano = evento.pageSize;
    this.cargar();
  }

  protected cargarRoles(): void {
    this.errorRoles.set('');
    forkJoin([this.api.tipos(), this.api.permisos()]).subscribe({
      next: ([tipos, permisos]) => {
        this.tipos.set(tipos);
        this.permisos.set([
          { code: 'PSYCHO_ADMIN', name: 'Administrador' },
          ...(permisos.superuser
            ? [
                { code: 'PSYCHO_SOCRATES', name: 'Sócrates' },
                { code: 'PSYCHO_NIETZSCHE', name: 'Nietzsche' },
              ]
            : []),
        ]);
      },
      error: (error) => this.errorRoles.set(mensajeDeError(error)),
    });
  }

  protected cargar(): void {
    // Si se busca o se cambia de pagina muy rapido, solo cuenta la ultima peticion.
    this.peticion?.unsubscribe();
    this.cargando.set(true);
    this.error.set('');
    this.peticion = this.api
      .pagina(this.memoria.numero, this.memoria.tamano, this.filtros())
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
