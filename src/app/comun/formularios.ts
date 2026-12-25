import {
  AbstractControl,
  FormControl,
  FormGroup,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { DatosUsuario, RolesUsuario, TipoDocumento } from './modelo';

const texto = (...validadores: ((c: AbstractControl) => ValidationErrors | null)[]) =>
  new FormControl('', { nonNullable: true, validators: validadores });

/** No vale con espacios en blanco. */
export function obligatorio(control: AbstractControl): ValidationErrors | null {
  return String(control.value ?? '').trim() ? null : { required: true };
}

/** AAAA-MM-DD. En formato sueco la fecha local sale asi. */
export function hoy(): string {
  return new Date().toLocaleDateString('sv-SE');
}

export function noFutura(control: AbstractControl): ValidationErrors | null {
  return control.value > hoy() ? { futura: true } : null;
}

/** Marca los errores y lleva el cursor al primer campo que hay que corregir. */
export function senalarErrores(form: AbstractControl, elemento: HTMLElement): void {
  form.markAllAsTouched();
  elemento
    .querySelector<HTMLElement>('input.ng-invalid, textarea.ng-invalid, mat-select.ng-invalid')
    ?.focus();
}

/** Los mismos requisitos que exigen users y Keycloak. */
export function contrasenaSegura(control: AbstractControl): ValidationErrors | null {
  const valor: string = control.value ?? '';
  const requisitos = [/^.{16,}$/su, /\p{Nd}/u, /\p{Ll}/u, /\p{Lu}/u, /[^\p{L}\p{Nd}\s]/u];
  return !valor || requisitos.every((requisito) => requisito.test(valor))
    ? null
    : { contrasena: true };
}

export function crearDatosForm() {
  return new FormGroup({
    email: texto(obligatorio, Validators.email),
    firstName: texto(obligatorio),
    lastName: texto(obligatorio),
    secondLastName: texto(),
    birthDate: texto(obligatorio, noFutura),
    docIdentType: new FormControl<TipoDocumento | null>('NIF', Validators.required),
    docIdent: texto(obligatorio),
  });
}

export type DatosForm = ReturnType<typeof crearDatosForm>;

/** La validez del documento la decide el servicio, que conoce las reglas de cada tipo. */
export function leerDatos(form: DatosForm): DatosUsuario {
  const datos = form.getRawValue();
  return {
    ...datos,
    email: datos.email.trim(),
    firstName: datos.firstName.trim(),
    lastName: datos.lastName.trim(),
    secondLastName: datos.secondLastName.trim() || null,
    docIdent: datos.docIdent.trim(),
  };
}

export function crearRolesForm() {
  return new FormGroup(
    {
      types: new FormControl<string[]>([], { nonNullable: true, validators: Validators.required }),
      // Los activa Roles si quien ha iniciado sesion puede darlos.
      admin: new FormControl({ value: false, disabled: true }, { nonNullable: true }),
      socrates: new FormControl({ value: false, disabled: true }, { nonNullable: true }),
      nietzsche: new FormControl({ value: false, disabled: true }, { nonNullable: true }),
    },
    { validators: permisosDeProfesional },
  );
}

export type RolesForm = ReturnType<typeof crearRolesForm>;

/** De Socrates y Nietzsche solo dice algo si se pueden cambiar. */
export function leerRoles(form: RolesForm): RolesUsuario {
  const { types, admin, socrates, nietzsche } = form.getRawValue();
  return form.controls.socrates.enabled ? { types, admin, socrates, nietzsche } : { types, admin };
}

function permisosDeProfesional(control: AbstractControl): ValidationErrors | null {
  const { types, admin, socrates, nietzsche }: RolesUsuario = control.getRawValue();
  const profesional = types.some((tipo) => tipo.startsWith('PSYCHO_PROFESIONAL_'));
  return (admin || socrates || nietzsche) && types.length && !profesional
    ? { noProfesional: true }
    : null;
}
