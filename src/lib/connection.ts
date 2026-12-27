interface Connection extends EventTarget {
  saveData?: boolean;
  effectiveType?: string;
}

/** Films are an extra. Whoever saves data or has a slow connection keeps the still pictures. */
export function affordable(): boolean {
  const connection = (navigator as Navigator & { connection?: Connection }).connection;
  return !connection?.saveData && !/2g|3g/.test(connection?.effectiveType ?? '');
}
