import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { filter } from 'rxjs';
import { ALaVista } from '../comun/a-la-vista';
import { Confirmar, Pregunta } from '../comun/confirmar';
import { mensajeDeError } from '../comun/usuarios-api';
import { Paciente } from '../pacientes/pacientes-api';
import { CuestionariosApi, Envio } from './cuestionarios-api';
import { EnviarCuestionario } from './enviar-cuestionario';
import { Evolucion } from './evolucion';
import { VerRespuestas } from './ver-respuestas';

/** Los que se han enviado a un paciente. Los envia su terapeuta; Nietzsche solo los ve. */
@Component({
  selector: 'usr-enviados',
  imports: [ALaVista, DatePipe, Evolucion, MatButtonModule],
  template: `
    <div class="cabecera">
      <h2 class="acento">Cuestionarios</h2>
      @if (paciente().esTerapeuta) {
        <button matButton="filled" type="button" (click)="enviar()">Enviar cuestionario</button>
      }
    </div>
    @if (error()) {
      <div class="error" role="alert" usrALaVista>{{ error() }}</div>
    }
    @for (serie of series(); track serie[0].cuestionario) {
      <section><usr-evolucion [envios]="serie" /></section>
    }
    <ul class="lista">
      @for (envio of envios(); track envio.id) {
        <li>
          <div>
            <h3>{{ envio.nombre }}</h3>
            <p class="detalle">
              @if (envio.contestado) {
                <strong>{{ envio.puntuacion }} de {{ envio.maximo }}</strong>
                @if (envio.rango) {
                  ({{ envio.rango }})
                }
                · Contestado el {{ envio.contestado | date: 'dd/MM/yyyy' }}
                @if (envio.alerta) {
                  <strong class="alerta">· Tiene una respuesta que conviene revisar</strong>
                }
              } @else {
                Pendiente de contestar · Enviado por {{ envio.autor }} el
                {{ envio.enviado | date: 'dd/MM/yyyy' }}
              }
            </p>
          </div>
          @if (envio.contestado) {
            <button
              matButton
              type="button"
              [attr.aria-label]="'Ver respuestas de ' + envio.nombre"
              [disabled]="ocupado()"
              (click)="ver(envio)"
            >
              Ver respuestas
            </button>
          } @else if (paciente().esTerapeuta) {
            <button
              matButton
              type="button"
              [attr.aria-label]="'Retirar ' + envio.nombre"
              [disabled]="ocupado()"
              (click)="cancelar(envio)"
            >
              Retirar
            </button>
          }
        </li>
      } @empty {
        <li><p>Todavía no se le ha enviado ningún cuestionario.</p></li>
      }
    </ul>
  `,
  styleUrls: [
    '../comun/pagina.scss',
    '../comun/tarjeta.scss',
    '../pacientes/apartado.scss',
    './enviados.scss',
  ],
})
export class Enviados {
  private readonly api = inject(CuestionariosApi);
  private readonly avisos = inject(MatSnackBar);
  private readonly dialogo = inject(MatDialog);

  readonly paciente = input.required<Paciente>();
  /** Del mas reciente al mas antiguo. */
  readonly envios = input.required<Envio[]>();
  /** Hay que volver a pedirlos. */
  readonly cambio = output<void>();

  protected readonly ocupado = signal(false);
  protected readonly error = signal('');

  /** Cada cuestionario contestado dos veces o mas, del mas antiguo al mas reciente. */
  protected readonly series = computed(() => {
    const series = new Map<number, Envio[]>();
    for (const envio of this.envios()
      .filter(({ contestado }) => contestado)
      .sort((x, y) => x.contestado!.localeCompare(y.contestado!))) {
      series.set(envio.cuestionario, [...(series.get(envio.cuestionario) ?? []), envio]);
    }
    return [...series.values()].filter((serie) => serie.length > 1);
  });

  protected ver(envio: Envio): void {
    this.empezar();
    this.api.respuestas(this.paciente().id, envio.id).subscribe({
      next: (data) => {
        this.ocupado.set(false);
        this.dialogo.open(VerRespuestas, { data, width: '600px' });
      },
      error: (error) => this.fallo(error),
    });
  }

  protected enviar(): void {
    const pendientes = this.envios()
      .filter((envio) => !envio.contestado)
      .map((envio) => envio.cuestionario);
    this.dialogo
      .open<EnviarCuestionario, unknown, boolean>(EnviarCuestionario, {
        data: { paciente: this.paciente().id, pendientes },
        width: '480px',
      })
      .afterClosed()
      // Si se cancela, no llega un booleano.
      .pipe(filter((avisado) => typeof avisado === 'boolean'))
      .subscribe((avisado) =>
        this.hecho(
          avisado
            ? 'Cuestionario enviado. Hemos avisado al paciente por correo'
            : 'Cuestionario enviado, pero no hemos podido avisar al paciente por correo',
        ),
      );
  }

  protected cancelar(envio: Envio): void {
    this.dialogo
      .open<Confirmar, Pregunta, boolean>(Confirmar, {
        data: {
          titulo: 'Retirar cuestionario',
          texto: `El paciente dejará de ver «${envio.nombre}».`,
          accion: 'Retirar',
        },
      })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => {
        this.empezar();
        this.api.cancelar(this.paciente().id, envio.id).subscribe({
          next: () => {
            this.ocupado.set(false);
            this.hecho('Cuestionario retirado');
          },
          error: (error) => this.fallo(error),
        });
      });
  }

  private hecho(mensaje: string): void {
    this.avisos.open(mensaje, undefined, { duration: 6000 });
    this.cambio.emit();
  }

  private empezar(): void {
    this.ocupado.set(true);
    this.error.set('');
  }

  private fallo(error: unknown): void {
    this.error.set(mensajeDeError(error));
    this.ocupado.set(false);
  }
}
