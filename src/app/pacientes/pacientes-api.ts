import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { HISTORIAS_URL, USUARIOS_URL } from '../comun/api.config';
import { Pagina, Respuesta, ResumenUsuario, Terapeuta } from '../comun/modelo';

export interface Paciente {
  id: string;
  nombre: string;
  apellido1: string;
  apellido2: string | null;
  dni: string;
  terapeuta: Terapeuta | null;
  /** Lo es quien ha iniciado sesion: puede escribir en la historia, y no solo leerla. */
  esTerapeuta: boolean;
}

/** Anotacion en la historia de un paciente. */
export interface Entrada {
  id: number;
  /** AAAA-MM-DD */
  fecha: string;
  texto: string;
  autor: string;
  modificadaPor: string | null;
  modificada: string | null;
  /** Se devuelve al modificarla, para no pisar los cambios de otra persona. */
  version: number;
}

/** Los pacientes estan en users y sus historias, en historias. */
@Injectable({ providedIn: 'root' })
export class PacientesApi {
  private readonly http = inject(HttpClient);

  pagina(
    page: number,
    size: number,
    buscar: string,
    sinTerapeuta: boolean,
  ): Observable<Pagina<Paciente>> {
    return this.pedir(`${USUARIOS_URL}/pacientes`, {
      page,
      size,
      ...(buscar && { buscar }),
      ...(sinTerapeuta && { sinTerapeuta }),
    });
  }

  paciente(id: string): Observable<Paciente> {
    return this.pedir(`${USUARIOS_URL}/pacientes/${encodeURIComponent(id)}`);
  }

  /** Los que pueden ser terapeutas. */
  medicos(buscar: string): Observable<ResumenUsuario[]> {
    return this.pedir<Pagina<ResumenUsuario>>(`${USUARIOS_URL}/paginado`, {
      page: 0,
      size: 20,
      rol: 'PSYCHO_PROFESIONAL_MEDICINA',
      estado: 'ALTA',
      ...(buscar && { buscar }),
    }).pipe(map((pagina) => pagina.content));
  }

  cambiarTerapeuta(id: string, terapeuta: string): Observable<unknown> {
    return this.http.put(`${USUARIOS_URL}/pacientes/${encodeURIComponent(id)}/terapeuta`, {
      terapeuta,
    });
  }

  entradas(id: string, page: number, size: number): Observable<Pagina<Entrada>> {
    return this.pedir(this.url(id), { page, size });
  }

  guardarEntrada(
    id: string,
    datos: { fecha: string; texto: string },
    actual: Entrada | null,
  ): Observable<unknown> {
    return actual
      ? this.http.put(`${this.url(id)}/${actual.id}`, { ...datos, version: actual.version })
      : this.http.post(this.url(id), datos);
  }

  private url(id: string): string {
    return `${HISTORIAS_URL}/${encodeURIComponent(id)}/entradas`;
  }

  private pedir<T>(url: string, params?: Record<string, string | number | boolean>): Observable<T> {
    return this.http.get<Respuesta<T>>(url, { params }).pipe(map((respuesta) => respuesta.root));
  }
}
