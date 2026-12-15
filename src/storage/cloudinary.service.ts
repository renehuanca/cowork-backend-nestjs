import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';
import { randomUUID } from 'node:crypto';

export interface UploadedImage {
  url: string;
  publicId: string;
}

/**
 * Extrae el `public_id` de una URL de entrega de Cloudinary.
 * Sirve para borrar el asset sin necesidad de guardar el id en la base de datos.
 */
export function publicIdFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;

  try {
    const { hostname, pathname } = new URL(url);
    if (!hostname.endsWith('cloudinary.com')) return null;

    const marker = '/upload/';
    const markerIndex = pathname.indexOf(marker);
    if (markerIndex === -1) return null;

    const segments = pathname
      .slice(markerIndex + marker.length)
      .split('/')
      .map((segment) => decodeURIComponent(segment));

    // Descarta transformaciones y la versión (v123456) previas al public_id.
    const versionIndex = segments.findIndex((segment) => /^v\d+$/.test(segment));
    const assetSegments = versionIndex === -1 ? segments : segments.slice(versionIndex + 1);
    if (assetSegments.length === 0) return null;

    return assetSegments.join('/').replace(/\.[^./]+$/, '');
  } catch {
    return null;
  }
}

@Injectable()
export class CloudinaryService {
  private readonly logger = new Logger(CloudinaryService.name);
  private readonly folder: string;
  private readonly configured: boolean;

  constructor(private readonly config: ConfigService) {
    const cloudName = config.get<string>('CLOUDINARY_CLOUD_NAME');
    const apiKey = config.get<string>('CLOUDINARY_API_KEY');
    const apiSecret = config.get<string>('CLOUDINARY_API_SECRET');

    this.configured = Boolean(cloudName && apiKey && apiSecret);
    this.folder = config.get<string>('CLOUDINARY_FOLDER', 'cowork/spaces');

    if (!this.configured) {
      this.logger.warn(
        'Cloudinary no está configurado: define CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY y CLOUDINARY_API_SECRET.',
      );
      return;
    }

    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true,
    });
  }

  uploadImage(buffer: Buffer): Promise<UploadedImage> {
    if (!this.configured) {
      throw new InternalServerErrorException(
        'El servicio de imágenes no está configurado en el servidor.',
      );
    }

    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: this.folder,
          public_id: randomUUID(),
          resource_type: 'image',
          overwrite: false,
          transformation: [{ fetch_format: 'auto', quality: 'auto' }],
        },
        (error, result) => {
          if (error || !result) {
            this.logger.error('Error subiendo imagen a Cloudinary', error);
            reject(
              new InternalServerErrorException('No se pudo subir la imagen. Inténtalo de nuevo.'),
            );
            return;
          }

          resolve({ url: result.secure_url, publicId: result.public_id });
        },
      );

      stream.end(buffer);
    });
  }

  async deleteImage(publicId: string): Promise<void> {
    if (!this.configured || !publicId) return;

    try {
      await cloudinary.uploader.destroy(publicId, {
        resource_type: 'image',
        invalidate: true,
      });
    } catch (error) {
      // Borrar el asset no debe impedir eliminar el espacio.
      this.logger.warn(`No se pudo borrar la imagen ${publicId} de Cloudinary`, error);
    }
  }
}
