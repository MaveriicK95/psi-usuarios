import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { USUARIOS_URL } from './comun/api.config';
import { contrasenaSegura } from './comun/formularios';
import { Usuario } from './comun/modelo';
import { routes } from './usuarios.routes';
import { FormControl } from '@angular/forms';

const ANA: Usuario = {
  id: '1',
  username: 'ana',
  email: 'ana@example.com',
  firstName: 'Ana',
  lastName: 'Garcia',
  secondLastName: null,
  birthDate: '1990-05-17',
  docIdentType: 'NIF',
  docIdent: '12345678Z',
  enabled: true,
  securityRole: 'PSYCHO_USER',
};

describe('Gestion de usuarios', () => {
  let backend: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'usuarios', children: routes }]),
      ],
    });
    backend = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => backend.verify());

  const page = () => harness.routeNativeElement!;
  const ok = (root: unknown) => ({ success: true, root, message: '' });
  const boton = (texto: string, raiz: ParentNode = page()) =>
    [...raiz.querySelectorAll('button')].find((b) => b.textContent?.trim() === texto);
  const escribir = (campo: string, valor: string) => {
    const input = page().querySelector<HTMLInputElement>(`[formControlName="${campo}"]`)!;
    input.value = valor;
    input.dispatchEvent(new Event('input'));
  };
  const estable = () => harness.fixture.whenStable();

  async function abrirFicha(usuario: Usuario) {
    await harness.navigateByUrl('/usuarios/1');
    backend.expectOne(`${USUARIOS_URL}/1`).flush(ok(usuario));
    await estable();
  }

  describe('listado', () => {
    const URL_PAGINA = `${USUARIOS_URL}/paginado?page=0&size=20`;

    it('muestra los usuarios con enlace a su ficha', async () => {
      await harness.navigateByUrl('/usuarios');
      backend.expectOne(URL_PAGINA).flush(
        ok({
          content: [
            {
              id: '1',
              nombre: 'Ana',
              apellido1: 'Garcia',
              apellido2: null,
              dni: '12345678Z',
              estado: 'BAJA',
              bloqueado: false,
              fechaAlta: '2026-12-01',
              fechaBaja: '2026-12-23',
            },
          ],
          page: 0,
          size: 20,
          totalElements: 1,
          totalPages: 1,
        }),
      );
      await estable();

      const celdas = [...page().querySelectorAll('td')].map((c) =>
        c.textContent?.replace(/\s+/g, ' ').trim(),
      );
      expect(celdas).toEqual(['Garcia, Ana', '12345678Z', 'Baja', '01/12/2026', '23/12/2026']);
      expect(page().querySelector('td a')?.getAttribute('href')).toBe('/usuarios/1');
      expect(page().textContent).toContain('1 – 1 de 1');
    });

    it('busca al dejar de escribir y vuelve a la primera pagina', async () => {
      const vacia = { content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 };
      await harness.navigateByUrl('/usuarios');
      backend.expectOne(URL_PAGINA).flush(ok({ ...vacia, totalElements: 60, totalPages: 3 }));
      await estable();
      page().querySelector<HTMLButtonElement>('[aria-label="Página siguiente"]')!.click();
      backend.expectOne(`${USUARIOS_URL}/paginado?page=1&size=20`).flush(ok(vacia));

      const buscador = page().querySelector<HTMLInputElement>('[role="searchbox"]')!;
      for (const texto of ['g', 'garcia ', 'garcia ana ']) {
        buscador.value = texto;
        buscador.dispatchEvent(new Event('input'));
      }
      await vi.waitFor(() =>
        backend.expectOne(`${URL_PAGINA}&buscar=garcia%20ana`).flush(ok(vacia)),
      );
      await estable();
      expect(page().textContent).toContain('Ningún usuario coincide');
    });

    it('distingue a los usuarios bloqueados', async () => {
      await harness.navigateByUrl('/usuarios');
      const fila = { nombre: 'Ana', apellido1: 'Garcia', fechaAlta: '2026-12-01', fechaBaja: '' };
      backend.expectOne(URL_PAGINA).flush(
        ok({
          content: [
            { ...fila, id: '1', estado: 'ALTA', bloqueado: true },
            { ...fila, id: '2', estado: 'ALTA', bloqueado: false },
          ],
          page: 0,
          size: 20,
          totalElements: 2,
          totalPages: 1,
        }),
      );
      await estable();
      const estados = [...page().querySelectorAll('.estado')].map((e) => e.textContent);
      expect(estados).toEqual(['Bloqueado', 'Alta']);
    });

    it('explica el error y permite reintentar', async () => {
      await harness.navigateByUrl('/usuarios');
      backend.expectOne(URL_PAGINA).flush(null, { status: 403, statusText: 'Forbidden' });
      await estable();
      expect(page().querySelector('[role="alert"]')?.textContent).toContain('No tienes permiso');

      boton('Reintentar')!.click();
      backend.expectOne(URL_PAGINA);
    });
  });

  describe('alta', () => {
    beforeEach(() => harness.navigateByUrl('/usuarios/nuevo'));

    function rellenar() {
      escribir('username', 'ana');
      escribir('password', 'Clave-Segura-2026');
      escribir('firstName', ' Ana ');
      escribir('lastName', 'Garcia');
      escribir('birthDate', '1990-05-17');
      escribir('docIdent', '12345678Z');
      escribir('email', 'ana@example.com');
    }

    it('no envia nada si faltan datos', async () => {
      boton('Crear usuario')!.click();
      await estable();
      expect(page().querySelectorAll('mat-error').length).toBeGreaterThan(5);
    });

    it('crea el usuario y abre su ficha', async () => {
      rellenar();
      boton('Crear usuario')!.click();
      const alta = backend.expectOne(`${USUARIOS_URL}/crearUsuarioCompleto`);
      expect(alta.request.body).toEqual({
        username: 'ana',
        password: 'Clave-Segura-2026',
        email: 'ana@example.com',
        firstName: 'Ana',
        lastName: 'Garcia',
        secondLastName: null,
        birthDate: '1990-05-17',
        docIdentType: 'NIF',
        docIdent: '12345678Z',
      });
      alta.flush(ok(ANA));
      await estable();
      expect(TestBed.inject(Router).url).toBe('/usuarios/1');
      backend.expectOne(`${USUARIOS_URL}/1`);
    });

    it('muestra el motivo del rechazo y conserva lo escrito', async () => {
      rellenar();
      boton('Crear usuario')!.click();
      backend
        .expectOne(`${USUARIOS_URL}/crearUsuarioCompleto`)
        .flush({ message: 'El usuario ya existe' }, { status: 409, statusText: 'Conflict' });
      await estable();
      expect(page().querySelector('[role="alert"]')?.textContent).toContain('El usuario ya existe');
      expect(boton('Crear usuario')!.disabled).toBe(false);
      expect(page().querySelector<HTMLInputElement>('[formControlName="username"]')!.value).toBe(
        'ana',
      );
    });
  });

  describe('ficha', () => {
    it('guarda los cambios y vuelve a leer el usuario', async () => {
      await abrirFicha(ANA);
      escribir('firstName', 'Eva');
      boton('Guardar cambios')!.click();
      const cambio = backend.expectOne(`${USUARIOS_URL}/1`);
      expect(cambio.request.method).toBe('PUT');
      expect(cambio.request.body).toEqual({
        email: 'ana@example.com',
        firstName: 'Eva',
        lastName: 'Garcia',
        secondLastName: null,
        birthDate: '1990-05-17',
        docIdentType: 'NIF',
        docIdent: '12345678Z',
      });
      cambio.flush(ok(null));
      backend.expectOne(`${USUARIOS_URL}/1`).flush(ok({ ...ANA, firstName: 'Eva' }));
    });

    it('pide confirmacion antes de bloquear', async () => {
      await abrirFicha(ANA);
      boton('Bloquear')!.click();
      await estable();
      const dialogo = document.querySelector('mat-dialog-container')!;
      backend.expectNone(`${USUARIOS_URL}/1/bloquear`);
      boton('Bloquear', dialogo)!.click();
      await vi.waitFor(() => backend.expectOne(`${USUARIOS_URL}/1/bloquear`).flush(ok(null)));
      backend.expectOne(`${USUARIOS_URL}/1`).flush(ok({ ...ANA, enabled: false }));
      await estable();
      expect(page().querySelector('.estado')?.textContent).toBe('Bloqueado');
      expect(boton('Desbloquear')).toBeDefined();
    });

    it('a un usuario de baja solo se le puede reactivar', async () => {
      await abrirFicha({ ...ANA, enabled: false, deletedOn: '2026-12-23T10:00:00Z' });
      const botones = [...page().querySelectorAll('button')].map((b) => b.textContent?.trim());
      expect(botones).toEqual(['Reactivar']);
      expect(
        page().querySelector<HTMLInputElement>('[formControlName="firstName"]')!.disabled,
      ).toBe(true);
    });
  });

  it('exige los mismos requisitos de contrasena que el servicio', () => {
    const valida = (valor: string) => contrasenaSegura(new FormControl(valor)) === null;
    expect(valida('Clave-Segura-2026')).toBe(true);
    for (const mala of [
      'Abcdefghijkl-12',
      'Abcdefghijklmn12',
      'abcdefghijkl-123',
      'ABCDEFGHIJKL-123',
      'Abcdefghijklmn-o',
      'Abcdefghijkl 123',
    ]) {
      expect(valida(mala)).toBe(false);
    }
  });
});
