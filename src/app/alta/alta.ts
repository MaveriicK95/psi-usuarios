import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ConCambios, avisarAlCerrar } from '../comun/cambios';
import { Contrasena } from '../comun/contrasena';
import { Datos } from '../comun/datos';
import {
  contrasenaSegura,
  crearDatosForm,
  crearRolesForm,
  leerDatos,
  leerRoles,
  obligatorio,
  senalarErrores,
} from '../comun/formularios';
import { Roles } from '../comun/roles';
import { UsuariosApi, mensajeDeError } from '../comun/usuarios-api';

@Component({
  selector: 'usr-alta',
  imports: [
    Contrasena,
    Datos,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
    Roles,
    RouterLink,
  ],
  templateUrl: './alta.html',
  styleUrls: ['../comun/pagina.scss', './alta.scss'],
})
export class Alta implements ConCambios {
  private readonly api = inject(UsuariosApi);
  private readonly avisos = inject(MatSnackBar);
  private readonly router = inject(Router);
  private readonly ruta = inject(ActivatedRoute);

  protected readonly guardando = signal(false);
  protected readonly error = signal('');
  protected readonly form = new FormGroup({
    username: new FormControl('', { nonNullable: true, validators: obligatorio }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, contrasenaSegura],
    }),
    roles: crearRolesForm(),
    datos: crearDatosForm(),
  });

  constructor() {
    avisarAlCerrar(this);
  }

  hayCambios(): boolean {
    return this.form.dirty;
  }

  protected crear(formulario: HTMLElement): void {
    if (this.guardando()) return;
    if (this.form.invalid) {
      senalarErrores(this.form, formulario);
      return;
    }
    const { username, password } = this.form.getRawValue();
    const { admin, ...roles } = leerRoles(this.form.controls.roles);
    this.guardando.set(true);
    this.error.set('');
    this.api
      .crear(
        {
          username: username.trim(),
          password,
          ...roles,
          ...leerDatos(this.form.controls.datos),
        },
        admin,
      )
      .subscribe({
        next: (usuario) => {
          this.avisos.open('Usuario creado', undefined, { duration: 4000 });
          this.form.markAsPristine();
          this.router.navigate(['..', usuario.id], { relativeTo: this.ruta });
        },
        error: (error) => {
          this.error.set(mensajeDeError(error));
          this.guardando.set(false);
        },
      });
  }
}
