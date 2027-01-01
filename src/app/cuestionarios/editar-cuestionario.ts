import { CdkTextareaAutosize } from '@angular/cdk/text-field';
import { Component, DestroyRef, ElementRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ALaVista } from '../comun/a-la-vista';
import { ConCambios, avisarAlCerrar } from '../comun/cambios';
import { obligatorio, senalarErrores } from '../comun/formularios';
import { mensajeDeError } from '../comun/usuarios-api';
import { Contenido, Cuestionario, CuestionariosApi, Rango } from './cuestionarios-api';

const texto = (valor = '') =>
  new FormControl(valor, { nonNullable: true, validators: obligatorio });
const numero = (valor: number, maximo = 9999) =>
  new FormControl(valor, {
    nonNullable: true,
    validators: [
      Validators.required,
      Validators.min(0),
      Validators.max(maximo),
      Validators.pattern(/^\d+$/),
    ],
  });
const pregunta = (valor = { texto: '', alerta: false }) =>
  new FormGroup({
    texto: texto(valor.texto),
    alerta: new FormControl(valor.alerta, { nonNullable: true }),
  });
const opcion = (valor = { texto: '', puntos: 0 }) =>
  new FormGroup({ texto: texto(valor.texto), puntos: numero(valor.puntos, 100) });
const rango = (valor: Rango) =>
  new FormGroup({
    desde: numero(valor.desde),
    hasta: numero(valor.hasta),
    texto: texto(valor.texto),
  });

/** Las mas habituales, para no empezar de cero. */
const OPCIONES = ['Nunca', 'Varios días', 'Más de la mitad de los días', 'Casi cada día'];

/** Crea uno o cambia uno propio. Los de otras personas y los que vienen hechos solo se ven. */
@Component({
  selector: 'usr-editar-cuestionario',
  imports: [
    ALaVista,
    CdkTextareaAutosize,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    ReactiveFormsModule,
    RouterLink,
  ],
  templateUrl: './editar-cuestionario.html',
  styleUrls: ['../comun/pagina.scss', '../comun/tarjeta.scss', './editar-cuestionario.scss'],
})
export class EditarCuestionario implements ConCambios {
  private readonly api = inject(CuestionariosApi);
  private readonly avisos = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly router = inject(Router);
  private readonly ruta = inject(ActivatedRoute);
  private readonly id = this.ruta.snapshot.paramMap.get('id')!;

  protected readonly nuevo = this.id === 'nuevo';
  protected readonly actual = signal<Cuestionario | undefined>(undefined);
  protected readonly soloVer = computed(() => this.actual()?.puedeCambiar === false);
  protected readonly ocupado = signal(false);
  protected readonly error = signal('');

  protected readonly form = new FormGroup({
    nombre: texto(),
    instrucciones: texto(),
    preguntas: new FormArray([pregunta()]),
    opciones: new FormArray(OPCIONES.map((texto, puntos) => opcion({ texto, puntos }))),
    rangos: new FormArray<ReturnType<typeof rango>>([]),
  });
  private readonly valor = toSignal(this.form.valueChanges, { initialValue: undefined });
  /** Los puntos que se pueden sacar como mucho. */
  protected readonly maximo = computed(() => {
    this.valor();
    const { preguntas, opciones } = this.form.getRawValue();
    return preguntas.length * Math.max(0, ...opciones.map(({ puntos }) => Number(puntos) || 0));
  });

  constructor() {
    avisarAlCerrar(this);
    if (!this.nuevo) this.cargar();
  }

  hayCambios(): boolean {
    return this.form.dirty;
  }

  protected cargar(): void {
    this.ocupado.set(true);
    this.error.set('');
    this.api
      .cuestionario(this.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cuestionario) => {
          this.mostrar(cuestionario);
          this.ocupado.set(false);
        },
        error: (error) => this.fallo(error),
      });
  }

  protected anadirPregunta(): void {
    this.form.controls.preguntas.push(pregunta());
    this.form.markAsDirty();
  }

  protected anadirOpcion(): void {
    const { opciones } = this.form.controls;
    const puntos = (Number(opciones.value.at(-1)?.puntos) || 0) + 1;
    opciones.push(opcion({ texto: '', puntos }));
    this.form.markAsDirty();
  }

  /** Empieza donde acaba el anterior y llega hasta el final. */
  protected anadirRango(): void {
    const { rangos } = this.form.controls;
    const anterior = rangos.value.at(-1)?.hasta;
    const desde = anterior === undefined ? 0 : Number(anterior) + 1;
    rangos.push(rango({ desde, hasta: Math.max(desde, this.maximo()), texto: '' }));
    this.form.markAsDirty();
  }

  protected quitar(lista: { removeAt(i: number): void }, i: number): void {
    lista.removeAt(i);
    this.form.markAsDirty();
  }

  protected guardar(): void {
    if (this.ocupado() || this.soloVer()) return;
    if (this.form.invalid) {
      senalarErrores(this.form, this.elemento);
      return;
    }
    this.ocupado.set(true);
    this.error.set('');
    this.api.guardar(this.form.getRawValue(), this.actual()).subscribe({
      next: () => {
        this.form.markAsPristine();
        this.avisos.open('Cuestionario guardado', undefined, { duration: 4000 });
        this.router.navigate(['..'], { relativeTo: this.ruta });
      },
      error: (error) => this.fallo(error),
    });
  }

  private mostrar(cuestionario: Cuestionario): void {
    const { instrucciones, preguntas, opciones, rangos }: Contenido = cuestionario.contenido;
    this.actual.set(cuestionario);
    this.form.setControl('preguntas', new FormArray(preguntas.map(pregunta)));
    this.form.setControl('opciones', new FormArray(opciones.map(opcion)));
    this.form.setControl('rangos', new FormArray(rangos.map(rango)));
    this.form.patchValue({ nombre: cuestionario.nombre, instrucciones });
    if (!cuestionario.puedeCambiar) this.form.disable();
  }

  private fallo(error: unknown): void {
    this.error.set(mensajeDeError(error));
    this.ocupado.set(false);
  }
}
