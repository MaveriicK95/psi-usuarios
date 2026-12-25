import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable, filter, switchMap } from 'rxjs';
import { Confirmar, Pregunta } from '../comun/confirmar';
import { Datos } from '../comun/datos';
import {
  contrasenaSegura,
  crearDatosForm,
  crearRolesForm,
  leerDatos,
  leerRoles,
} from '../comun/formularios';
import { Imagen } from '../comun/imagen';
import { Usuario } from '../comun/modelo';
import { Roles } from '../comun/roles';
import { UsuariosApi, mensajeDeError } from '../comun/usuarios-api';

@Component({
  selector: 'usr-ficha',
  imports: [
    Datos,
    Imagen,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    ReactiveFormsModule,
    Roles,
    RouterLink,
  ],
  templateUrl: './ficha.html',
  styleUrls: ['../comun/pagina.scss', './ficha.scss'],
})
export class Ficha {
  private readonly api = inject(UsuariosApi);
  private readonly avisos = inject(MatSnackBar);
  private readonly dialogo = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id')!;

  protected readonly usuario = signal<Usuario | undefined>(undefined);
  protected readonly ocupado = signal(false);
  protected readonly error = signal('');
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
    this.cargar();
  }

  protected cargar(): void {
    this.ocupado.set(true);
    this.error.set('');
    this.api
      .usuario(this.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (usuario) => this.mostrar(usuario),
        error: (error) => this.fallo(error),
      });
  }

  protected guardar(): void {
    if (this.datos.invalid) {
      this.datos.markAllAsTouched();
      return;
    }
    this.ejecutar(this.api.modificar(this.id, leerDatos(this.datos)), 'Cambios guardados');
  }

  protected cambiarRoles(): void {
    if (this.roles.invalid) {
      this.roles.markAllAsTouched();
      return;
    }
    this.ejecutar(this.api.cambiarRoles(this.id, leerRoles(this.roles)), 'Roles cambiados');
  }

  protected cambiarContrasena(): void {
    if (this.contrasena.invalid) {
      this.contrasena.markAsTouched();
      return;
    }
    this.ejecutar(
      this.api.cambiarContrasena(this.id, this.contrasena.value),
      'Contraseña cambiada',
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
    this.ejecutar(this.api.desbloquear(this.id), 'Usuario desbloqueado');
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
    this.ejecutar(this.api.reactivar(this.id), 'Usuario reactivado');
  }

  private confirmar(pregunta: Pregunta, operacion: Observable<unknown>, aviso: string): void {
    this.dialogo
      .open<Confirmar, Pregunta, boolean>(Confirmar, { data: pregunta })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => this.ejecutar(operacion, aviso));
  }

  /** Al terminar vuelve a pedir el usuario: asi se muestra lo que ha quedado guardado. */
  private ejecutar(operacion: Observable<unknown>, aviso: string): void {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.error.set('');
    operacion
      .pipe(
        switchMap(() => {
          this.avisos.open(aviso, undefined, { duration: 4000 });
          return this.api.usuario(this.id);
        }),
      )
      .subscribe({
        next: (usuario) => this.mostrar(usuario),
        error: (error) => this.fallo(error),
      });
  }

  private mostrar(usuario: Usuario): void {
    this.datos.reset({ ...usuario, secondLastName: usuario.secondLastName ?? '' });
    this.roles.reset({
      types: usuario.types ?? [],
      admin: usuario.admin ?? false,
      socrates: usuario.socrates ?? false,
      nietzsche: usuario.nietzsche ?? false,
    });
    this.contrasena.reset();
    if (usuario.deletedOn) this.datos.disable();
    else this.datos.enable();
    this.usuario.set(usuario);
    this.ocupado.set(false);
  }

  private fallo(error: unknown): void {
    this.error.set(mensajeDeError(error));
    this.ocupado.set(false);
  }
}
