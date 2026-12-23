import {
  AbstractControl,
  FormControl,
  FormGroup,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { DatosUsuario, TipoDocumento } from './modelo';

const texto = (...validadores: ((c: AbstractControl) => ValidationErrors | null)[]) =>
  new FormControl('', { nonNullable: true, validators: validadores });

/** No vale con espacios en blanco. */
export function obligatorio(control: AbstractControl): ValidationErrors | null {
  return String(control.value ?? '').trim() ? null : { required: true };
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
    birthDate: texto(obligatorio),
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
