import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTabsModule } from '@angular/material/tabs';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';
import { ALaVista } from '../comun/a-la-vista';
import { ConCambios, avisarAlCerrar, descartarCambios } from '../comun/cambios';
import { Usuario } from '../comun/modelo';
import { UsuariosApi, mensajeDeError } from '../comun/usuarios-api';
import { CuestionariosApi, Envio } from '../cuestionarios/cuestionarios-api';
import { Enviados } from '../cuestionarios/enviados';
import { VerRespuestas } from '../cuestionarios/ver-respuestas';
import { Cita, CitasPaciente } from './citas-paciente';
import { Documentos } from './documentos';
import { ElegirTerapeuta } from './elegir-terapeuta';
import { Historia } from './historia';
import { Paciente, PacientesApi } from './pacientes-api';

/** Todo lo de un paciente. Si falla una parte, las demas se siguen viendo. */
@Component({
  selector: 'usr-ficha-paciente',
  imports: [
    ALaVista,
    DatePipe,
    Documentos,
    Enviados,
    Historia,
    MatButtonModule,
    MatProgressBarModule,
    MatTabsModule,
    RouterLink,
  ],
  templateUrl: './ficha-paciente.html',
  styleUrls: ['../comun/pagina.scss', '../comun/tarjeta.scss', './ficha-paciente.scss'],
})
export class FichaPaciente implements ConCambios {
  private readonly api = inject(PacientesApi);
  private readonly usuarios = inject(UsuariosApi);
  private readonly citasApi = inject(CitasPaciente);
  private readonly cuestionarios = inject(CuestionariosApi);
  private readonly avisos = inject(MatSnackBar);
  private readonly dialogo = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly ruta = inject(ActivatedRoute);
  private readonly id = this.ruta.snapshot.paramMap.get('id')!;
  private readonly historia = viewChild(Historia);

  /** AAAA-MM-DD, si se llega desde una cita para escribir su anotacion. */
  protected readonly anotar = this.ruta.snapshot.queryParamMap.get('anotar');
  protected readonly paciente = signal<Paciente | undefined>(undefined);
  protected readonly nombre = computed(() => {
    const p = this.paciente();
    return p ? [p.nombre, p.apellido1, p.apellido2].filter(Boolean).join(' ') : 'Paciente';
  });
  protected readonly datos = signal<Usuario | undefined>(undefined);
  protected readonly edad = computed(() => {
    const nacimiento = this.datos()?.birthDate;
    return nacimiento ? edadDe(nacimiento, new Date()) : undefined;
  });
  /** Este y el siguiente, null si no se han podido pedir. */
  protected readonly citas = signal<Cita[] | null | undefined>(undefined);
  protected readonly envios = signal<Envio[] | null | undefined>(undefined);
  /** La ultima vez que contesto a cada uno, si conviene revisarla. */
  protected readonly alertas = computed(() => {
    const vistos = new Set<number>();
    return (this.envios() ?? []).filter((envio) => {
      if (!envio.contestado || vistos.has(envio.cuestionario)) return false;
      vistos.add(envio.cuestionario);
      return envio.alerta;
    });
  });
  protected readonly ocupado = signal(false);
  protected readonly error = signal('');

  constructor() {
    avisarAlCerrar(this);
    // Para que no se vuelva a abrir el editor al recargar.
    if (this.anotar) {
      this.router.navigate([], { relativeTo: this.ruta, queryParams: {}, replaceUrl: true });
    }
    this.cargar();
  }

  hayCambios(): boolean {
    return !!this.historia()?.hayCambios();
  }

  protected cargar(): void {
    this.ocupado.set(true);
    this.error.set('');
    this.api
      .paciente(this.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (paciente) => {
          this.paciente.set(paciente);
          this.ocupado.set(false);
          this.cargarResumen();
        },
        error: (error) => {
          this.error.set(mensajeDeError(error));
          this.ocupado.set(false);
        },
      });
  }

  protected cargarEnvios(): void {
    this.cuestionarios
      .enviados(this.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (envios) => this.envios.set(envios),
        error: () => this.envios.set(null),
      });
  }

  protected verAlerta(envio: Envio): void {
    this.error.set('');
    this.cuestionarios.respuestas(this.id, envio.id).subscribe({
      next: (data) => this.dialogo.open(VerRespuestas, { data, width: '600px' }),
      error: (error) => this.error.set(mensajeDeError(error)),
    });
  }

  protected cambiarTerapeuta(): void {
    const paciente = this.paciente()!;
    descartarCambios(this, this.dialogo)
      .pipe(filter(Boolean))
      .subscribe(() => {
        this.historia()?.cerrar();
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

  private cargarResumen(): void {
    this.usuarios
      .usuario(this.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (datos) => this.datos.set(datos),
        error: () => this.datos.set(undefined),
      });
    this.citasApi
      .proximas(this.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (citas) => this.citas.set(citas), error: () => this.citas.set(null) });
    this.cargarEnvios();
  }
}

/** @param nacimiento AAAA-MM-DD */
export function edadDe(nacimiento: string, hoy: Date): number {
  const [anio, mes, dia] = nacimiento.split('-').map(Number);
  const cumplidos =
    hoy.getMonth() + 1 > mes || (hoy.getMonth() + 1 === mes && hoy.getDate() >= dia);
  return hoy.getFullYear() - anio - (cumplidos ? 0 : 1);
}
