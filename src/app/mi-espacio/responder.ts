import { Component, DestroyRef, ElementRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatRadioModule } from '@angular/material/radio';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ALaVista } from '../comun/a-la-vista';
import { ConCambios, avisarAlCerrar } from '../comun/cambios';
import { mensajeDeError } from '../comun/usuarios-api';
import { MiEspacioApi, Preguntas } from './mi-espacio-api';

/** Un paciente contesta un cuestionario. No se le dice la puntuacion: se la explica su terapeuta. */
@Component({
  selector: 'usr-responder',
  imports: [
    ALaVista,
    MatButtonModule,
    MatProgressBarModule,
    MatRadioModule,
    ReactiveFormsModule,
    RouterLink,
  ],
  template: `
    <div class="cabecera">
      <h1 class="acento">{{ cuestionario()?.nombre ?? 'Cuestionario' }}</h1>
      <a matButton routerLink="../..">Volver a mi espacio</a>
    </div>
    @if (ocupado()) {
      <mat-progress-bar mode="indeterminate" aria-label="Cargando" />
    }
    @if (cuestionario(); as c) {
      <p class="aviso">
        Tu terapeuta no ve las respuestas en el momento en que las envías. Si estás en peligro o
        piensas en hacerte daño, llama al 024 o al 112: atienden a cualquier hora.
      </p>
      <p class="instrucciones">{{ c.instrucciones }}</p>
      <form [formGroup]="form" (ngSubmit)="enviar(c)" novalidate>
        @for (pregunta of c.preguntas; track $index; let i = $index) {
          <section [class.falta]="falta(i)">
            <h2 [id]="'pregunta-' + i">{{ i + 1 }}. {{ pregunta }}</h2>
            <mat-radio-group
              [attr.aria-labelledby]="'pregunta-' + i"
              [formControl]="respuestas.controls[i]"
            >
              @for (opcion of c.opciones; track $index) {
                <mat-radio-button [value]="$index">{{ opcion }}</mat-radio-button>
              }
            </mat-radio-group>
            @if (falta(i)) {
              <p class="requerida">Elige una respuesta</p>
            }
          </section>
        }
        @if (error()) {
          <div class="error" role="alert" usrALaVista>{{ error() }}</div>
        }
        <p>Cuando las envíes ya no podrás cambiarlas.</p>
        <div class="acciones">
          <button matButton="filled" type="submit" [disabled]="ocupado()">Enviar respuestas</button>
          <a matButton routerLink="../..">Cancelar</a>
        </div>
      </form>
    } @else if (error()) {
      <div class="error" role="alert">{{ error() }}</div>
    }
  `,
  styleUrls: ['../comun/pagina.scss', '../comun/tarjeta.scss', './responder.scss'],
})
export class Responder implements ConCambios {
  private readonly api = inject(MiEspacioApi);
  private readonly avisos = inject(MatSnackBar);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly router = inject(Router);
  private readonly ruta = inject(ActivatedRoute);

  protected readonly cuestionario = signal<Preguntas | undefined>(undefined);
  protected readonly respuestas = new FormArray<FormControl<number | null>>([]);
  protected readonly form = new FormGroup({ respuestas: this.respuestas });
  protected readonly ocupado = signal(true);
  protected readonly error = signal('');

  constructor() {
    avisarAlCerrar(this);
    this.api
      .preguntas(this.ruta.snapshot.paramMap.get('id')!)
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe({
        next: (cuestionario) => {
          cuestionario.preguntas.forEach(() =>
            this.respuestas.push(new FormControl<number | null>(null, Validators.required)),
          );
          this.cuestionario.set(cuestionario);
          this.ocupado.set(false);
        },
        error: (error) => this.fallo(error),
      });
  }

  hayCambios(): boolean {
    return this.respuestas.dirty;
  }

  protected falta(i: number): boolean {
    const { invalid, touched } = this.respuestas.controls[i];
    return invalid && touched;
  }

  protected enviar({ id }: Preguntas): void {
    if (this.ocupado()) return;
    if (this.respuestas.invalid) {
      this.respuestas.markAllAsTouched();
      const primera = this.respuestas.controls.findIndex((respuesta) => respuesta.invalid);
      this.elemento
        .querySelectorAll('mat-radio-group')
        [primera].querySelector<HTMLInputElement>('input')
        ?.focus();
      return;
    }
    this.ocupado.set(true);
    this.error.set('');
    this.api.responder(id, this.respuestas.getRawValue() as number[]).subscribe({
      next: () => {
        this.respuestas.markAsPristine();
        this.avisos.open('Respuestas enviadas. Gracias', undefined, { duration: 4000 });
        this.router.navigate(['../..'], { relativeTo: this.ruta });
      },
      error: (error) => this.fallo(error),
    });
  }

  private fallo(error: unknown): void {
    this.error.set(mensajeDeError(error));
    this.ocupado.set(false);
  }
}
