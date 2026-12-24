import { Component, DestroyRef, OnInit, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable, filter } from 'rxjs';
import { Confirmar, Pregunta } from './confirmar';
import { REDUCIR_IMAGEN } from './reducir-imagen';
import { UsuariosApi, mensajeDeError } from './usuarios-api';

/** Imagen de un usuario, con sus botones para subirla, cambiarla y borrarla. */
@Component({
  selector: 'usr-imagen',
  imports: [MatButtonModule, MatIconModule],
  template: `
    @if (src(); as url) {
      <img [src]="url" alt="Imagen del usuario" />
    } @else {
      <mat-icon class="sin-imagen" role="img" aria-hidden="false" aria-label="Sin imagen"
        >account_circle</mat-icon
      >
    }
    @if (editable()) {
      <div class="acciones">
        <input
          #archivo
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label="Archivo de imagen"
          hidden
          (change)="subir(archivo)"
        />
        <button matButton="outlined" type="button" [disabled]="ocupado()" (click)="archivo.click()">
          {{ src() ? 'Cambiar imagen' : 'Subir imagen' }}
        </button>
        @if (src()) {
          <button matButton type="button" [disabled]="ocupado()" (click)="borrar()">
            Borrar imagen
          </button>
        }
      </div>
    }
    @if (error()) {
      <p class="aviso" role="alert">{{ error() }}</p>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 16px;
      margin-bottom: 16px;
    }
    img,
    .sin-imagen {
      width: 112px;
      height: 112px;
      border-radius: 50%;
    }
    img {
      object-fit: cover;
    }
    .sin-imagen {
      font-size: 112px;
      color: var(--mat-sys-outline-variant);
    }
    .acciones {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .aviso {
      flex-basis: 100%;
      margin: 0;
      color: var(--mat-sys-error);
    }
  `,
})
export class Imagen implements OnInit {
  private readonly api = inject(UsuariosApi);
  private readonly avisos = inject(MatSnackBar);
  private readonly dialogo = inject(MatDialog);
  private readonly reducir = inject(REDUCIR_IMAGEN);

  readonly id = input.required<string>();
  /** Si ya tiene una al abrir la pantalla. */
  readonly hayImagen = input(false);
  readonly editable = input(true);

  protected readonly src = signal('');
  protected readonly ocupado = signal(false);
  protected readonly error = signal('');

  constructor() {
    inject(DestroyRef).onDestroy(() => this.mostrar());
  }

  ngOnInit(): void {
    if (!this.hayImagen()) return;
    // Se pide con HttpClient, y no en el src, porque hace falta el token.
    this.api.imagen(this.id()).subscribe({
      next: (imagen) => this.mostrar(imagen),
      error: () => this.error.set('No se ha podido cargar la imagen.'),
    });
  }

  protected async subir(campo: HTMLInputElement): Promise<void> {
    const archivo = campo.files?.[0];
    // Para que se pueda volver a elegir el mismo archivo.
    campo.value = '';
    if (!archivo) return;
    this.error.set('');
    this.ocupado.set(true);
    let imagen: Blob;
    try {
      imagen = await this.reducir(archivo);
    } catch {
      this.error.set('No se puede leer ese archivo. Elige una imagen JPG, PNG o WebP.');
      this.ocupado.set(false);
      return;
    }
    this.ejecutar(this.api.cambiarImagen(this.id(), imagen), 'Imagen guardada', imagen);
  }

  protected borrar(): void {
    this.dialogo
      .open<Confirmar, Pregunta, boolean>(Confirmar, {
        data: { titulo: 'Borrar imagen', texto: 'No se puede deshacer.', accion: 'Borrar' },
      })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => this.ejecutar(this.api.borrarImagen(this.id()), 'Imagen borrada'));
  }

  private ejecutar(operacion: Observable<unknown>, aviso: string, imagen?: Blob): void {
    this.error.set('');
    this.ocupado.set(true);
    operacion.subscribe({
      next: () => {
        this.mostrar(imagen);
        this.avisos.open(aviso, undefined, { duration: 4000 });
        this.ocupado.set(false);
      },
      error: (error) => {
        this.error.set(mensajeDeError(error));
        this.ocupado.set(false);
      },
    });
  }

  private mostrar(imagen?: Blob): void {
    if (this.src()) URL.revokeObjectURL(this.src());
    this.src.set(imagen ? URL.createObjectURL(imagen) : '');
  }
}
