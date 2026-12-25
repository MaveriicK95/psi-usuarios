import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { HISTORIAS_URL, USUARIOS_URL } from '../comun/api.config';
import { Entrada, Paciente } from './pacientes-api';
import { routes } from './pacientes.routes';

const ANA: Paciente = {
  id: '1',
  nombre: 'Ana',
  apellido1: 'Garcia',
  apellido2: null,
  dni: '12345678Z',
  terapeuta: { id: 'freud', nombre: 'Sigmund Freud' },
  esTerapeuta: true,
};
const SESION: Entrada = {
  id: 7,
  fecha: '2026-12-01',
  texto: 'Primera sesión.\nDuerme mal.',
  autor: 'Sigmund Freud',
  modificadaPor: null,
  modificada: null,
  version: 2,
};

describe('Pacientes', () => {
  let backend: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'pacientes', children: routes }]),
      ],
    });
    backend = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => backend.verify());

  const LISTA = `${USUARIOS_URL}/pacientes?page=0&size=20`;
  const ENTRADAS = `${HISTORIAS_URL}/1/entradas`;
  const page = () => harness.routeNativeElement!;
  const estable = () => harness.fixture.whenStable();
  const ok = (root: unknown) => ({ success: true, root, message: '' });
  const de = (...content: unknown[]) =>
    ok({ content, page: 0, size: 10, totalElements: content.length, totalPages: 1 });
  const boton = (texto: string, raiz: ParentNode = page()) =>
    [...raiz.querySelectorAll('button')].find((b) => b.textContent?.trim() === texto);
  const dialogo = () => document.querySelector('mat-dialog-container');
  const titulos = () =>
    [...page().querySelectorAll('th')].map((celda) => celda.textContent?.trim());
  const escribir = (texto: string) => {
    const campo = page().querySelector<HTMLTextAreaElement>('textarea')!;
    campo.value = texto;
    campo.dispatchEvent(new Event('input'));
  };
  const responder = (paciente: Paciente, ...entradas: Entrada[]) => {
    backend.expectOne(`${USUARIOS_URL}/pacientes/1`).flush(ok(paciente));
    backend.expectOne(`${ENTRADAS}?page=0&size=10`).flush(de(...entradas));
  };
  async function abrir(paciente: Paciente, ...entradas: Entrada[]) {
    await harness.navigateByUrl('/pacientes/1');
    responder(paciente, ...entradas);
    await estable();
  }

  it('un terapeuta ve los suyos', async () => {
    await harness.navigateByUrl('/pacientes');
    backend.expectOne(`${USUARIOS_URL}/permisos`).flush(ok({ admin: false }));
    backend.expectOne(LISTA).flush(de(ANA));
    await estable();
    expect(page().querySelector('h1')?.textContent).toBe('Mis pacientes');
    expect(titulos()).toEqual(['Nombre', 'Documento']);
    expect(page().querySelector('td a')?.getAttribute('href')).toBe('/pacientes/1');
    expect(page().querySelector('mat-checkbox')).toBeNull();
  });

  it('Nietzsche ve el terapeuta de todos y filtra los que no tienen', async () => {
    await harness.navigateByUrl('/pacientes');
    const permisos = { admin: true, superuser: true, nietzsche: true };
    backend.expectOne(`${USUARIOS_URL}/permisos`).flush(ok(permisos));
    backend.expectOne(LISTA).flush(de(ANA, { ...ANA, id: '2', terapeuta: null }));
    await estable();
    expect(titulos()).toEqual(['Nombre', 'Documento', 'Terapeuta']);
    expect(page().textContent).toContain('Sigmund Freud');
    expect(page().textContent).toContain('Sin asignar');
    page().querySelector<HTMLInputElement>('mat-checkbox input')!.click();
    await vi.waitFor(() => backend.expectOne(`${LISTA}&sinTerapeuta=true`).flush(de()));
  });

  it('el terapeuta anade una anotacion', async () => {
    await abrir(ANA, SESION);
    expect(page().querySelector('.texto')?.textContent).toBe(SESION.texto);
    boton('Nueva anotación')!.click();
    await estable();
    // Mientras se escribe una no se puede abrir otra.
    expect(boton('Modificar')).toBeUndefined();
    boton('Guardar')!.click();
    escribir('Segunda sesión');
    boton('Guardar')!.click();
    const alta = backend.expectOne(ENTRADAS);
    expect(alta.request.method).toBe('POST');
    expect(alta.request.body.texto).toBe('Segunda sesión');
    expect(alta.request.body.fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    alta.flush(ok(null));
    responder(ANA, SESION);
    await estable();
    expect(page().querySelector('textarea')).toBeNull();
  });

  it('si la ha cambiado otra persona, avisa y no pierde lo escrito', async () => {
    await abrir(ANA, SESION);
    boton('Modificar')!.click();
    await estable();
    escribir('Corregida');
    boton('Guardar')!.click();
    const cambio = backend.expectOne(`${ENTRADAS}/7`);
    expect(cambio.request.body).toEqual({ fecha: '2026-12-01', texto: 'Corregida', version: 2 });
    cambio.flush({ message: 'Ha cambiado' }, { status: 409, statusText: 'Conflict' });
    await estable();
    expect(page().querySelector('[role="alert"]')?.textContent).toContain('Ha cambiado');
    expect(page().querySelector('textarea')?.value).toBe('Corregida');
  });

  it('pregunta antes de salir con algo sin guardar', async () => {
    await abrir(ANA);
    boton('Nueva anotación')!.click();
    await estable();
    escribir('A medias');
    const salida = TestBed.inject(Router).navigateByUrl('/pacientes');
    await vi.waitFor(() => expect(dialogo()?.textContent).toContain('sin guardar'));
    boton('Cancelar', dialogo()!)!.click();
    expect(await salida).toBe(false);
    expect(page().querySelector('textarea')?.value).toBe('A medias');
  });

  it('al volver al listado conserva la busqueda', async () => {
    const abrirLista = async () => {
      await harness.navigateByUrl('/pacientes');
      backend.expectOne(`${USUARIOS_URL}/permisos`).flush(ok({ admin: false }));
    };
    await abrirLista();
    backend.expectOne(LISTA).flush(de(ANA));
    await estable();
    const buscador = () => page().querySelector<HTMLInputElement>('[role="searchbox"]')!;
    buscador().value = 'ana';
    buscador().dispatchEvent(new Event('input'));
    await vi.waitFor(() => backend.expectOne(`${LISTA}&buscar=ana`).flush(de(ANA)));
    await abrir(ANA);
    await abrirLista();
    backend.expectOne(`${LISTA}&buscar=ana`).flush(de(ANA));
    await estable();
    expect(buscador().value).toBe('ana');
  });

  it('no deja poner una fecha futura y lleva el cursor al error', async () => {
    await abrir(ANA);
    boton('Nueva anotación')!.click();
    await estable();
    escribir('Sesión');
    const fecha = page().querySelector<HTMLInputElement>('input[type="date"]')!;
    fecha.value = '2999-01-01';
    fecha.dispatchEvent(new Event('input'));
    await estable();
    boton('Guardar')!.click();
    await estable();
    expect(page().textContent).toContain('La fecha no puede ser futura');
    expect(document.activeElement).toBe(fecha);
  });

  it('Nietzsche lee, pero no escribe, y asigna terapeuta', async () => {
    const sinTerapeuta = { ...ANA, terapeuta: null, esTerapeuta: false };
    await abrir(sinTerapeuta, SESION);
    expect(page().textContent).toContain('Duerme mal');
    expect(boton('Nueva anotación')).toBeUndefined();
    expect(boton('Modificar')).toBeUndefined();
    boton('Asignar terapeuta')!.click();
    const medicos = await vi.waitFor(() =>
      backend.expectOne((r) => r.url === `${USUARIOS_URL}/paginado`),
    );
    expect(medicos.request.params.get('rol')).toBe('PSYCHO_PROFESIONAL_MEDICINA');
    medicos.flush(de({ id: 'jung', nombre: 'Carl', apellido1: 'Jung', apellido2: null }));
    await estable();
    dialogo()!.querySelector<HTMLInputElement>('mat-radio-button input')!.click();
    await estable();
    boton('Guardar', dialogo()!)!.click();
    const cambio = backend.expectOne(`${USUARIOS_URL}/pacientes/1/terapeuta`);
    expect(cambio.request.body).toEqual({ terapeuta: 'jung' });
    cambio.flush(ok(null));
    await vi.waitFor(() => responder({ ...sinTerapeuta, terapeuta: ANA.terapeuta }, SESION));
  });

  it('el terapeuta que lo cede vuelve al listado, porque ya no puede verlo', async () => {
    await abrir(ANA);
    boton('Cambiar terapeuta')!.click();
    await vi.waitFor(() =>
      backend
        .expectOne((r) => r.url === `${USUARIOS_URL}/paginado`)
        .flush(de({ id: 'freud', nombre: 'S' }, { id: 'jung', nombre: 'Carl', apellido1: 'Jung' })),
    );
    await estable();
    const opciones = dialogo()!.querySelectorAll<HTMLInputElement>('mat-radio-button input');
    expect(opciones.length).toBe(1);
    opciones[0].click();
    await estable();
    boton('Guardar', dialogo()!)!.click();
    backend.expectOne(`${USUARIOS_URL}/pacientes/1/terapeuta`).flush(ok(null));
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/pacientes'));
    backend.expectOne(`${USUARIOS_URL}/permisos`).flush(ok({ admin: false }));
    backend.expectOne(LISTA).flush(de());
  });
});
