import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { filter } from 'rxjs';
import { ALaVista } from '../comun/a-la-vista';
import { Confirmar, Pregunta } from '../comun/confirmar';
import { Tamano, descargar } from '../comun/descargar';
import { mensajeDeError } from '../comun/usuarios-api';
import { Documento, DocumentosApi, TIPOS } from './documentos-api';
import { EditarDocumento } from './editar-documento';
import { Paciente } from './pacientes-api';

/** Los de un paciente. Los sube su terapeuta; Nietzsche solo los ve. */
@Component({
  selector: 'usr-documentos',
  imports: [ALaVista, DatePipe, MatButtonModule, MatIconModule, MatProgressBarModule, Tamano],
  template: `
    <div class="cabecera">
      <h2>Documentos</h2>
      @if (paciente().esTerapeuta) {
        <button matButton="filled" type="button" (click)="editar()">Subir documento</button>
      }
    </div>
    @if (error()) {
      <div class="error" role="alert" usrALaVista>
        {{ error() }}
        @if (!documentos()) {
          <button matButton type="button" (click)="cargar()">Reintentar</button>
        }
      </div>
    }
    @if (ocupado()) {
      <mat-progress-bar mode="indeterminate" aria-label="Cargando documentos" />
    }
    @if (documentos(); as lista) {
      <ul class="lista">
        @for (documento of lista; track documento.id) {
          <li>
            <div>
              <h3>
                {{ documento.nombre }}
                @if (documento.compartido) {
                  <span class="marca">Compartido</span>
                }
              </h3>
              <p class="detalle">
                {{ tipos[documento.tipo] }} · {{ documento.formato }},
                {{ documento.tamano | tamano }} · Subido por {{ documento.autor }} el
                {{ documento.subido | date: 'dd/MM/yyyy' }}
              </p>
            </div>
            <div>
              <button
                matIconButton
                type="button"
                [attr.aria-label]="'Descargar ' + documento.nombre"
                [disabled]="ocupado()"
                (click)="abrir(documento)"
              >
                <mat-icon>download</mat-icon>
              </button>
              @if (paciente().esTerapeuta) {
                <button
                  matIconButton
                  type="button"
                  [attr.aria-label]="'Modificar ' + documento.nombre"
                  [disabled]="ocupado()"
                  (click)="editar(documento)"
                >
                  <mat-icon>edit</mat-icon>
                </button>
                <button
                  matIconButton
                  type="button"
                  [attr.aria-label]="'Borrar ' + documento.nombre"
                  [disabled]="ocupado()"
                  (click)="borrar(documento)"
                >
                  <mat-icon>delete</mat-icon>
                </button>
              }
            </div>
          </li>
        } @empty {
          <li><p>Este paciente todavía no tiene documentos.</p></li>
        }
      </ul>
    }
  `,
  styleUrls: ['../comun/pagina.scss', '../comun/tarjeta.scss', './apartado.scss'],
})
export class Documentos implements OnInit {
  private readonly api = inject(DocumentosApi);
  private readonly avisos = inject(MatSnackBar);
  private readonly dialogo = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);

  readonly paciente = input.required<Paciente>();

  protected readonly tipos = TIPOS;
  protected readonly documentos = signal<Documento[] | undefined>(undefined);
  protected readonly ocupado = signal(false);
  protected readonly error = signal('');

  ngOnInit(): void {
    this.cargar();
  }

  protected cargar(): void {
    this.empezar();
    this.api
      .lista(this.paciente().id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (documentos) => {
          this.documentos.set(documentos);
          this.ocupado.set(false);
        },
        error: (error) => this.fallo(error),
      });
  }

  protected abrir(documento: Documento): void {
    this.empezar();
    this.api
      .contenido(this.paciente().id, documento.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (contenido) => {
          descargar(contenido, documento);
          this.ocupado.set(false);
        },
        error: (error) => this.fallo(error),
      });
  }

  protected editar(documento?: Documento): void {
    this.dialogo
      .open<EditarDocumento, unknown, boolean>(EditarDocumento, {
        data: { paciente: this.paciente().id, documento },
        width: '480px',
      })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => this.hecho(documento ? 'Documento modificado' : 'Documento subido'));
  }

  protected borrar(documento: Documento): void {
    this.dialogo
      .open<Confirmar, Pregunta, boolean>(Confirmar, {
        data: {
          titulo: 'Borrar documento',
          texto: `¿Quieres borrar «${documento.nombre}»? ${
            documento.compartido ? 'El paciente también dejará de verlo.' : ''
          }`,
          accion: 'Borrar',
        },
      })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => {
        this.empezar();
        this.api.borrar(this.paciente().id, documento.id).subscribe({
          next: () => this.hecho('Documento borrado'),
          error: (error) => this.fallo(error),
        });
      });
  }

  private hecho(mensaje: string): void {
    this.avisos.open(mensaje, undefined, { duration: 4000 });
    this.cargar();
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
