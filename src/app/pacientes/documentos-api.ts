import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { HISTORIAS_URL } from '../comun/api.config';
import { FormatoDocumento } from '../comun/descargar';
import { Respuesta } from '../comun/modelo';

export const TIPOS = {
  INFORME: 'Informe',
  PRUEBA: 'Prueba',
  CONSENTIMIENTO: 'Consentimiento',
  OTRO: 'Otro',
} as const;
export type Tipo = keyof typeof TIPOS;

export interface DatosDocumento {
  nombre: string;
  tipo: Tipo;
  /** Lo ve tambien el paciente. */
  compartido: boolean;
}

export interface Documento extends DatosDocumento {
  id: number;
  formato: FormatoDocumento;
  /** En bytes. */
  tamano: number;
  subido: string;
  autor: string;
  version: number;
}

@Injectable({ providedIn: 'root' })
export class DocumentosApi {
  private readonly http = inject(HttpClient);

  lista(paciente: string): Observable<Documento[]> {
    return this.http
      .get<Respuesta<Documento[]>>(this.url(paciente))
      .pipe(map((respuesta) => respuesta.root));
  }

  contenido(paciente: string, id: number): Observable<Blob> {
    return this.http.get(`${this.url(paciente)}/${id}/contenido`, { responseType: 'blob' });
  }

  subir(paciente: string, datos: DatosDocumento, archivo: File): Observable<unknown> {
    const partes = new FormData();
    partes.append('datos', new Blob([JSON.stringify(datos)], { type: 'application/json' }));
    partes.append('archivo', archivo);
    return this.http.post(this.url(paciente), partes);
  }

  modificar(
    paciente: string,
    { id, version }: Documento,
    datos: DatosDocumento,
  ): Observable<unknown> {
    return this.http.put(`${this.url(paciente)}/${id}`, { ...datos, version });
  }

  borrar(paciente: string, id: number): Observable<unknown> {
    return this.http.delete(`${this.url(paciente)}/${id}`);
  }

  private url(paciente: string): string {
    return `${HISTORIAS_URL}/${encodeURIComponent(paciente)}/documentos`;
  }
}
