import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { Pagina, ResumenUsuario } from '../comun/modelo';
import { UsuariosApi, mensajeDeError } from '../comun/usuarios-api';

@Component({
  selector: 'usr-listado',
  imports: [
    DatePipe,
    MatButtonModule,
    MatPaginatorModule,
    MatProgressBarModule,
    MatTableModule,
    RouterLink,
  ],
  templateUrl: './listado.html',
  styleUrls: ['../comun/pagina.scss', './listado.scss'],
})
export class Listado {
  private readonly api = inject(UsuariosApi);
  private peticion?: Subscription;

  protected readonly columnas = ['nombre', 'documento', 'estado', 'alta', 'baja'];
  protected readonly pagina = signal<Pagina<ResumenUsuario> | undefined>(undefined);
  protected readonly cargando = signal(false);
  protected readonly error = signal('');

  protected nombreCompleto(usuario: ResumenUsuario): string {
    const apellidos = [usuario.apellido1, usuario.apellido2].filter(Boolean).join(' ');
    return `${apellidos}, ${usuario.nombre}`;
  }

  constructor() {
    this.cargar(0, 20);
  }

  protected cambiarPagina(evento: PageEvent): void {
    this.cargar(evento.pageIndex, evento.pageSize);
  }

  protected cargar(page: number, size: number): void {
    // Si se cambia de pagina muy rapido, solo cuenta la ultima.
    this.peticion?.unsubscribe();
    this.cargando.set(true);
    this.error.set('');
    this.peticion = this.api.pagina(page, size).subscribe({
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
