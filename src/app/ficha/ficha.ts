import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable, filter, switchMap } from 'rxjs';
import { ConCambios, avisarAlCerrar } from '../comun/cambios';
import { Confirmar, Pregunta } from '../comun/confirmar';
import { Contrasena } from '../comun/contrasena';
import { Datos } from '../comun/datos';
import {
  contrasenaSegura,
  crearDatosForm,
  crearRolesForm,
  leerDatos,
  leerRoles,
  senalarErrores,
} from '../comun/formularios';
import { Imagen } from '../comun/imagen';
import { Usuario } from '../comun/modelo';
import { Roles } from '../comun/roles';
import { UsuariosApi, mensajeDeError } from '../comun/usuarios-api';

/** Cada una se guarda por separado. */
type Seccion = 'datos' | 'estado' | 'roles' | 'contrasena';

@Component({
  selector: 'usr-ficha',
  imports: [
    Contrasena,
    Datos,
    Imagen,
    MatButtonModule,
    MatProgressBarModule,
    NgTemplateOutlet,
    ReactiveFormsModule,
    Roles,
    RouterLink,
  ],
  templateUrl: './ficha.html',
  styleUrls: ['../comun/pagina.scss', './ficha.scss'],
})
export class Ficha implements ConCambios {
  private readonly api = inject(UsuariosApi);
  private readonly avisos = inject(MatSnackBar);
  private readonly dialogo = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id')!;

  protected readonly usuario = signal<Usuario | undefined>(undefined);
  protected readonly ocupado = signal(false);
  protected readonly error = signal<{ texto: string; seccion?: Seccion } | undefined>(undefined);
  protected readonly estado = computed(() => {
    const usuario = this.usuario();
    if (usuario?.deletedOn) return 'De baja';
    return usuario?.enabled === false ? 'Bloqueado' : 'Activo';
  });

  protected readonly datos = crearDatosForm();
  protected readonly roles = crearRolesForm();
  protected readonly contrasena = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, contrasenaSegura],
  });

  constructor() {
    avisarAlCerrar(this);
    this.cargar();
  }

  hayCambios(): boolean {
    return this.datos.dirty || this.roles.dirty || !!this.contrasena.value;
  }

  protected cargar(): void {
    this.ocupado.set(true);
    this.error.set(undefined);
    this.api
      .usuario(this.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (usuario) => this.mostrar(usuario),
        error: (error) => this.fallo(error),
      });
  }

  protected guardar(formulario: HTMLElement): void {
    if (this.datos.invalid) {
      senalarErrores(this.datos, formulario);
      return;
    }
    this.ejecutar(this.api.modificar(this.id, leerDatos(this.datos)), 'Cambios guardados', 'datos');
  }

  protected cambiarRoles(formulario: HTMLElement): void {
    if (this.roles.invalid) {
      senalarErrores(this.roles, formulario);
      return;
    }
    this.ejecutar(
      this.api.cambiarRoles(this.id, leerRoles(this.roles)),
      'Roles cambiados',
      'roles',
    );
  }

  protected cambiarContrasena(formulario: HTMLElement): void {
    if (this.contrasena.invalid) {
      senalarErrores(this.contrasena, formulario);
      return;
    }
    this.ejecutar(
      this.api.cambiarContrasena(this.id, this.contrasena.value),
      'Contraseña cambiada',
      'contrasena',
    );
  }

  protected bloquear(): void {
    this.confirmar(
      {
        titulo: 'Bloquear usuario',
        texto: 'No podrá iniciar sesión hasta que lo desbloquees.',
        accion: 'Bloquear',
      },
      this.api.bloquear(this.id),
      'Usuario bloqueado',
    );
  }

  protected desbloquear(): void {
    this.ejecutar(this.api.desbloquear(this.id), 'Usuario desbloqueado', 'estado');
  }

  protected darDeBaja(): void {
    this.confirmar(
      {
        titulo: 'Dar de baja',
        texto: 'No podrá iniciar sesión. Sus datos se conservan y puedes reactivarlo.',
        accion: 'Dar de baja',
      },
      this.api.darDeBaja(this.id),
      'Usuario dado de baja',
    );
  }

  protected reactivar(): void {
    this.ejecutar(this.api.reactivar(this.id), 'Usuario reactivado', 'estado');
  }

  private confirmar(pregunta: Pregunta, operacion: Observable<unknown>, aviso: string): void {
    this.dialogo
      .open<Confirmar, Pregunta, boolean>(Confirmar, { data: pregunta })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => this.ejecutar(operacion, aviso, 'estado'));
  }

  /** Al terminar vuelve a pedir el usuario: asi se muestra lo que ha quedado guardado. */
  private ejecutar(operacion: Observable<unknown>, aviso: string, seccion: Seccion): void {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.error.set(undefined);
    operacion
      .pipe(
        switchMap(() => {
          this.avisos.open(aviso, undefined, { duration: 4000 });
          if (seccion !== 'estado') this[seccion].markAsPristine();
          if (seccion === 'contrasena') this.contrasena.reset();
          return this.api.usuario(this.id);
        }),
      )
      .subscribe({
        next: (usuario) => this.mostrar(usuario),
        error: (error) => this.fallo(error, seccion),
      });
  }

  /** Lo que se haya escrito en las otras secciones sin guardarlo se conserva, salvo si esta de baja. */
  private mostrar(usuario: Usuario): void {
    const deBaja = !!usuario.deletedOn;
    if (deBaja || this.datos.pristine) {
      this.datos.reset({ ...usuario, secondLastName: usuario.secondLastName ?? '' });
    }
    if (deBaja || this.roles.pristine) {
      this.roles.reset({
        types: usuario.types ?? [],
        admin: usuario.admin ?? false,
        socrates: usuario.socrates ?? false,
        nietzsche: usuario.nietzsche ?? false,
      });
    }
    if (deBaja) {
      this.contrasena.reset();
      this.datos.disable();
    } else {
      this.datos.enable();
    }
    this.usuario.set(usuario);
    this.ocupado.set(false);
  }

  private fallo(error: unknown, seccion?: Seccion): void {
    this.error.set({ texto: mensajeDeError(error), seccion });
    this.ocupado.set(false);
  }
}
