import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { USUARIOS_URL } from './api.config';
import {
  DatosUsuario,
  Filtros,
  Grupo,
  NuevoUsuario,
  Pagina,
  Permisos,
  Respuesta,
  ResumenUsuario,
  RolesUsuario,
  TipoUsuario,
  Usuario,
} from './modelo';

/** En lugar de un id, quien ha iniciado sesion. Es lo unico que puede usar quien no gestiona usuarios. */
export const USUARIO_PROPIO = 'yo';

/** El token lo anade psi, que es quien tiene la sesion. */
@Injectable({ providedIn: 'root' })
export class UsuariosApi {
  private readonly http = inject(HttpClient);

  pagina(
    page: number,
    size: number,
    { buscar, rol, estado }: Filtros,
  ): Observable<Pagina<ResumenUsuario>> {
    return this.http
      .get<Respuesta<Pagina<ResumenUsuario>>>(`${USUARIOS_URL}/paginado`, {
        params: { page, size, ...(buscar && { buscar }), rol, ...(estado && { estado }) },
      })
      .pipe(map((respuesta) => respuesta.root));
  }

  usuario(id: string): Observable<Usuario> {
    return this.http.get<Respuesta<Usuario>>(this.url(id)).pipe(map((respuesta) => respuesta.root));
  }

  crear(usuario: NuevoUsuario, admin: boolean): Observable<Usuario> {
    const operacion = admin ? 'crearAdministradorCompleto' : 'crearUsuarioCompleto';
    return this.http
      .post<Respuesta<Usuario>>(`${USUARIOS_URL}/${operacion}`, usuario)
      .pipe(map((respuesta) => respuesta.root));
  }

  modificar(id: string, datos: DatosUsuario): Observable<unknown> {
    return this.http.put(this.url(id), datos);
  }

  imagen(id: string): Observable<Blob> {
    return this.http.get(this.url(id, 'imagen'), { responseType: 'blob' });
  }

  cambiarImagen(id: string, imagen: Blob): Observable<unknown> {
    const datos = new FormData();
    datos.append('imagen', imagen, 'imagen.jpg');
    return this.http.put(this.url(id, 'imagen'), datos);
  }

  borrarImagen(id: string): Observable<unknown> {
    return this.http.delete(this.url(id, 'imagen'));
  }

  bloquear(id: string): Observable<unknown> {
    return this.http.put(this.url(id, 'bloquear'), null);
  }

  desbloquear(id: string): Observable<unknown> {
    return this.http.put(this.url(id, 'desbloquear'), null);
  }

  cambiarRoles(id: string, roles: RolesUsuario): Observable<unknown> {
    return this.http.put(this.url(id, 'roles'), roles);
  }

  permisos(): Observable<Permisos> {
    return this.http
      .get<Respuesta<Permisos>>(`${USUARIOS_URL}/permisos`)
      .pipe(map((respuesta) => respuesta.root));
  }

  tipos(): Observable<TipoUsuario[]> {
    return this.http
      .get<Respuesta<TipoUsuario[]>>(`${USUARIOS_URL}/tipos`)
      .pipe(map((respuesta) => respuesta.root));
  }

  crearTipo(group: Grupo, name: string): Observable<unknown> {
    return this.http.post(`${USUARIOS_URL}/tipos`, { group, name });
  }

  renombrarTipo(code: string, name: string): Observable<unknown> {
    return this.http.put(this.url('tipos', code), { name });
  }

  eliminarTipo(code: string): Observable<unknown> {
    return this.http.delete(this.url('tipos', code));
  }

  reactivarTipo(code: string): Observable<unknown> {
    return this.http.put(`${this.url('tipos', code)}/reactivar`, null);
  }

  cambiarContrasena(id: string, password: string): Observable<unknown> {
    return this.http.put(this.url(id, 'contrasena'), { password });
  }

  /** La de quien ha iniciado sesion. Las demas sesiones que tenga abiertas se cierran. */
  cambiarContrasenaPropia(current: string, password: string): Observable<unknown> {
    return this.http.put(this.url(USUARIO_PROPIO, 'contrasena'), { current, password });
  }

  darDeBaja(id: string): Observable<unknown> {
    return this.http.delete(this.url(id));
  }

  reactivar(id: string): Observable<unknown> {
    return this.http.put(this.url(id, 'reactivar'), null);
  }

  private url(id: string, operacion?: string): string {
    const usuario = `${USUARIOS_URL}/${encodeURIComponent(id)}`;
    return operacion ? `${usuario}/${operacion}` : usuario;
  }
}

/** El microservicio ya explica el motivo en `message`. */
export function mensajeDeError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No se puede conectar con el servicio.';
    if (error.status === 401) return 'La sesión no es válida. Vuelve a entrar.';
    if (error.error?.message) return error.error.message;
    if (error.status === 403) return 'No tienes permiso para hacer esto.';
  }
  return 'Ha ocurrido un error inesperado.';
}
