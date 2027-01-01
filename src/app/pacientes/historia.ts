import { CdkTextareaAutosize } from '@angular/cdk/text-field';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { filter } from 'rxjs';
import { ALaVista } from '../comun/a-la-vista';
import { ConCambios, descartarCambios } from '../comun/cambios';
import { hoy, noFutura, obligatorio, senalarErrores } from '../comun/formularios';
import { Pagina } from '../comun/modelo';
import { mensajeDeError } from '../comun/usuarios-api';
import { Entrada, Paciente, PacientesApi } from './pacientes-api';

const POR_PAGINA = 10;

/** Anotaciones en la historia de un paciente. Escribe en ella su terapeuta; Nietzsche solo la lee. */
@Component({
  selector: 'usr-historia',
  imports: [
    ALaVista,
    CdkTextareaAutosize,
    DatePipe,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatPaginatorModule,
    MatProgressBarModule,
    NgTemplateOutlet,
    ReactiveFormsModule,
  ],
  templateUrl: './historia.html',
  styleUrls: ['../comun/pagina.scss', './historia.scss', './apartado.scss'],
})
export class Historia implements ConCambios, OnInit {
  private readonly api = inject(PacientesApi);
  private readonly avisos = inject(MatSnackBar);
  private readonly dialogo = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);
  private numero = 0;

  readonly paciente = input.required<Paciente>();
  /** AAAA-MM-DD. Si puede escribir, empieza con una anotacion de ese dia. */
  readonly anotar = input<string | null>(null);

  protected readonly pagina = signal<Pagina<Entrada> | undefined>(undefined);
  /** La anotacion que se esta escribiendo. Con `entrada` null es nueva. */
  protected readonly editando = signal<{ entrada: Entrada | null } | undefined>(undefined);
  protected readonly ocupado = signal(false);
  protected readonly error = signal('');
  protected readonly hoy = hoy;
  protected readonly form = new FormGroup({
    fecha: new FormControl('', { nonNullable: true, validators: [obligatorio, noFutura] }),
    texto: new FormControl('', { nonNullable: true, validators: obligatorio }),
  });

  ngOnInit(): void {
    const fecha = this.anotar();
    if (this.paciente().esTerapeuta && fecha && /^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
      this.editar(null, fecha);
    }
    this.cargar();
  }

  hayCambios(): boolean {
    return !!this.editando() && this.form.dirty;
  }

  protected cargar(): void {
    this.ocupado.set(true);
    this.error.set('');
    this.api
      .entradas(this.paciente().id, this.numero, POR_PAGINA)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (pagina) => {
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

  protected editar(entrada: Entrada | null, fecha = hoy()): void {
    this.form.reset({ fecha: entrada?.fecha ?? fecha, texto: entrada?.texto ?? '' });
    this.error.set('');
    this.editando.set({ entrada });
  }

  protected guardar(formulario: HTMLElement): void {
    const editando = this.editando();
    if (this.ocupado() || !editando) return;
    if (this.form.invalid) {
      senalarErrores(this.form, formulario);
      return;
    }
    this.ocupado.set(true);
    this.error.set('');
    this.api
      .guardarEntrada(this.paciente().id, this.form.getRawValue(), editando.entrada)
      .subscribe({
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
    descartarCambios(this, this.dialogo)
      .pipe(filter(Boolean))
      .subscribe(() => this.cerrar());
  }

  /** Sin preguntar. */
  cerrar(): void {
    this.error.set('');
    this.editando.set(undefined);
  }

  private fallo(error: unknown): void {
    this.error.set(mensajeDeError(error));
    this.ocupado.set(false);
  }
}
