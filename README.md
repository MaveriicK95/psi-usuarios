# psi-usuarios

Microfrontend de usuarios. `psi` carga la gestion de usuarios y de roles en `/administracion`, solo para profesionales de administracion o
medicina, administradores y superusuarios, y el perfil propio en `/perfil`, para todos.

## Arrancar

Necesita Node.js 26, los microservicios `security` (1001), `users` (1002) e `historias` (1003), y `psi` (4200).

```
npm install
npm start
```

Se sirve en `http://localhost:4201`, pero **se usa desde `http://localhost:4200/administracion/usuarios`**: la sesion
y el token los pone `psi`. Abierto suelto muestra las pantallas, pero las llamadas dan 401.

- `npm test`: tests
- `npm run build`: compilacion de produccion en `dist/`

## Que expone

`./routes` (`src/app/usuarios.routes.ts`): listado, alta (`nuevo`) y ficha (`:id`).
`./roles` (`src/app/roles/roles.routes.ts`): roles que se pueden dar a los usuarios.
`./pacientes` (`src/app/pacientes/pacientes.routes.ts`): pacientes, su terapeuta y su historia.
`./perfil` (`src/app/perfil/perfil.routes.ts`): datos e imagen de quien ha iniciado sesion.
Las direcciones de los microservicios estan en `src/app/comun/api.config.ts`.

Las versiones de Angular y Angular Material tienen que coincidir con las de `psi`, porque se comparten.
