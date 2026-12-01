/** localStorage erişimi (gizli sekme / engellenmiş depolama durumunda sessizce yok sayar) */
export function depoOku(anahtar: string): string | null {
  try {
    return window.localStorage.getItem(anahtar);
  } catch {
    return null;
  }
}

export function depoYaz(anahtar: string, deger: string) {
  try {
    window.localStorage.setItem(anahtar, deger);
  } catch {
    /* yok say */
  }
}
