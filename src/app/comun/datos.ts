import { Component, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { DatosForm, hoy } from './formularios';
import { TIPOS_DOCUMENTO } from './modelo';

/** Campos personales, comunes al alta y a la ficha. */
@Component({
  selector: 'usr-datos',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
    <div class="campos" [formGroup]="form()">
      <mat-form-field>
        <mat-label>Nombre</mat-label>
        <input matInput formControlName="firstName" required />
        <mat-error>El nombre es obligatorio</mat-error>
      </mat-form-field>
      <mat-form-field>
        <mat-label>Primer apellido</mat-label>
        <input matInput formControlName="lastName" required />
        <mat-error>El primer apellido es obligatorio</mat-error>
      </mat-form-field>
      <mat-form-field>
        <mat-label>Segundo apellido</mat-label>
        <input matInput formControlName="secondLastName" />
      </mat-form-field>
      <mat-form-field>
        <mat-label>Fecha de nacimiento</mat-label>
        <input
          matInput
          type="date"
          formControlName="birthDate"
          min="1900-01-01"
          [max]="hoy"
          required
        />
        <mat-error>{{
          form().controls.birthDate.hasError('futura')
            ? 'La fecha no puede ser futura'
            : 'La fecha de nacimiento es obligatoria'
        }}</mat-error>
      </mat-form-field>
      <mat-form-field>
        <mat-label>Tipo de documento</mat-label>
        <mat-select formControlName="docIdentType" required>
          @for (tipo of tipos; track tipo.valor) {
            <mat-option [value]="tipo.valor">{{ tipo.texto }}</mat-option>
          }
        </mat-select>
        <mat-error>El tipo de documento es obligatorio</mat-error>
      </mat-form-field>
      <mat-form-field>
        <mat-label>Número de documento</mat-label>
        <input matInput formControlName="docIdent" required />
        <mat-error>El documento es obligatorio</mat-error>
      </mat-form-field>
      <mat-form-field>
        <mat-label>Correo</mat-label>
        <input matInput type="email" formControlName="email" required />
        <mat-error>Escribe un correo válido</mat-error>
      </mat-form-field>
    </div>
  `,
  styles: `
    .campos {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(260px, 100%), 1fr));
      gap: 8px 16px;
    }
  `,
})
export class Datos {
  readonly form = input.required<DatosForm>();
  protected readonly tipos = TIPOS_DOCUMENTO;
  protected readonly hoy = hoy();
}
