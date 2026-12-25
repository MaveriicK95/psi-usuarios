import { CdkTextareaAutosize } from '@angular/cdk/text-field';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable, filter, forkJoin, map, of } from 'rxjs';
import { Confirmar, Pregunta } from '../comun/confirmar';
import { obligatorio } from '../comun/formularios';
import { Pagina } from '../comun/modelo';
import { mensajeDeError } from '../comun/usuarios-api';
import { ElegirTerapeuta } from './elegir-terapeuta';
import { Entrada, Paciente, PacientesApi } from './pacientes-api';

const POR_PAGINA = 10;

/** Historia de un paciente. Escribe en ella su terapeuta; Nietzsche solo la lee. */
@Component({
  selector: 'usr-historia',
  imports: [
    CdkTextareaAutosize,
    DatePipe,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatPaginatorModule,
    MatProgressBarModule,
    NgTemplateOutlet,
    ReactiveFormsModule,
    RouterLink,
  ],
  templateUrl: './historia.html',
  styleUrls: ['../comun/pagina.scss', './historia.scss'],
})
export class Historia {
  private readonly api = inject(PacientesApi);
  private readonly avisos = inject(MatSnackBar);
  private readonly dialogo = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly ruta = inject(ActivatedRoute);
  private readonly id = this.ruta.snapshot.paramMap.get('id')!;
  private numero = 0;

  protected readonly paciente = signal<Paciente | undefined>(undefined);
  protected readonly nombre = computed(() => {
    const p = this.paciente();
    return p ? [p.nombre, p.apellido1, p.apellido2].filter(Boolean).join(' ') : 'Paciente';
  });
  protected readonly pagina = signal<Pagina<Entrada> | undefined>(undefined);
  /** La anotacion que se esta escribiendo. Con `entrada` null es nueva. */
  protected readonly editando = signal<{ entrada: Entrada | null } | undefined>(undefined);
  protected readonly ocupado = signal(false);
  protected readonly error = signal('');
  protected readonly form = new FormGroup({
    fecha: new FormControl('', { nonNullable: true, validators: obligatorio }),
    texto: new FormControl('', { nonNullable: true, validators: obligatorio }),
  });

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.ocupado.set(true);
    this.error.set('');
    forkJoin([this.api.paciente(this.id), this.api.entradas(this.id, this.numero, POR_PAGINA)])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ([paciente, pagina]) => {
          this.paciente.set(paciente);
          this.pagina.set(pagina);
          this.ocupado.set(false);
        },
        error: (error) => this.fallo(error),
      });
  }

  protected cambiarPagina(numero: number): void {
    this.numero = numero;
    this.cargar();
  }

  protected editar(entrada: Entrada | null): void {
    // En formato sueco la fecha local sale como AAAA-MM-DD.
    const hoy = new Date().toLocaleDateString('sv-SE');
    this.form.reset({ fecha: entrada?.fecha ?? hoy, texto: entrada?.texto ?? '' });
    this.editando.set({ entrada });
  }

  protected guardar(): void {
    const editando = this.editando();
    if (this.ocupado() || !editando || this.form.invalid) return;
    this.ocupado.set(true);
    this.error.set('');
    this.api.guardarEntrada(this.id, this.form.getRawValue(), editando.entrada).subscribe({
      next: () => {
        this.avisos.open('Anotación guardada', undefined, { duration: 4000 });
        this.editando.set(undefined);
        if (!editando.entrada) this.numero = 0;
        this.cargar();
      },
      // Lo escrito sigue en pantalla.
      error: (error) => this.fallo(error),
    });
  }

  protected cancelar(): void {
    this.puedeSalir()
      .pipe(filter(Boolean))
      .subscribe(() => this.editando.set(undefined));
  }

  /** Pregunta antes de perder algo escrito sin guardar. */
  puedeSalir(): Observable<boolean> {
    if (!this.editando() || this.form.pristine) return of(true);
    return this.dialogo
      .open<Confirmar, Pregunta, boolean>(Confirmar, {
        data: {
          titulo: 'Hay cambios sin guardar',
          texto: 'Si continúas, perderás lo que has escrito.',
          accion: 'Descartar',
        },
      })
      .afterClosed()
      .pipe(map(Boolean));
  }

  protected cambiarTerapeuta(): void {
    const paciente = this.paciente()!;
    this.puedeSalir()
      .pipe(filter(Boolean))
      .subscribe(() => {
        this.editando.set(undefined);
        this.dialogo
          .open<ElegirTerapeuta, Paciente, boolean>(ElegirTerapeuta, { data: paciente })
          .afterClosed()
          .pipe(filter(Boolean))
          .subscribe(() => {
            this.avisos.open('Terapeuta cambiado', undefined, { duration: 4000 });
            // Quien lo era ya no puede ver esta pagina.
            if (paciente.esTerapeuta) this.router.navigate(['..'], { relativeTo: this.ruta });
            else this.cargar();
          });
      });
  }

  private fallo(error: unknown): void {
    this.error.set(mensajeDeError(error));
    this.ocupado.set(false);
  }
}
