import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { MI_ESPACIO_URL } from '../comun/api.config';
import { FormatoDocumento } from '../comun/descargar';
import { Respuesta } from '../comun/modelo';
import { Tipo } from '../pacientes/documentos-api';

export interface MiDocumento {
  id: number;
  nombre: string;
  tipo: Tipo;
  formato: FormatoDocumento;
  tamano: number;
  subido: string;
}

export interface MiCuestionario {
  id: number;
  nombre: string;
  enviado: string;
  contestado: string | null;
}

export interface Preguntas {
  id: number;
  nombre: string;
  instrucciones: string;
  preguntas: string[];
  /** Las mismas para todas. */
  opciones: string[];
}

/** Lo de quien ha iniciado sesion: el servicio lo sabe por el token. */
@Injectable({ providedIn: 'root' })
export class MiEspacioApi {
  private readonly http = inject(HttpClient);

  documentos(): Observable<MiDocumento[]> {
    return this.pedir('documentos');
  }

  contenido(id: number): Observable<Blob> {
    return this.http.get(`${MI_ESPACIO_URL}/documentos/${id}/contenido`, { responseType: 'blob' });
  }

  cuestionarios(): Observable<MiCuestionario[]> {
    return this.pedir('cuestionarios');
  }

  preguntas(id: string): Observable<Preguntas> {
    return this.pedir(`cuestionarios/${encodeURIComponent(id)}`);
  }

  /** @param respuestas la posicion de la elegida en cada pregunta */
  responder(id: number, respuestas: number[]): Observable<unknown> {
    return this.http.put(`${MI_ESPACIO_URL}/cuestionarios/${id}/respuestas`, { respuestas });
  }

  private pedir<T>(ruta: string): Observable<T> {
    return this.http
      .get<Respuesta<T>>(`${MI_ESPACIO_URL}/${ruta}`)
      .pipe(map((respuesta) => respuesta.root));
  }
}
