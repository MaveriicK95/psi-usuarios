import { Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable, switchMap, tap } from 'rxjs';
import { Datos } from '../comun/datos';
import { crearDatosForm, leerDatos } from '../comun/formularios';
import { Imagen } from '../comun/imagen';
import { Usuario } from '../comun/modelo';
import { USUARIO_PROPIO, UsuariosApi, mensajeDeError } from '../comun/usuarios-api';

/** Datos de quien ha iniciado sesion. El nombre de usuario y los roles no los puede cambiar aqui. */
@Component({
  selector: 'usr-perfil',
  imports: [Datos, Imagen, MatButtonModule, MatProgressBarModule, ReactiveFormsModule],
  templateUrl: './perfil.html',
  styleUrls: ['../comun/pagina.scss', '../ficha/ficha.scss'],
})
export class Perfil {
  private readonly api = inject(UsuariosApi);
  private readonly avisos = inject(MatSnackBar);

  protected readonly id = USUARIO_PROPIO;
  protected readonly usuario = signal<Usuario | undefined>(undefined);
  protected readonly ocupado = signal(false);
  protected readonly error = signal('');
  protected readonly datos = crearDatosForm();

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.mostrar(this.api.usuario(this.id));
  }

  protected guardar(): void {
    if (this.ocupado()) return;
    if (this.datos.invalid) {
      this.datos.markAllAsTouched();
      return;
    }
    this.mostrar(
      this.api.modificar(this.id, leerDatos(this.datos)).pipe(
        tap(() => this.avisos.open('Cambios guardados', undefined, { duration: 4000 })),
        // Se vuelve a pedir para mostrar lo que ha quedado guardado.
        switchMap(() => this.api.usuario(this.id)),
      ),
    );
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
