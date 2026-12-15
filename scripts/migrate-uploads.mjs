/**
 * Migra las imágenes que quedaron en el disco local (`uploads/spaces`) a Cloudinary.
 *
 * Uso (desde la carpeta backend):
 *   node --env-file=.env scripts/migrate-uploads.mjs
 *
 * Genera `scripts/migrate-uploads.sql` con los UPDATE para reemplazar las URLs viejas
 * (`.../uploads/spaces/<archivo>`) por las nuevas de Cloudinary. Revisa el SQL antes de
 * ejecutarlo en producción.
 */
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { v2 as cloudinary } from 'cloudinary';

const uploadsDir = join(process.cwd(), 'uploads', 'spaces');
const folder = process.env.CLOUDINARY_FOLDER ?? 'cowork/spaces';

const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;

if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
  console.error(
    'Faltan variables: CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY y CLOUDINARY_API_SECRET.',
  );
  process.exit(1);
}

cloudinary.config({
  cloud_name: CLOUDINARY_CLOUD_NAME,
  api_key: CLOUDINARY_API_KEY,
  api_secret: CLOUDINARY_API_SECRET,
  secure: true,
});

let files;
try {
  files = await readdir(uploadsDir);
} catch {
  console.error(`No existe la carpeta ${uploadsDir}.`);
  process.exit(1);
}

if (files.length === 0) {
  console.log('No hay archivos para migrar.');
  process.exit(0);
}

const statements = [];

for (const file of files) {
  const filePath = join(uploadsDir, file);
  const buffer = await readFile(filePath);

  const result = await new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        public_id: file.replace(/\.[^.]+$/, ''),
        format: file.split('.').pop(),
        resource_type: 'image',
        overwrite: true,
        transformation: [{ fetch_format: 'auto', quality: 'auto' }],
      },
      (error, uploaded) => (error || !uploaded ? reject(error) : resolve(uploaded)),
    );
    stream.end(buffer);
  });

  console.log(`${file} -> ${result.secure_url}`);

  const escapedFile = file.replace(/'/g, "''");
  const escapedUrl = result.secure_url.replace(/'/g, "''");
  statements.push(
    `UPDATE spaces SET image = '${escapedUrl}' WHERE image LIKE '%/${escapedFile}';`,
  );
}

const sqlPath = join(process.cwd(), 'scripts', 'migrate-uploads.sql');
await mkdir(join(process.cwd(), 'scripts'), { recursive: true });
await writeFile(sqlPath, statements.join('\n') + '\n', 'utf8');

console.log(`\nListo. SQL generado en ${sqlPath}`);
