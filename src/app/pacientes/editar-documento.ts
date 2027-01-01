import { Component, ElementRef, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { obligatorio, senalarErrores } from '../comun/formularios';
import { mensajeDeError } from '../comun/usuarios-api';
import { Documento, DocumentosApi, TIPOS, Tipo } from './documentos-api';

const MAXIMO = 10 * 1024 * 1024;

/** Sin documento, sube uno nuevo. Se cierra con `true` si se ha guardado. */
@Component({
  selector: 'usr-editar-documento',
  imports: [
    MatButtonModule,
    MatCheckboxModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    ReactiveFormsModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ documento ? 'Modificar documento' : 'Subir documento' }}</h2>
    <form [formGroup]="form" (ngSubmit)="guardar()" novalidate>
      <mat-dialog-content>
        @if (!documento) {
          <div class="archivo">
            <button
              matButton="outlined"
              type="button"
              aria-describedby="archivo-elegido"
              (click)="selector.click()"
            >
              {{ archivo() ? 'Cambiar archivo' : 'Elegir archivo' }}
            </button>
            <input
              #selector
              type="file"
              hidden
              accept="application/pdf,image/jpeg,image/png"
              (change)="elegir(selector)"
            />
            <span id="archivo-elegido">{{
              archivo()?.name ?? 'PDF, JPG o PNG, de 10 MB como máximo'
            }}</span>
          </div>
        }
        <mat-form-field>
          <mat-label>Nombre</mat-label>
          <input matInput formControlName="nombre" maxlength="150" autocomplete="off" required />
          <mat-error>El nombre es obligatorio</mat-error>
        </mat-form-field>
        <mat-form-field subscriptSizing="dynamic">
          <mat-label>Tipo</mat-label>
          <mat-select formControlName="tipo">
            @for (tipo of tipos; track tipo[0]) {
              <mat-option [value]="tipo[0]">{{ tipo[1] }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-checkbox formControlName="compartido">Compartir con el paciente</mat-checkbox>
        <p class="ayuda">Si lo compartes, podrá verlo y descargarlo desde su espacio.</p>
        @if (error()) {
          <p class="aviso" role="alert">{{ error() }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button matButton type="button" mat-dialog-close>Cancelar</button>
        <button matButton="filled" type="submit" [disabled]="ocupado()">
          {{ documento ? 'Guardar' : 'Subir' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    mat-form-field {
      display: block;
      margin: 8px 0;
    }
    .archivo {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      margin-bottom: 16px;
      overflow-wrap: anywhere;
    }
    .ayuda {
      margin: 0 0 0 40px;
      font: var(--mat-sys-body-small);
    }
    .aviso {
      color: var(--mat-sys-error);
    }
  `,
})
export class EditarDocumento {
  private readonly api = inject(DocumentosApi);
  private readonly dialogo = inject<MatDialogRef<EditarDocumento, boolean>>(MatDialogRef);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly datos = inject<{ paciente: string; documento?: Documento }>(MAT_DIALOG_DATA);

  protected readonly documento = this.datos.documento;
  protected readonly tipos = Object.entries(TIPOS);
  protected readonly archivo = signal<File | undefined>(undefined);
  protected readonly ocupado = signal(false);
  protected readonly error = signal('');
  protected readonly form = new FormGroup({
    nombre: new FormControl(this.documento?.nombre ?? '', {
      nonNullable: true,
      validators: obligatorio,
    }),
    tipo: new FormControl<Tipo>(this.documento?.tipo ?? 'INFORME', { nonNullable: true }),
    compartido: new FormControl(this.documento?.compartido ?? false, { nonNullable: true }),
  });

  protected elegir(selector: HTMLInputElement): void {
    const archivo = selector.files?.[0];
    // Para que elegir otra vez el mismo tambien cuente.
    selector.value = '';
    if (!archivo) return;
    if (archivo.size > MAXIMO) {
      this.error.set('El archivo no puede superar los 10 MB');
      return;
    }
    this.error.set('');
    this.archivo.set(archivo);
    const { nombre } = this.form.controls;
    if (!nombre.dirty) nombre.setValue(archivo.name.replace(/\.[^.]*$/, '').slice(0, 150));
  }

  protected guardar(): void {
    if (this.ocupado()) return;
    const archivo = this.archivo();
    if (!this.documento && !archivo) {
      this.error.set('Elige el archivo que quieres subir');
      return;
    }
    if (this.form.invalid) {
      senalarErrores(this.form, this.elemento);
      return;
    }
    const datos = this.form.getRawValue();
    this.ocupado.set(true);
    this.error.set('');
    (this.documento
      ? this.api.modificar(this.datos.paciente, this.documento, datos)
      : this.api.subir(this.datos.paciente, datos, archivo!)
    ).subscribe({
      next: () => this.dialogo.close(true),
      error: (error) => {
        this.error.set(mensajeDeError(error));
        this.ocupado.set(false);
      },
    });
  }
}
