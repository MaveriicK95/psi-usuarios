import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { filter } from 'rxjs';
import { ALaVista } from '../comun/a-la-vista';
import { Confirmar, Pregunta } from '../comun/confirmar';
import { mensajeDeError } from '../comun/usuarios-api';
import { Cuestionario, CuestionariosApi } from './cuestionarios-api';

/** Los que se pueden enviar a los pacientes. */
@Component({
  selector: 'usr-listado-cuestionarios',
  imports: [ALaVista, MatButtonModule, MatProgressBarModule, RouterLink],
  template: `
    <div class="cabecera">
      <h1 class="acento">Cuestionarios</h1>
      <div>
        <a matButton routerLink="..">Volver a pacientes</a>
        <a matButton="filled" routerLink="nuevo">Nuevo cuestionario</a>
      </div>
    </div>
    <p>Se envían desde la ficha de cada paciente. Los ven todos los terapeutas.</p>
    @if (error()) {
      <div class="error" role="alert" usrALaVista>
        {{ error() }}
        @if (!cuestionarios()) {
          <button matButton type="button" (click)="cargar()">Reintentar</button>
        }
      </div>
    }
    @if (ocupado()) {
      <mat-progress-bar mode="indeterminate" aria-label="Cargando cuestionarios" />
    }
    @if (cuestionarios(); as lista) {
      <ul class="lista">
        @for (c of lista; track c.id) {
          <li>
            <div>
              <h3>{{ c.nombre }}</h3>
              <p class="detalle">
                {{ c.contenido.preguntas.length }}
                {{ c.contenido.preguntas.length === 1 ? 'pregunta' : 'preguntas' }} · hasta
                {{ c.maximo }} puntos · {{ c.autor ? 'Creado por ' + c.autor : 'Ya preparado' }}
              </p>
            </div>
            <div>
              <a
                matButton
                [routerLink]="[c.id]"
                [attr.aria-label]="(c.puedeCambiar ? 'Modificar ' : 'Ver ') + c.nombre"
                >{{ c.puedeCambiar ? 'Modificar' : 'Ver' }}</a
              >
              @if (c.puedeCambiar) {
                <button
                  matButton
                  type="button"
                  [attr.aria-label]="'Borrar ' + c.nombre"
                  [disabled]="ocupado()"
                  (click)="borrar(c)"
                >
                  Borrar
                </button>
              }
            </div>
          </li>
        } @empty {
          <li><p>Todavía no hay ninguno.</p></li>
        }
      </ul>
    }
  `,
  styleUrls: ['../comun/pagina.scss', '../comun/tarjeta.scss'],
})
export class ListadoCuestionarios {
  private readonly api = inject(CuestionariosApi);
  private readonly avisos = inject(MatSnackBar);
  private readonly dialogo = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly cuestionarios = signal<Cuestionario[] | undefined>(undefined);
  protected readonly ocupado = signal(false);
  protected readonly error = signal('');

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.ocupado.set(true);
    this.error.set('');
    this.api
      .lista()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (lista) => {
          this.cuestionarios.set(lista);
          this.ocupado.set(false);
        },
        error: (error) => this.fallo(error),
      });
  }

  protected borrar({ id, nombre }: Cuestionario): void {
    this.dialogo
      .open<Confirmar, Pregunta, boolean>(Confirmar, {
        data: {
          titulo: 'Borrar cuestionario',
          texto: `«${nombre}» ya no se podrá enviar. Los que ya se han enviado se conservan.`,
          accion: 'Borrar',
        },
      })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => {
        this.ocupado.set(true);
        this.error.set('');
        this.api.borrar(id).subscribe({
          next: () => {
            this.avisos.open('Cuestionario borrado', undefined, { duration: 4000 });
            this.cargar();
          },
          error: (error) => this.fallo(error),
        });
      });
  }

  private fallo(error: unknown): void {
    this.error.set(mensajeDeError(error));
    this.ocupado.set(false);
  }
}
