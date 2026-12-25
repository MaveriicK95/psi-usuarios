import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Observable, filter, forkJoin } from 'rxjs';
import { ALaVista } from '../comun/a-la-vista';
import { Confirmar, Pregunta } from '../comun/confirmar';
import { GRUPOS, Grupo, TipoUsuario } from '../comun/modelo';
import { UsuariosApi, mensajeDeError } from '../comun/usuarios-api';
import { EditarRol } from './editar-rol';

/** Tipos de profesional y de cliente. Los ve quien gestiona usuarios y los cambian los administradores. */
@Component({
  selector: 'usr-listado-roles',
  imports: [
    ALaVista,
    DatePipe,
    MatButtonModule,
    MatButtonToggleModule,
    MatCheckboxModule,
    MatIconModule,
    MatProgressBarModule,
    MatTableModule,
    MatTooltipModule,
  ],
  templateUrl: './listado-roles.html',
  styleUrls: ['../comun/pagina.scss', '../listado/listado.scss'],
})
export class ListadoRoles {
  private readonly api = inject(UsuariosApi);
  private readonly avisos = inject(MatSnackBar);
  private readonly dialogo = inject(MatDialog);

  protected readonly opciones = GRUPOS;
  protected readonly grupo = signal<Grupo | ''>('');
  protected readonly verEliminados = signal(false);
  protected readonly roles = signal<TipoUsuario[] | undefined>(undefined);
  protected readonly visibles = computed(() =>
    (this.roles() ?? []).filter(
      (rol) =>
        (!this.grupo() || rol.group === this.grupo()) && (this.verEliminados() || !rol.deletedOn),
    ),
  );
  protected readonly puedeCambiar = signal(false);
  protected readonly columnas = computed(() => [
    'nombre',
    'grupo',
    'alta',
    'modificacion',
    ...(this.verEliminados() ? ['baja'] : []),
    ...(this.puedeCambiar() ? ['acciones'] : []),
  ]);
  protected readonly ocupado = signal(false);
  protected readonly error = signal('');

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.ocupado.set(true);
    this.error.set('');
    forkJoin([this.api.tipos(), this.api.permisos()]).subscribe({
      next: ([roles, permisos]) => {
        this.roles.set(roles);
        this.puedeCambiar.set(permisos.admin);
        this.ocupado.set(false);
      },
      error: (error) => this.fallo(error),
    });
  }

  protected editar(rol?: TipoUsuario): void {
    this.dialogo
      .open<EditarRol, TipoUsuario | null, boolean>(EditarRol, { data: rol ?? null })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => this.hecho(rol ? 'Nombre cambiado' : 'Rol creado'));
  }

  protected eliminar(rol: TipoUsuario): void {
    this.dialogo
      .open<Confirmar, Pregunta, boolean>(Confirmar, {
        data: {
          titulo: 'Eliminar rol',
          texto: `«${rol.name}» no se podrá asignar a nadie. Puedes reactivarlo más adelante.`,
          accion: 'Eliminar',
        },
      })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => this.ejecutar(this.api.eliminarTipo(rol.code), 'Rol eliminado'));
  }

  protected reactivar(rol: TipoUsuario): void {
    this.ejecutar(this.api.reactivarTipo(rol.code), 'Rol reactivado');
  }

  private ejecutar(operacion: Observable<unknown>, aviso: string): void {
    this.ocupado.set(true);
    this.error.set('');
    operacion.subscribe({
      next: () => this.hecho(aviso),
      error: (error) => this.fallo(error),
    });
  }

  private hecho(aviso: string): void {
    this.avisos.open(aviso, undefined, { duration: 4000 });
    this.cargar();
  }

  private fallo(error: unknown): void {
    this.error.set(mensajeDeError(error));
    this.ocupado.set(false);
  }
}
