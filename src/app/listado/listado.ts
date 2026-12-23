import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { Subscription, debounceTime, distinctUntilChanged, map } from 'rxjs';
import { Pagina, ResumenUsuario } from '../comun/modelo';
import { UsuariosApi, mensajeDeError } from '../comun/usuarios-api';

@Component({
  selector: 'usr-listado',
  imports: [
    DatePipe,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatProgressBarModule,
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
  private numero = 0;
  private tamano = 20;

  protected readonly columnas = ['nombre', 'documento', 'estado', 'alta', 'baja'];
  protected readonly buscador = new FormControl('', { nonNullable: true });
  /** Lo que se esta buscando, que puede ir por detras de lo que se escribe. */
  protected readonly busqueda = signal('');
  protected readonly pagina = signal<Pagina<ResumenUsuario> | undefined>(undefined);
  protected readonly cargando = signal(false);
  protected readonly error = signal('');

  constructor() {
    this.cargar();
    this.buscador.valueChanges
      .pipe(
        debounceTime(300),
        map((texto) => texto.trim()),
        distinctUntilChanged(),
        takeUntilDestroyed(),
      )
      .subscribe((texto) => {
        this.busqueda.set(texto);
        this.numero = 0;
        this.cargar();
      });
  }

  protected nombreCompleto(usuario: ResumenUsuario): string {
    const apellidos = [usuario.apellido1, usuario.apellido2].filter(Boolean).join(' ');
    return `${apellidos}, ${usuario.nombre}`;
  }

  protected estado(usuario: ResumenUsuario): string {
    if (usuario.estado === 'BAJA') return 'Baja';
    return usuario.bloqueado ? 'Bloqueado' : 'Alta';
  }

  protected cambiarPagina(evento: PageEvent): void {
    this.numero = evento.pageIndex;
    this.tamano = evento.pageSize;
    this.cargar();
  }

  protected cargar(): void {
    // Si se busca o se cambia de pagina muy rapido, solo cuenta la ultima peticion.
    this.peticion?.unsubscribe();
    this.cargando.set(true);
    this.error.set('');
    this.peticion = this.api.pagina(this.numero, this.tamano, this.busqueda()).subscribe({
      next: (pagina) => {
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
