import { Component, inject, signal } from '@angular/core';
import {
  FormControl,
  FormGroup,
  FormGroupDirective,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable, switchMap, tap } from 'rxjs';
import { ConCambios, avisarAlCerrar } from '../comun/cambios';
import { Contrasena } from '../comun/contrasena';
import { Datos } from '../comun/datos';
import { contrasenaSegura, crearDatosForm, leerDatos, senalarErrores } from '../comun/formularios';
import { Imagen } from '../comun/imagen';
import { Usuario } from '../comun/modelo';
import { USUARIO_PROPIO, UsuariosApi, mensajeDeError } from '../comun/usuarios-api';

/** Datos de quien ha iniciado sesion. El nombre de usuario y los roles no los puede cambiar aqui. */
@Component({
  selector: 'usr-perfil',
  imports: [Contrasena, Datos, Imagen, MatButtonModule, MatProgressBarModule, ReactiveFormsModule],
  templateUrl: './perfil.html',
  styleUrls: ['../comun/pagina.scss', '../ficha/ficha.scss'],
  styles: `
    dt {
      font: var(--mat-sys-label-medium);
    }
    dd {
      margin: 0 0 16px;
      overflow-wrap: anywhere;
    }
  `,
})
export class Perfil implements ConCambios {
  private readonly api = inject(UsuariosApi);
  private readonly avisos = inject(MatSnackBar);

  protected readonly id = USUARIO_PROPIO;
  protected readonly usuario = signal<Usuario | undefined>(undefined);
  protected readonly ocupado = signal(false);
  protected readonly error = signal('');
  protected readonly errorContrasena = signal('');
  protected readonly datos = crearDatosForm();
  protected readonly contrasenas = new FormGroup({
    current: new FormControl('', { nonNullable: true, validators: Validators.required }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, contrasenaSegura],
    }),
  });

  constructor() {
    avisarAlCerrar(this);
    this.cargar();
  }

  hayCambios(): boolean {
    const { current, password } = this.contrasenas.getRawValue();
    return this.datos.dirty || !!(current || password);
  }

  protected cargar(): void {
    this.mostrar(this.api.usuario(this.id));
  }

  protected nombreCompleto({ firstName, lastName }: Usuario): string {
    return [firstName, lastName].filter(Boolean).join(' ');
  }

  protected guardar(formulario: HTMLElement): void {
    if (this.ocupado()) return;
    if (this.datos.invalid) {
      senalarErrores(this.datos, formulario);
      return;
    }
    this.mostrar(
      this.api.modificar(this.id, leerDatos(this.datos)).pipe(
        tap(() => {
          this.datos.markAsPristine();
          this.avisos.open('Cambios guardados', undefined, { duration: 4000 });
        }),
        // Se vuelve a pedir para mostrar lo que ha quedado guardado.
        switchMap(() => this.api.usuario(this.id)),
      ),
    );
  }

  protected cambiarContrasena(formulario: HTMLElement, envio: FormGroupDirective): void {
    if (this.ocupado()) return;
    if (this.contrasenas.invalid) {
      senalarErrores(this.contrasenas, formulario);
      return;
    }
    const { current, password } = this.contrasenas.getRawValue();
    this.ocupado.set(true);
    this.errorContrasena.set('');
    this.api.cambiarContrasenaPropia(current, password).subscribe({
      next: () => {
        // Olvida tambien que se ha enviado: si no, los campos vacios saldrian en rojo.
        envio.resetForm();
        this.avisos.open('Contraseña cambiada', undefined, { duration: 4000 });
        this.ocupado.set(false);
      },
      error: (error) => {
        this.errorContrasena.set(mensajeDeError(error));
        this.ocupado.set(false);
      },
    });
  }

  private mostrar(peticion: Observable<Usuario>): void {
    this.ocupado.set(true);
    this.error.set('');
    peticion.subscribe({
      next: (usuario) => {
        this.datos.reset({ ...usuario, secondLastName: usuario.secondLastName ?? '' });
        this.usuario.set(usuario);
        this.ocupado.set(false);
      },
      error: (error) => {
        this.error.set(mensajeDeError(error));
        this.ocupado.set(false);
      },
    });
  }
}
