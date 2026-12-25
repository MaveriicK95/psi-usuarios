import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { USUARIOS_URL } from './comun/api.config';
import { contrasenaSegura, crearRolesForm } from './comun/formularios';
import { Permisos, TipoUsuario, Usuario } from './comun/modelo';
import { REDUCIR_IMAGEN } from './comun/reducir-imagen';
import { routes as rutasPerfil } from './perfil/perfil.routes';
import { routes as rutasRoles } from './roles/roles.routes';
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
  types: ['PSYCHO_CLIENTE_PACIENTE'],
  admin: false,
};
const TIPOS: TipoUsuario[] = [
  { code: 'PSYCHO_PROFESIONAL_MEDICINA', group: 'PROFESIONAL', name: 'Medicina' },
  { code: 'PSYCHO_CLIENTE_PACIENTE', group: 'CLIENTE', name: 'Paciente' },
];

describe('Gestion de usuarios', () => {
  let backend: HttpTestingController;
  let harness: RouterTestingHarness;
  const JPG = new Blob(['jpg'], { type: 'image/jpeg' });
  const reducir = vi.fn();

  beforeEach(async () => {
    reducir.mockReset().mockResolvedValue(JPG);
    URL.createObjectURL = vi.fn(() => 'blob:imagen');
    URL.revokeObjectURL = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'usuarios', children: routes },
          { path: 'roles', children: rutasRoles },
          { path: 'perfil', children: rutasPerfil },
        ]),
        { provide: REDUCIR_IMAGEN, useValue: reducir },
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
  const darTipos = (permisos: Permisos = { admin: true, superuser: true }) => {
    backend.expectOne(`${USUARIOS_URL}/tipos`).flush(ok(TIPOS));
    backend.expectOne(`${USUARIOS_URL}/permisos`).flush(ok(permisos));
  };
  const casillas = () =>
    [...page().querySelectorAll('mat-checkbox')].map((c) => c.textContent?.trim());
  /** Abre el desplegable y marca las opciones. */
  async function elegirTipos(...nombres: string[]) {
    page().querySelector<HTMLElement>('usr-roles .mat-mdc-select-trigger')!.click();
    await estable();
    for (const nombre of nombres) {
      [...document.querySelectorAll<HTMLElement>('mat-option')]
        .find((o) => o.textContent?.trim() === nombre)!
        .click();
    }
    await estable();
  }

  async function abrirFicha(usuario: Usuario, permisos?: Permisos) {
    await harness.navigateByUrl('/usuarios/1');
    backend.expectOne(`${USUARIOS_URL}/1`).flush(ok(usuario));
    await estable();
    if (!usuario.deletedOn) darTipos(permisos);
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
              roles: ['PSYCHO_ADMIN', 'PSYCHO_PROFESIONAL_MEDICINA'],
            },
          ],
          page: 0,
          size: 20,
          totalElements: 1,
          totalPages: 1,
        }),
      );
      darTipos();
      await estable();

      const celdas = [...page().querySelectorAll('td')].map((c) =>
        c.textContent?.replace(/\s+/g, ' ').trim(),
      );
      expect(celdas).toEqual([
        'Garcia, Ana',
        '12345678Z',
        'Administrador Medicina',
        'Baja',
        '01/12/2026',
        '23/12/2026',
      ]);
      const colores = [...page().querySelectorAll('td.roles .etiqueta')].map((e) => e.classList);
      expect(colores[0]).toContain('admin');
      expect(colores[1]).toContain('profesional');
      expect(page().querySelector('td a')?.getAttribute('href')).toBe('/usuarios/1');
      expect(page().textContent).toContain('1 – 1 de 1');
    });

    const vacia = { content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 };
    async function elegir(campo: string, ...nombres: string[]) {
      page()
        .querySelector<HTMLElement>(`[formControlName="${campo}"] .mat-mdc-select-trigger`)!
        .click();
      await estable();
      const opciones = [...document.querySelectorAll<HTMLElement>('mat-option')];
      const textos = opciones.map((o) => o.textContent?.trim());
      for (const nombre of nombres) opciones[textos.indexOf(nombre)].click();
      await estable();
      return textos;
    }

    it('filtra por roles y por estado, y permite quitar los filtros', async () => {
      await harness.navigateByUrl('/usuarios');
      backend.expectOne(URL_PAGINA).flush(ok(vacia));
      darTipos();
      await estable();
      expect(boton('Quitar filtros')).toBeUndefined();

      const opciones = await elegir('rol', 'Medicina', 'Administrador');
      expect(opciones).toEqual(['Medicina', 'Paciente', 'Administrador', 'Sócrates', 'Nietzsche']);
      const conRoles = `${URL_PAGINA}&rol=PSYCHO_PROFESIONAL_MEDICINA&rol=PSYCHO_ADMIN`;
      await vi.waitFor(() => backend.expectOne(conRoles).flush(ok(vacia)));
      await elegir('estado', 'Bloqueado');
      await vi.waitFor(() => backend.expectOne(`${conRoles}&estado=BLOQUEADO`).flush(ok(vacia)));
      await estable();
      expect(page().textContent).toContain('Ningún usuario coincide');

      boton('Quitar filtros')!.click();
      await vi.waitFor(() => backend.expectOne(URL_PAGINA).flush(ok(vacia)));
    });

    it('solo Socrates puede filtrar por Socrates', async () => {
      await harness.navigateByUrl('/usuarios');
      backend.expectOne(URL_PAGINA).flush(ok(vacia));
      darTipos({ admin: true });
      await estable();
      expect(await elegir('rol')).toEqual(['Medicina', 'Paciente', 'Administrador']);
    });

    it('busca al dejar de escribir y vuelve a la primera pagina', async () => {
      await harness.navigateByUrl('/usuarios');
      darTipos();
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
      darTipos();
      const fila = {
        nombre: 'Ana',
        apellido1: 'Garcia',
        fechaAlta: '2026-12-01',
        fechaBaja: '',
        roles: [],
      };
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
      expect(page().querySelector('td.roles')?.textContent?.trim()).toBe('Sin rol');
    });

    it('explica el error y permite reintentar', async () => {
      await harness.navigateByUrl('/usuarios');
      darTipos();
      backend.expectOne(URL_PAGINA).flush(null, { status: 403, statusText: 'Forbidden' });
      await estable();
      expect(page().querySelector('[role="alert"]')?.textContent).toContain('No tienes permiso');

      boton('Reintentar')!.click();
      backend.expectOne(URL_PAGINA);
    });
  });

  describe('alta', () => {
    beforeEach(async () => {
      await harness.navigateByUrl('/usuarios/nuevo');
      darTipos();
      await estable();
    });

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
      await elegirTipos('Medicina', 'Paciente');
      boton('Crear usuario')!.click();
      const alta = backend.expectOne(`${USUARIOS_URL}/crearUsuarioCompleto`);
      expect(alta.request.body).toEqual({
        username: 'ana',
        password: 'Clave-Segura-2026',
        types: ['PSYCHO_PROFESIONAL_MEDICINA', 'PSYCHO_CLIENTE_PACIENTE'],
        socrates: false,
        nietzsche: false,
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

    it('un administrador tiene que ser profesional', async () => {
      rellenar();
      await elegirTipos('Paciente');
      page().querySelector<HTMLInputElement>('mat-checkbox input')!.click();
      boton('Crear usuario')!.click();
      await estable();
      expect(page().textContent).toContain('Solo un profesional puede ser administrador');

      await elegirTipos('Medicina');
      boton('Crear usuario')!.click();
      backend.expectOne(`${USUARIOS_URL}/crearAdministradorCompleto`);
    });

    it('muestra el motivo del rechazo y conserva lo escrito', async () => {
      rellenar();
      await elegirTipos('Paciente');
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

    it('cambia los tipos y el permiso de administrador', async () => {
      await abrirFicha(ANA);
      await elegirTipos('Medicina');
      page().querySelector<HTMLInputElement>('mat-checkbox input')!.click();
      boton('Cambiar roles')!.click();
      const cambio = backend.expectOne(`${USUARIOS_URL}/1/roles`);
      expect(cambio.request.body.admin).toBe(true);
      expect([...cambio.request.body.types].sort()).toEqual([
        'PSYCHO_CLIENTE_PACIENTE',
        'PSYCHO_PROFESIONAL_MEDICINA',
      ]);
      cambio.flush(ok(null));
      backend.expectOne(`${USUARIOS_URL}/1`).flush(ok(ANA));
    });

    it('solo Socrates ve y cambia los permisos', async () => {
      await abrirFicha({ ...ANA, types: ['PSYCHO_PROFESIONAL_MEDICINA'], socrates: true });
      expect(casillas()).toEqual(['Administrador', 'Sócrates', 'Nietzsche']);
      boton('Cambiar roles')!.click();
      const cambio = backend.expectOne(`${USUARIOS_URL}/1/roles`);
      expect(cambio.request.body).toEqual({
        types: ['PSYCHO_PROFESIONAL_MEDICINA'],
        admin: false,
        socrates: true,
        nietzsche: false,
      });
    });

    it('los demas no pueden dar permisos ni saben que existe Socrates', async () => {
      await abrirFicha(ANA, { admin: true });
      expect(casillas()).toEqual([]);
      expect(page().textContent).not.toContain('Sócrates');
      expect(page().textContent).not.toContain('Nietzsche');
      boton('Cambiar roles')!.click();
      const cambio = backend.expectOne(`${USUARIOS_URL}/1/roles`);
      expect(cambio.request.body).toEqual({ types: ['PSYCHO_CLIENTE_PACIENTE'], admin: false });
    });

    it('los demas ven que alguien es administrador, pero no pueden quitarselo', async () => {
      const types = ['PSYCHO_PROFESIONAL_MEDICINA'];
      await abrirFicha({ ...ANA, types, admin: true }, { admin: true });
      expect(casillas()).toEqual(['Administrador']);
      expect(page().querySelector<HTMLInputElement>('mat-checkbox input')!.disabled).toBe(true);
      boton('Cambiar roles')!.click();
      const cambio = backend.expectOne(`${USUARIOS_URL}/1/roles`);
      expect(cambio.request.body).toEqual({ types, admin: true });
    });

    it('explica que no se puede dar de baja a un administrador', async () => {
      const message = 'No tienes permisos suficientes para realizar esta acción';
      await abrirFicha({ ...ANA, admin: true }, { admin: false });
      boton('Dar de baja')!.click();
      await estable();
      boton('Dar de baja', document.querySelector('mat-dialog-container')!)!.click();
      await vi.waitFor(() =>
        backend
          .expectOne(`${USUARIOS_URL}/1`)
          .flush({ message }, { status: 403, statusText: 'Forbidden' }),
      );
      await estable();
      expect(page().querySelector('[role="alert"]')?.textContent).toContain(message);
      expect(page().querySelector('.estado')?.textContent).toBe('Activo');
    });

    it('un usuario sin tipos no los pierde sin avisar', async () => {
      await abrirFicha({ ...ANA, types: [], admin: true });
      boton('Cambiar roles')!.click();
      await estable();
      expect(page().textContent).toContain('Elige al menos un rol');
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

  describe('perfil', () => {
    const YO = `${USUARIOS_URL}/yo`;
    const imagen = () => page().querySelector('usr-imagen img');
    async function abrirPerfil(usuario: Usuario) {
      await harness.navigateByUrl('/perfil');
      backend.expectOne(YO).flush(ok(usuario));
      await estable();
    }
    function elegirArchivo() {
      const campo = page().querySelector<HTMLInputElement>('input[type="file"]')!;
      Object.defineProperty(campo, 'files', { value: [new File(['x'], 'foto.png')] });
      campo.dispatchEvent(new Event('change'));
    }

    it('cada uno ve y cambia sus datos, pero no sus roles', async () => {
      await abrirPerfil(ANA);
      expect(page().querySelector('usr-roles')).toBeNull();
      escribir('firstName', 'Eva');
      boton('Guardar cambios')!.click();
      const cambio = backend.expectOne(YO);
      expect(cambio.request.method).toBe('PUT');
      expect(cambio.request.body.firstName).toBe('Eva');
      expect(cambio.request.body).not.toHaveProperty('types');
      cambio.flush(ok(null));
      backend.expectOne(YO).flush(ok({ ...ANA, firstName: 'Eva' }));
    });

    it('sube la imagen ya reducida y permite borrarla', async () => {
      await abrirPerfil({ ...ANA, hasImage: false });
      expect(imagen()).toBeNull();
      expect(boton('Borrar imagen')).toBeUndefined();

      elegirArchivo();
      await vi.waitFor(() => {
        const subida = backend.expectOne(`${YO}/imagen`);
        expect(subida.request.method).toBe('PUT');
        expect(subida.request.body.get('imagen').type).toBe('image/jpeg');
        subida.flush(ok(null));
      });
      await estable();
      expect(imagen()?.getAttribute('src')).toBe('blob:imagen');
      expect(boton('Cambiar imagen')).toBeDefined();

      boton('Borrar imagen')!.click();
      await estable();
      boton('Borrar', document.querySelector('mat-dialog-container')!)!.click();
      await vi.waitFor(() => {
        const borrado = backend.expectOne(`${YO}/imagen`);
        expect(borrado.request.method).toBe('DELETE');
        borrado.flush(ok(null));
      });
      await estable();
      expect(imagen()).toBeNull();
    });

    it('avisa si el archivo no es una imagen', async () => {
      await abrirPerfil(ANA);
      reducir.mockRejectedValue(new Error('no es una imagen'));
      elegirArchivo();
      await vi.waitFor(async () => {
        await estable();
        expect(page().querySelector('[role="alert"]')?.textContent).toContain('JPG, PNG o WebP');
      });
      expect(boton('Subir imagen')!.disabled).toBe(false);
    });
  });

  it('la ficha muestra la imagen, y si esta de baja no se puede cambiar', async () => {
    await abrirFicha({ ...ANA, hasImage: true, deletedOn: '2026-12-23T10:00:00Z' });
    backend.expectOne(`${USUARIOS_URL}/1/imagen`).flush(JPG);
    await estable();
    expect(page().querySelector('usr-imagen img')).not.toBeNull();
    expect(boton('Cambiar imagen')).toBeUndefined();
  });

  describe('roles', () => {
    const COCINA: TipoUsuario = {
      code: 'PSYCHO_PROFESIONAL_COCINA',
      group: 'PROFESIONAL',
      name: 'Cocina',
      deletedOn: '2026-12-20T10:00:00Z',
      removable: true,
    };
    const ROLES: TipoUsuario[] = [
      { ...TIPOS[0], createdOn: '2026-12-01T10:00:00Z', removable: false },
      { ...TIPOS[1], removable: true },
      COCINA,
    ];
    const URL_ROLES = `${USUARIOS_URL}/tipos`;
    const responder = (admin = true) => {
      backend.expectOne(URL_ROLES).flush(ok(ROLES));
      backend.expectOne(`${USUARIOS_URL}/permisos`).flush(ok({ admin }));
    };
    const nombres = () =>
      [...page().querySelectorAll('td.mat-column-nombre')].map((c) => c.textContent?.trim());
    const accion = (nombre: string) =>
      page().querySelector<HTMLButtonElement>(`[aria-label="${nombre}"]`);
    const dialogo = () => document.querySelector('mat-dialog-container')!;
    async function abrir(admin?: boolean) {
      await harness.navigateByUrl('/roles');
      responder(admin);
      await estable();
    }
    async function guardar(nombre: string) {
      await estable();
      const campo = dialogo().querySelector<HTMLInputElement>('[formControlName="name"]')!;
      campo.value = nombre;
      campo.dispatchEvent(new Event('input'));
      boton('Guardar', dialogo())!.click();
    }

    it('filtra por grupo y esconde los eliminados', async () => {
      await abrir();
      expect(nombres()).toEqual(['Medicina', 'Paciente']);
      expect(page().textContent).toContain('01/12/2026');
      boton('Clientes')!.click();
      await estable();
      expect(nombres()).toEqual(['Paciente']);
      boton('Profesionales')!.click();
      page().querySelector<HTMLInputElement>('mat-checkbox input')!.click();
      await estable();
      expect(nombres()).toEqual(['Medicina', 'Cocina']);
      expect(page().textContent).toContain('20/12/2026');
    });

    it('quien no es administrador solo los ve', async () => {
      await abrir(false);
      expect(nombres()).toEqual(['Medicina', 'Paciente']);
      expect(boton('Nuevo rol')).toBeUndefined();
      expect(accion('Cambiar nombre de Paciente')).toBeNull();
    });

    it('crea un rol y, si ya existe, lo explica sin cerrar', async () => {
      await abrir();
      boton('Nuevo rol')!.click();
      await guardar(' Limpieza ');
      const alta = backend.expectOne(URL_ROLES);
      expect(alta.request.body).toEqual({ group: 'PROFESIONAL', name: 'Limpieza' });
      alta.flush({ message: 'Ya existe' }, { status: 409, statusText: 'Conflict' });
      await estable();
      expect(dialogo().querySelector('[role="alert"]')?.textContent).toContain('Ya existe');
      await guardar('Limpieza 2');
      backend.expectOne(URL_ROLES).flush(ok(null));
      await vi.waitFor(() => responder());
    });

    it('cambia el nombre', async () => {
      await abrir();
      accion('Cambiar nombre de Medicina')!.click();
      await guardar('Doctores');
      const cambio = backend.expectOne(`${URL_ROLES}/PSYCHO_PROFESIONAL_MEDICINA`);
      expect(cambio.request.method).toBe('PUT');
      expect(cambio.request.body).toEqual({ name: 'Doctores' });
      cambio.flush(ok(null));
      await vi.waitFor(() => responder());
    });

    it('elimina tras confirmar, y explica si no se puede', async () => {
      await abrir();
      expect(accion('Eliminar Medicina')).toBeNull();
      accion('Eliminar Paciente')!.click();
      await estable();
      boton('Eliminar', dialogo())!.click();
      await vi.waitFor(() => {
        const baja = backend.expectOne(`${URL_ROLES}/PSYCHO_CLIENTE_PACIENTE`);
        expect(baja.request.method).toBe('DELETE');
        baja.flush({ message: 'Lo tienen 2 usuarios' }, { status: 409, statusText: 'Conflict' });
      });
      await estable();
      expect(page().querySelector('[role="alert"]')?.textContent).toContain('2 usuarios');
      expect(nombres()).toContain('Paciente');
    });

    it('reactiva los eliminados', async () => {
      await abrir();
      page().querySelector<HTMLInputElement>('mat-checkbox input')!.click();
      await estable();
      accion('Reactivar Cocina')!.click();
      backend.expectOne(`${URL_ROLES}/${COCINA.code}/reactivar`).flush(ok(null));
      responder();
    });
  });

  it('un rol eliminado solo se ofrece a quien ya lo tenia', async () => {
    const eliminado = { ...TIPOS[1], deletedOn: '2026-12-20T10:00:00Z' };
    for (const [types, opciones] of [
      [['PSYCHO_CLIENTE_PACIENTE'], ['Medicina', 'Paciente (eliminado)']],
      [['PSYCHO_PROFESIONAL_MEDICINA'], ['Medicina']],
    ]) {
      await harness.navigateByUrl('/usuarios/1');
      backend.expectOne(`${USUARIOS_URL}/1`).flush(ok({ ...ANA, types }));
      await estable();
      backend.expectOne(`${USUARIOS_URL}/tipos`).flush(ok([TIPOS[0], eliminado]));
      backend.expectOne(`${USUARIOS_URL}/permisos`).flush(ok({ admin: true }));
      await estable();
      await elegirTipos();
      const textos = [...document.querySelectorAll('mat-option')].map((o) => o.textContent?.trim());
      expect(textos).toEqual(opciones);
      document.querySelector<HTMLElement>('.cdk-overlay-backdrop')!.click();
      await harness.navigateByUrl('/roles');
      backend.expectOne(`${USUARIOS_URL}/tipos`).flush(ok([]));
      backend.expectOne(`${USUARIOS_URL}/permisos`).flush(ok({ admin: true }));
      await estable();
    }
  });

  it('solo los profesionales pueden ser administradores', () => {
    const valido = (types: string[], admin: boolean, socrates = false) => {
      const form = crearRolesForm();
      form.setValue({ types, admin, socrates, nietzsche: false });
      return form.valid;
    };
    expect(valido(['PSYCHO_PROFESIONAL_MEDICINA', 'PSYCHO_CLIENTE_PACIENTE'], true)).toBe(true);
    expect(valido(['PSYCHO_CLIENTE_PACIENTE'], false)).toBe(true);
    expect(valido(['PSYCHO_CLIENTE_PACIENTE'], true)).toBe(false);
    expect(valido(['PSYCHO_CLIENTE_PACIENTE'], false, true)).toBe(false);
    expect(valido([], false)).toBe(false);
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
