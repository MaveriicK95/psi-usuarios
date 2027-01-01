import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { CUESTIONARIOS_URL, HISTORIAS_URL, MI_ESPACIO_URL } from '../comun/api.config';
import { routes as miEspacio } from '../mi-espacio/mi-espacio.routes';
import { Documentos } from '../pacientes/documentos';
import { edadDe } from '../pacientes/ficha-paciente';
import { Paciente } from '../pacientes/pacientes-api';
import { routes as pacientes } from '../pacientes/pacientes.routes';
import { Envio } from './cuestionarios-api';
import { Enviados } from './enviados';

const ANA = { id: '1', nombre: 'Ana', esTerapeuta: true } as Paciente;
const ENVIO: Envio = {
  id: 1,
  cuestionario: 1,
  nombre: 'PHQ-9',
  enviado: '2026-11-01T10:00:00Z',
  autor: 'Sigmund Freud',
  contestado: '2026-11-02T10:00:00Z',
  puntuacion: 27,
  maximo: 27,
  rango: 'Grave',
  rangos: [{ desde: 0, hasta: 27, texto: 'Grave' }],
  alerta: false,
};

describe('Cuestionarios y documentos', () => {
  let backend: HttpTestingController;
  const ok = (root: unknown) => ({ success: true, root, message: '' });
  const boton = (texto: string, raiz: ParentNode) =>
    [...raiz.querySelectorAll('button')].find((b) => b.textContent?.trim() === texto)!;
  const dialogo = () => document.querySelector('mat-dialog-container')!;
  const escribir = (campo: HTMLInputElement | HTMLTextAreaElement, valor: string) => {
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'pacientes', children: pacientes },
          { path: 'mi-espacio', children: miEspacio },
        ]),
      ],
    });
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  async function mostrarEnvios(envios: Envio[], paciente = ANA) {
    const fixture = TestBed.createComponent(Enviados);
    fixture.componentRef.setInput('paciente', paciente);
    fixture.componentRef.setInput('envios', envios);
    await fixture.whenStable();
    return fixture;
  }

  it('dibuja la evolucion de los que se han contestado mas de una vez', async () => {
    const { nativeElement } = await mostrarEnvios([
      { ...ENVIO, id: 4, contestado: null, puntuacion: null },
      { ...ENVIO, id: 3, contestado: '2026-12-02T10:00:00Z', puntuacion: 0, rango: 'Mínima' },
      { ...ENVIO, id: 2, cuestionario: 2, nombre: 'GAD-7' },
      ENVIO,
    ]);
    expect(nativeElement.querySelectorAll('usr-evolucion').length).toBe(1);
    // Del mas antiguo, arriba del todo, al mas reciente, abajo.
    expect(nativeElement.querySelector('polyline').getAttribute('points')).toBe('0,0 100,100');
    const puntos = [...nativeElement.querySelectorAll('.punto')] as HTMLElement[];
    expect(puntos.map((p) => p.getAttribute('aria-label'))).toEqual([
      '2/11/2026: 27, Grave',
      '2/12/2026: 0, Mínima',
    ]);
  });

  it.each([
    [true, 'Hemos avisado'],
    [false, 'no hemos podido avisar'],
  ])('envia sin repetir el pendiente y dice si ha avisado: %s', async (avisado, mensaje) => {
    const fixture = await mostrarEnvios([{ ...ENVIO, contestado: null, puntuacion: null }]);
    const cambio = vi.fn();
    fixture.componentInstance.cambio.subscribe(cambio);
    boton('Enviar cuestionario', fixture.nativeElement).click();
    await vi.waitFor(() =>
      backend.expectOne(CUESTIONARIOS_URL).flush(
        ok([
          { id: 1, nombre: 'PHQ-9' },
          { id: 2, nombre: 'GAD-7' },
        ]),
      ),
    );
    await fixture.whenStable();
    const opciones = dialogo().querySelectorAll<HTMLInputElement>('input[type="radio"]');
    expect([...opciones].map((opcion) => opcion.disabled)).toEqual([true, false]);
    opciones[1].click();
    await fixture.whenStable();
    boton('Enviar', dialogo()).click();
    const envio = backend.expectOne(`${HISTORIAS_URL}/1/cuestionarios`);
    expect(envio.request.body).toEqual({ cuestionario: 2 });
    envio.flush(ok({ avisado }));
    await vi.waitFor(() => expect(cambio).toHaveBeenCalledOnce());
    expect(document.querySelector('mat-snack-bar-container')?.textContent).toContain(mensaje);
  });

  it('quien no es su terapeuta no puede enviar ni retirar', async () => {
    const pendiente = { ...ENVIO, contestado: null, puntuacion: null };
    const { nativeElement } = await mostrarEnvios([pendiente], { ...ANA, esTerapeuta: false });
    expect(nativeElement.querySelector('button')).toBeNull();
  });

  it('crea un cuestionario', async () => {
    const harness = await RouterTestingHarness.create('/pacientes/cuestionarios/nuevo');
    const page = harness.routeNativeElement!;
    const textos = page.querySelectorAll<HTMLTextAreaElement>('textarea');
    escribir(page.querySelector('input')!, 'Sueño');
    escribir(textos[0], 'Esta semana');
    boton('Guardar', page).click();
    await harness.fixture.whenStable();
    // Falta la pregunta.
    expect(document.activeElement === textos[1] || textos[1].matches('.ng-invalid')).toBe(true);
    escribir(textos[1], '¿Duerme bien?');
    boton('Añadir rango', page).click();
    await harness.fixture.whenStable();
    const rango = page.querySelectorAll<HTMLInputElement>('[aria-label="Rango 1"] input');
    expect([rango[0].value, rango[1].value]).toEqual(['0', '3']);
    escribir(rango[2], 'Bien');
    boton('Guardar', page).click();
    const alta = backend.expectOne(CUESTIONARIOS_URL);
    expect(alta.request.method).toBe('POST');
    expect(alta.request.body).toMatchObject({
      nombre: 'Sueño',
      preguntas: [{ texto: '¿Duerme bien?', alerta: false }],
      rangos: [{ desde: 0, hasta: 3, texto: 'Bien' }],
    });
    expect(alta.request.body.opciones.length).toBe(4);
    alta.flush(ok(null));
    await vi.waitFor(() => backend.expectOne(CUESTIONARIOS_URL).flush(ok([])));
    expect(TestBed.inject(Router).url).toBe('/pacientes/cuestionarios');
  });

  it('los que vienen hechos solo se ven', async () => {
    const harness = await RouterTestingHarness.create('/pacientes/cuestionarios/1');
    const contenido = {
      instrucciones: 'a',
      preguntas: [{ texto: 'b', alerta: true }],
      opciones: [{ texto: 'c', puntos: 3 }],
      rangos: [],
    };
    backend
      .expectOne(`${CUESTIONARIOS_URL}/1`)
      .flush(ok({ id: 1, nombre: 'PHQ-9', autor: null, contenido, puedeCambiar: false }));
    await harness.fixture.whenStable();
    const page = harness.routeNativeElement!;
    expect(page.textContent).toContain('no se puede cambiar');
    expect(page.textContent).toContain('de 0 a 3');
    expect(page.querySelector('button')).toBeNull();
    expect(page.querySelector('textarea')!.disabled).toBe(true);
  });

  it('el paciente contesta, y no se le deja enviar a medias', async () => {
    const harness = await RouterTestingHarness.create('/mi-espacio/cuestionarios/5');
    backend.expectOne(`${MI_ESPACIO_URL}/cuestionarios/5`).flush(
      ok({
        id: 5,
        nombre: 'PHQ-9',
        instrucciones: 'Estos días',
        preguntas: ['Una', 'Dos'],
        opciones: ['Nunca', 'Siempre'],
      }),
    );
    await harness.fixture.whenStable();
    const page = harness.routeNativeElement!;
    expect(page.querySelector('.aviso')?.textContent).toContain('024');
    const radios = page.querySelectorAll<HTMLInputElement>('input[type="radio"]');
    radios[1].click();
    boton('Enviar respuestas', page).click();
    await harness.fixture.whenStable();
    expect(page.querySelectorAll('.falta').length).toBe(1);
    radios[2].click();
    boton('Enviar respuestas', page).click();
    const envio = backend.expectOne(`${MI_ESPACIO_URL}/cuestionarios/5/respuestas`);
    expect(envio.request.body).toEqual({ respuestas: [1, 0] });
    envio.flush(ok(null));
    await vi.waitFor(() => backend.expectOne(`${MI_ESPACIO_URL}/cuestionarios`).flush(ok([])));
    backend.expectOne(`${MI_ESPACIO_URL}/documentos`).flush(ok([]));
    expect(TestBed.inject(Router).url).toBe('/mi-espacio');
  });

  it('sube un documento con sus datos', async () => {
    const fixture = TestBed.createComponent(Documentos);
    fixture.componentRef.setInput('paciente', ANA);
    await fixture.whenStable();
    const url = `${HISTORIAS_URL}/1/documentos`;
    backend.expectOne(url).flush(ok([]));
    await fixture.whenStable();
    boton('Subir documento', fixture.nativeElement).click();
    await fixture.whenStable();
    boton('Subir', dialogo()).click();
    await fixture.whenStable();
    expect(dialogo().querySelector('[role="alert"]')?.textContent).toContain('Elige el archivo');
    const selector = dialogo().querySelector<HTMLInputElement>('input[type="file"]')!;
    const archivo = new File(['%PDF-'], 'Informe de alta.pdf');
    Object.defineProperty(selector, 'files', { value: [archivo] });
    selector.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    boton('Subir', dialogo()).click();
    const subida = backend.expectOne(url);
    const partes: FormData = subida.request.body;
    expect(JSON.parse(await (partes.get('datos') as Blob).text())).toEqual({
      nombre: 'Informe de alta',
      tipo: 'INFORME',
      compartido: false,
    });
    expect((partes.get('archivo') as File).name).toBe('Informe de alta.pdf');
    subida.flush(ok(null));
    await vi.waitFor(() => backend.expectOne(url).flush(ok([])));
  });

  it('calcula la edad', () => {
    expect(edadDe('1990-05-20', new Date(2026, 4, 19))).toBe(35);
    expect(edadDe('1990-05-20', new Date(2026, 4, 20))).toBe(36);
  });
});
