import { Directive, ElementRef, afterNextRender, inject } from '@angular/core';

/** Desplaza la pagina hasta el elemento al mostrarlo, si no se ve. Para los errores de arriba. */
@Directive({ selector: '[usrALaVista]' })
export class ALaVista {
  constructor() {
    const elemento = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterNextRender(() => elemento.scrollIntoView({ block: 'nearest' }));
  }
}
