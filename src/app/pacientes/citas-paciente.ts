import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { CITAS_URL } from '../comun/api.config';
import { Respuesta } from '../comun/modelo';

const DIAS = 90;

export interface Cita {
  id: number;
  nombre: string;
  inicio: string;
  fin: string;
  estado: string;
  organizador: { id: string };
  asistentes: { id: string }[];
}

/** Estan en schedule, que solo devuelve las que puede ver quien pregunta. */
@Injectable({ providedIn: 'root' })
export class CitasPaciente {
  private readonly http = inject(HttpClient);

  /** Las de los proximos meses que siguen en pie, por orden. */
  proximas(paciente: string): Observable<Cita[]> {
    const desde = new Date();
    const hasta = new Date(desde);
    hasta.setDate(hasta.getDate() + DIAS);
    return this.http
      .get<Respuesta<{ citas: Cita[] }>>(CITAS_URL, {
        params: { desde: desde.toISOString(), hasta: hasta.toISOString() },
      })
      .pipe(
        map(({ root }) =>
          root.citas
            .filter(
              ({ estado, organizador, asistentes }) =>
                ['PENDIENTE', 'CONFIRMADA'].includes(estado) &&
                [organizador, ...asistentes].some(({ id }) => id === paciente),
            )
            .sort((a, b) => a.inicio.localeCompare(b.inicio)),
        ),
      );
  }
}
