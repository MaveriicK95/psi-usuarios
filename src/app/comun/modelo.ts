export type Grupo = 'PROFESIONAL' | 'CLIENTE';
export type TipoDocumento = 'NIF' | 'NIE' | 'CIF' | 'PASAPORTE';

export const GRUPOS: { valor: Grupo; texto: string }[] = [
  { valor: 'PROFESIONAL', texto: 'Profesionales' },
  { valor: 'CLIENTE', texto: 'Clientes' },
];

/** Por ejemplo, medicina o paciente. */
export interface TipoUsuario {
  code: string;
  group: Grupo;
  name: string;
  /** Null en los anteriores a guardar las fechas. */
  createdOn?: string | null;
  updatedOn?: string | null;
  /** Si esta eliminado, no se puede asignar. */
  deletedOn?: string | null;
  /** False en los que dan acceso a la gestion de usuarios. */
  removable?: boolean;
}

/** Los que tienen algun tipo, para agruparlos en un desplegable. */
export function agruparTipos(tipos: TipoUsuario[]) {
  return GRUPOS.map((grupo) => ({
    ...grupo,
    tipos: tipos.filter((tipo) => tipo.group === grupo.valor),
  })).filter((grupo) => grupo.tipos.length);
}

export interface RolesUsuario {
  /** Codigos de los tipos. Pueden ser de los dos grupos. */
  types: string[];
  /** Solo para profesionales. */
  admin: boolean;
  /** Este y el siguiente solo los ve y los envia un superusuario. */
  socrates?: boolean;
  nietzsche?: boolean;
}

/** Lo que puede hacer quien ha iniciado sesion. */
export interface Permisos {
  /** Puede crear y cambiar roles y cambiar a otros administradores. */
  admin: boolean;
  /** Es Socrates o Nietzsche: puede dar y quitar los permisos. */
  superuser?: boolean;
  /** Ve todos los pacientes y les asigna terapeuta. */
  nietzsche?: boolean;
}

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
  /** Codigos de los tipos y de los permisos. */
  roles: string[];
}

export type Estado = 'ALTA' | 'BLOQUEADO' | 'BAJA';

export interface Filtros {
  buscar: string;
  /** Basta con tener uno de ellos. */
  rol: string[];
  estado: Estado | '';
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
  types: string[];
  socrates?: boolean;
  nietzsche?: boolean;
}

export interface Terapeuta {
  id: string;
  nombre: string;
}

export interface Usuario extends DatosUsuario {
  id: string;
  username: string;
  /** False si esta bloqueado o de baja. */
  enabled?: boolean;
  types?: string[];
  admin?: boolean;
  /** Este y el siguiente solo los recibe un superusuario. */
  socrates?: boolean;
  nietzsche?: boolean;
  /** Si es un paciente que ya lo tiene. */
  terapeuta?: Terapeuta;
  hasImage?: boolean;
  /** La cuenta solo existe en Keycloak: no tiene datos personales. Solo en el perfil propio. */
  soloKeycloak?: boolean;
  /** Solo en los usuarios de baja. */
  deletedOn?: string;
}
