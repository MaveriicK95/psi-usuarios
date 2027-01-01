# psi-usuarios

Microfrontend de usuarios, roles, pacientes y perfil. Como arrancarlo y que expone: @README.md
Proyectos hermanos: `psi` (contenedor, 4200), `security` (1001), `users` (1002) e `historias` (1003).

## Comandos

- `npx ng test --watch=false`: tests (Vitest), una sola vez
- `npx prettier --check src`: formato
- `npx tsc --noEmit -p tsconfig.app.json`: tipos. Sirve para comprobar el codigo con `npm start` en marcha, cuando
  **no** se puede ejecutar `ng build`: comparten cache y la web se queda en blanco.

## Reglas

- Angular 22 sin zone.js: el estado de los componentes va en signals.
- Los formularios son reactivos (`comun/formularios.ts`). No mezclar con Signal Forms salvo que se decida migrarlos todos.
- Nombres de componentes, metodos y variables en castellano, como el resto del codigo.
- Lo que compartan varias pantallas va en `comun/`: llamadas, modelo, formularios, dialogo de confirmar, estilos.
- Los errores se muestran con `mensajeDeError`, que usa el mensaje del microservicio.
- Lo que puede hacer quien ha entrado viene de `GET /usuarios/permisos`. `superuser` y `nietzsche` solo llegan a quien
  lo es: no mostrar a los demas nada que revele que esos permisos existen.
- Al paciente no se le muestra nunca la puntuacion de un cuestionario, ni que una respuesta avisa a su terapeuta. La
  pantalla de contestar lleva siempre el aviso del 024 y el 112.
- En la ficha, si falla una parte (citas, datos, cuestionarios) las demas se siguen viendo.
- Confirmar antes de perder un texto sin guardar, tambien al salir de la pagina (`canDeactivate`).
- Una pantalla nueva se expone en `federation.config.mjs` y se enlaza desde `psi`; despues, reiniciar los dos.
- Los colores van en variables (`--psi-*` y `--mat-sys-*`, en `src/styles.scss`), no escritos en cada pantalla ni como valor por
  defecto de `var()`. La paleta es la misma que en `psi`: se cambia en las tres webs a la vez.
- Las versiones de Angular y Material son las mismas que en `psi`: se actualizan a la vez.
