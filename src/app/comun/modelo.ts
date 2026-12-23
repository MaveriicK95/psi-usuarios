export type Rol = 'PSYCHO_ADMIN' | 'PSYCHO_USER';
export type TipoDocumento = 'NIF' | 'NIE' | 'CIF' | 'PASAPORTE';

export const ROLES: { valor: Rol; texto: string }[] = [
  { valor: 'PSYCHO_USER', texto: 'Usuario' },
  { valor: 'PSYCHO_ADMIN', texto: 'Administrador' },
];

export const TIPOS_DOCUMENTO: { valor: TipoDocumento; texto: string }[] = [
  { valor: 'NIF', texto: 'NIF' },
  { valor: 'NIE', texto: 'NIE' },
  { valor: 'CIF', texto: 'CIF' },
  { valor: 'PASAPORTE', texto: 'Pasaporte' },
];

/** Respuesta comun de los microservicios. */
export interface Respuesta<T> {
  success: boolean;
  root: T;
  message: string;
}

export interface Pagina<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

/** Fila del listado. */
export interface ResumenUsuario {
  id: string;
  nombre: string;
  apellido1: string;
  apellido2: string | null;
  dni: string;
  estado: 'ALTA' | 'BAJA';
  /** Sigue de alta, pero no puede iniciar sesion. */
  bloqueado: boolean;
  fechaAlta: string;
  /** En blanco si no esta de baja. */
  fechaBaja: string;
}

export interface DatosUsuario {
  email: string;
  firstName: string;
  lastName: string;
  secondLastName: string | null;
  /** AAAA-MM-DD */
  birthDate: string;
  docIdentType: TipoDocumento | null;
  docIdent: string;
}

export interface NuevoUsuario extends DatosUsuario {
  username: string;
  password: string;
}

export interface Usuario extends DatosUsuario {
  id: string;
  username: string;
  /** False si esta bloqueado o de baja. */
  enabled?: boolean;
  securityRole?: Rol;
  /** Solo en los usuarios de baja. */
  deletedOn?: string;
}
