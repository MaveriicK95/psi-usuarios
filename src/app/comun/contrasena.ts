import { Component, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';

/** Contrasena que se puede mostrar para comprobar lo escrito. Comun al alta, a la ficha y al perfil. */
@Component({
  selector: 'usr-contrasena',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    ReactiveFormsModule,
  ],
  template: `
    <mat-form-field subscriptSizing="dynamic">
      <mat-label>{{ etiqueta() }}</mat-label>
      <input
        matInput
        [type]="visible() ? 'text' : 'password'"
        [formControl]="control()"
        [autocomplete]="actual() ? 'current-password' : 'new-password'"
        autocapitalize="none"
        spellcheck="false"
        required
      />
      <button
        matSuffix
        matIconButton
        type="button"
        [attr.aria-label]="visible() ? 'Ocultar la contraseña' : 'Mostrar la contraseña'"
        (click)="visible.set(!visible())"
      >
        <mat-icon>{{ visible() ? 'visibility_off' : 'visibility' }}</mat-icon>
      </button>
      <!-- Un bloque por elemento: con dos juntos, Material no los coloca en su sitio. -->
      @if (!actual()) {
        <mat-hint
          >16 caracteres o más, con número, minúscula, mayúscula y carácter especial</mat-hint
        >
      }
      <mat-error>{{
        actual()
          ? 'Escribe tu contraseña actual'
          : 'Necesita 16 caracteres o más, con número, minúscula, mayúscula y carácter especial'
      }}</mat-error>
    </mat-form-field>
  `,
  styles: `
    :host {
      display: block;
    }
    mat-form-field {
      width: 100%;
    }
  `,
})
export class Contrasena {
  readonly control = input.required<FormControl<string>>();
  readonly etiqueta = input('Contraseña');
  /** La que ya tiene, en lugar de una nueva. */
  readonly actual = input(false);
  protected readonly visible = signal(false);
}
