import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ALaVista } from '../comun/a-la-vista';
import { Tamano, descargar } from '../comun/descargar';
import { mensajeDeError } from '../comun/usuarios-api';
import { TIPOS } from '../pacientes/documentos-api';
import { MiCuestionario, MiDocumento, MiEspacioApi } from './mi-espacio-api';

/** Lo que comparte con un paciente su terapeuta. */
@Component({
  selector: 'usr-mi-espacio',
  imports: [ALaVista, DatePipe, MatButtonModule, MatProgressBarModule, RouterLink, Tamano],
  template: `
    <div class="cabecera"><h1 class="acento">Mi espacio</h1></div>
    @if (error()) {
      <div class="error" role="alert" usrALaVista>
        {{ error() }}
        @if (!cuestionarios()) {
          <button matButton type="button" (click)="cargar()">Reintentar</button>
        }
      </div>
    }
    @if (ocupado()) {
      <mat-progress-bar mode="indeterminate" aria-label="Cargando" />
    }
    @if (cuestionarios(); as lista) {
      <section class="cuestionarios">
        <h2 class="acento">Cuestionarios</h2>
        <ul class="lista">
          @for (c of lista; track c.id) {
            <li>
              <div>
                <h3>{{ c.nombre }}</h3>
                <p class="detalle">
                  @if (c.contestado) {
                    Contestado el {{ c.contestado | date: 'dd/MM/yyyy' }}
                  } @else {
                    Pendiente desde el {{ c.enviado | date: 'dd/MM/yyyy' }}
                  }
                </p>
              </div>
              @if (!c.contestado) {
                <a
                  matButton="filled"
                  [routerLink]="['cuestionarios', c.id]"
                  [attr.aria-label]="'Contestar ' + c.nombre"
                  >Contestar</a
                >
              }
            </li>
          } @empty {
            <li><p>No tienes cuestionarios.</p></li>
          }
        </ul>
      </section>
    }
    @if (documentos(); as lista) {
      <section>
        <h2 class="acento">Documentos</h2>
        <ul class="lista">
          @for (d of lista; track d.id) {
            <li>
              <div>
                <h3>{{ d.nombre }}</h3>
                <p class="detalle">
                  {{ tipos[d.tipo] }} · {{ d.formato }}, {{ d.tamano | tamano }} ·
                  {{ d.subido | date: 'dd/MM/yyyy' }}
                </p>
              </div>
              <button
                matButton="outlined"
                type="button"
                [attr.aria-label]="'Descargar ' + d.nombre"
                [disabled]="ocupado()"
                (click)="abrir(d)"
              >
                Descargar
              </button>
            </li>
          } @empty {
            <li><p>Tu terapeuta todavía no ha compartido ningún documento contigo.</p></li>
          }
        </ul>
      </section>
    }
  `,
  styles: `
    .lista li:last-child {
      border: 0;
    }
    .cuestionarios {
      background: var(--psi-acento-fondo);
    }
  `,
  styleUrls: ['../comun/pagina.scss', '../comun/tarjeta.scss'],
})
export class MiEspacio {
  private readonly api = inject(MiEspacioApi);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly tipos = TIPOS;
  protected readonly cuestionarios = signal<MiCuestionario[] | undefined>(undefined);
  protected readonly documentos = signal<MiDocumento[] | undefined>(undefined);
  protected readonly ocupado = signal(false);
  protected readonly error = signal('');

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.ocupado.set(true);
    this.error.set('');
    forkJoin([this.api.cuestionarios(), this.api.documentos()])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ([cuestionarios, documentos]) => {
          // Primero los que hay que contestar.
          this.cuestionarios.set([
            ...cuestionarios.filter((c) => !c.contestado),
            ...cuestionarios.filter((c) => c.contestado),
          ]);
          this.documentos.set(documentos);
          this.ocupado.set(false);
        },
        error: (error) => this.fallo(error),
      });
  }

  protected abrir(documento: MiDocumento): void {
    this.ocupado.set(true);
    this.error.set('');
    this.api
      .contenido(documento.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (contenido) => {
          descargar(contenido, documento);
          this.ocupado.set(false);
        },
        error: (error) => this.fallo(error),
      });
  }

  private fallo(error: unknown): void {
    this.error.set(mensajeDeError(error));
    this.ocupado.set(false);
  }
}
