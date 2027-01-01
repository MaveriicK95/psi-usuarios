import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { CUESTIONARIOS_URL, HISTORIAS_URL } from '../comun/api.config';
import { Respuesta } from '../comun/modelo';

/** Que significa un total. Los dos extremos entran. */
export interface Rango {
  desde: number;
  hasta: number;
  texto: string;
}

export interface Contenido {
  instrucciones: string;
  /** Con `alerta`, avisa si la respuesta tiene puntos. */
  preguntas: { texto: string; alerta: boolean }[];
  /** Las mismas para todas las preguntas. */
  opciones: { texto: string; puntos: number }[];
  rangos: Rango[];
}

/** Uno que se puede enviar. */
export interface Cuestionario {
  id: number;
  nombre: string;
  /** Null si viene hecho. */
  autor: string | null;
  contenido: Contenido;
  maximo: number;
  puedeCambiar: boolean;
  version: number;
}

/** Uno enviado a un paciente. */
export interface Envio {
  id: number;
  /** El mismo en todos los envios de ese cuestionario. */
  cuestionario: number;
  nombre: string;
  enviado: string;
  autor: string;
  /** Null hasta que contesta, igual que la puntuacion. */
  contestado: string | null;
  puntuacion: number | null;
  maximo: number;
  rango: string | null;
  rangos: Rango[];
  /** Ha respondido algo que conviene mirar cuanto antes. */
  alerta: boolean;
}

export interface Respuestas {
  cuestionario: Envio;
  instrucciones: string;
  respuestas: { pregunta: string; respuesta: string; puntos: number; alerta: boolean }[];
}

@Injectable({ providedIn: 'root' })
export class CuestionariosApi {
  private readonly http = inject(HttpClient);

  lista(): Observable<Cuestionario[]> {
    return this.pedir(CUESTIONARIOS_URL);
  }

  cuestionario(id: string): Observable<Cuestionario> {
    return this.pedir(`${CUESTIONARIOS_URL}/${encodeURIComponent(id)}`);
  }

  guardar(
    datos: Contenido & { nombre: string },
    actual: Cuestionario | undefined,
  ): Observable<unknown> {
    return actual
      ? this.http.put(`${CUESTIONARIOS_URL}/${actual.id}`, { ...datos, version: actual.version })
      : this.http.post(CUESTIONARIOS_URL, datos);
  }

  borrar(id: number): Observable<unknown> {
    return this.http.delete(`${CUESTIONARIOS_URL}/${id}`);
  }

  enviados(paciente: string): Observable<Envio[]> {
    return this.pedir(this.url(paciente));
  }

  respuestas(paciente: string, id: number): Observable<Respuestas> {
    return this.pedir(`${this.url(paciente)}/${id}`);
  }

  /** Da `false` si no se ha podido avisar al paciente por correo. Queda enviado igual. */
  enviar(paciente: string, cuestionario: number): Observable<boolean> {
    return this.http
      .post<Respuesta<{ avisado: boolean }>>(this.url(paciente), { cuestionario })
      .pipe(map((respuesta) => respuesta.root.avisado));
  }

  cancelar(paciente: string, id: number): Observable<unknown> {
    return this.http.delete(`${this.url(paciente)}/${id}`);
  }

  private url(paciente: string): string {
    return `${HISTORIAS_URL}/${encodeURIComponent(paciente)}/cuestionarios`;
  }

  private pedir<T>(url: string): Observable<T> {
    return this.http.get<Respuesta<T>>(url).pipe(map((respuesta) => respuesta.root));
  }
}
