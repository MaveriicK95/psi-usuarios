import { Pipe, PipeTransform } from '@angular/core';

export type FormatoDocumento = 'PDF' | 'JPG' | 'PNG';

/** Lo guarda donde tenga configurado el navegador. */
export function descargar(
  contenido: Blob,
  { nombre, formato }: { nombre: string; formato: FormatoDocumento },
): void {
  const url = URL.createObjectURL(contenido);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = `${nombre}.${formato.toLowerCase()}`;
  enlace.click();
  URL.revokeObjectURL(url);
}

/** Por ejemplo, «1,4 MB». */
@Pipe({ name: 'tamano' })
export class Tamano implements PipeTransform {
  transform(bytes: number): string {
    const kb = bytes / 1024;
    const [valor, unidad] = kb < 1000 ? [Math.max(1, Math.round(kb)), 'KB'] : [kb / 1024, 'MB'];
    return `${valor.toLocaleString('es', { maximumFractionDigits: 1 })} ${unidad}`;
  }
}
