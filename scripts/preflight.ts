/** What is still missing before publishing. Run: npm run preflight */
import { site } from '../src/config/site.ts';

const pending: string[] = [];
if (!site.email)
  pending.push(
    'Correo de contacto: rellena `email` en src/config/site.ts. Sin él, el formulario solo deja copiar el mensaje.',
  );
if (!site.url)
  pending.push(
    'Dominio: rellena `url` en src/config/site.ts. De él salen la URL canónica, los enlaces entre idiomas y la imagen al compartir.',
  );
pending.push(
  'Aviso legal: necesita los datos del titular (nombre o razón social, NIF, domicilio, correo). No están en la documentación recibida.',
);

console.log(`Pendiente antes de publicar:\n${pending.map((line) => `  - ${line}`).join('\n')}`);
process.exitCode = site.email && site.url ? 0 : 1;
