import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/** Solo se usa al abrir el microfrontend suelto. Dentro de psi se cargan directamente las rutas. */
@Component({
  selector: 'usr-root',
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
export class App {}
