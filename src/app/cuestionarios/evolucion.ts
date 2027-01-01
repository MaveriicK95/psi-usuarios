import { DatePipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Envio } from './cuestionarios-api';

/** Las puntuaciones de un mismo cuestionario a lo largo del tiempo. La lista de al lado dice lo mismo sin la grafica. */
@Component({
  selector: 'usr-evolucion',
  imports: [DatePipe, MatTooltipModule],
  template: `
    <h3>{{ ultimo().nombre }}</h3>
    <p class="detalle">Puntuación, de 0 a {{ ultimo().maximo }}</p>
    <div class="grafica" role="group" [attr.aria-label]="'Evolución de ' + ultimo().nombre">
      @for (linea of lineas(); track linea.valor) {
        <div class="linea" [style.bottom.%]="linea.alto">
          <span class="valor">{{ linea.valor }}</span>
          <span class="rango">{{ linea.texto }}</span>
        </div>
      }
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline [attr.points]="trazo()" />
      </svg>
      @for (punto of puntos(); track punto.envio.id) {
        <button
          type="button"
          class="punto"
          [style.left.%]="punto.x"
          [style.bottom.%]="punto.y"
          [matTooltip]="punto.texto"
          [attr.aria-label]="punto.texto"
        ></button>
      }
      <span class="ultimo" [style.bottom.%]="puntos().at(-1)!.y" aria-hidden="true">{{
        ultimo().puntuacion
      }}</span>
    </div>
    <div class="fechas" aria-hidden="true">
      <span>{{ envios()[0].contestado | date: 'dd/MM/yyyy' }}</span>
      <span>{{ ultimo().contestado | date: 'dd/MM/yyyy' }}</span>
    </div>
  `,
  styles: `
    :host {
      --izquierda: 28px;
      --derecha: 124px;
      display: block;
    }
    h3,
    p {
      margin: 0;
    }
    h3 {
      font: var(--mat-sys-title-small);
    }
    .detalle {
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-body-small);
    }
    .grafica {
      position: relative;
      height: 200px;
      margin: 20px var(--derecha) 0 var(--izquierda);
    }
    .linea {
      position: absolute;
      left: 0;
      right: 0;
      border-top: 1px solid var(--mat-sys-outline-variant);
    }
    .valor,
    .rango {
      position: absolute;
      transform: translateY(-50%);
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-label-small);
    }
    .valor {
      right: calc(100% + 8px);
    }
    /* El hueco deja sitio al valor del ultimo punto. */
    .rango {
      left: calc(100% + 36px);
      width: calc(var(--derecha) - 36px);
      bottom: 0;
      transform: none;
    }
    svg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      overflow: visible;
    }
    polyline {
      fill: none;
      stroke: var(--psi-marca);
      stroke-width: 2px;
      stroke-linejoin: round;
      vector-effect: non-scaling-stroke;
    }
    /* El boton es mas grande que el punto, para acertar con el dedo. */
    .punto {
      position: absolute;
      width: 28px;
      height: 28px;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: radial-gradient(
        var(--psi-marca) 5px,
        var(--mat-sys-surface) 5.5px 7px,
        transparent 7.5px
      );
      transform: translate(-50%, 50%);
    }
    .punto:focus-visible {
      outline: 2px solid var(--psi-link);
    }
    .ultimo {
      position: absolute;
      left: calc(100% + 12px);
      transform: translateY(50%);
      font: var(--mat-sys-title-small);
    }
    .fechas {
      display: flex;
      justify-content: space-between;
      margin: 12px calc(var(--derecha) - 28px) 0 0;
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-label-small);
    }
  `,
})
export class Evolucion {
  /** Contestados, del mas antiguo al mas reciente. Al menos dos. */
  readonly envios = input.required<Envio[]>();

  protected readonly ultimo = computed(() => this.envios().at(-1)!);

  protected readonly puntos = computed(() => {
    const instantes = this.envios().map((envio) => Date.parse(envio.contestado!));
    const total = instantes.at(-1)! - instantes[0];
    return this.envios().map((envio, i) => ({
      envio,
      x: total ? ((instantes[i] - instantes[0]) / total) * 100 : 50,
      y: this.alto(envio.puntuacion!),
      texto: [
        `${new Date(instantes[i]).toLocaleDateString('es')}: ${envio.puntuacion}`,
        envio.rango,
      ]
        .filter(Boolean)
        .join(', '),
    }));
  });

  protected readonly trazo = computed(() =>
    this.puntos()
      .map(({ x, y }) => `${x},${100 - y}`)
      .join(' '),
  );

  /** Donde empieza cada rango. Si no los tiene, solo los extremos. */
  protected readonly lineas = computed(() => {
    const { rangos, maximo } = this.ultimo();
    const lineas = rangos.map(({ desde, texto }) => ({ valor: desde, texto }));
    for (const valor of [0, maximo]) {
      if (!lineas.some((linea) => linea.valor === valor)) lineas.push({ valor, texto: '' });
    }
    return lineas.map((linea) => ({ ...linea, alto: this.alto(linea.valor) }));
  });

  private alto(valor: number): number {
    return (valor / (this.ultimo().maximo || 1)) * 100;
  }
}
