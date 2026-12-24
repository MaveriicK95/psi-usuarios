import { InjectionToken } from '@angular/core';

const LADO_MAXIMO = 512;

/**
 * La reduce antes de subirla y la convierte a JPG. Asi ocupa poco y no lleva los datos que guarda la camara,
 * como el lugar en el que se hizo la foto.
 */
async function reducirImagen(archivo: Blob): Promise<Blob> {
  const imagen = await createImageBitmap(archivo);
  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.max(1, Math.round(imagen.width * escala));
  lienzo.height = Math.max(1, Math.round(imagen.height * escala));
  const dibujo = lienzo.getContext('2d')!;
  // JPG no tiene transparencias: sin esto, saldrian en negro.
  dibujo.fillStyle = '#fff';
  dibujo.fillRect(0, 0, lienzo.width, lienzo.height);
  dibujo.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  imagen.close();
  return new Promise((resolve, reject) =>
    lienzo.toBlob(
      (jpg) => (jpg ? resolve(jpg) : reject(new Error('Sin imagen'))),
      'image/jpeg',
      0.85,
    ),
  );
}

export const REDUCIR_IMAGEN = new InjectionToken<(archivo: Blob) => Promise<Blob>>(
  'REDUCIR_IMAGEN',
  {
    providedIn: 'root',
    factory: () => reducirImagen,
  },
);
