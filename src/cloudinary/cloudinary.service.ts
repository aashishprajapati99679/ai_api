import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';
import { randomUUID } from 'node:crypto';

@Injectable()
export class CloudinaryService {
    private readonly logger = new Logger(CloudinaryService.name);

    constructor(configService: ConfigService) {
        const url = new URL(configService.getOrThrow<string>('cloudinary.url'));
        cloudinary.config({
            cloud_name: url.hostname,
            api_key: decodeURIComponent(url.username),
            api_secret: decodeURIComponent(url.password),
            secure: true,
        });
    }

    uploadPdf(buffer: Buffer): Promise<UploadApiResponse> {
        return new Promise((resolve, reject) => {
            cloudinary.uploader
                .upload_stream(
                    {
                        resource_type: 'raw',
                        // resumes hold personal data: no unsigned public access
                        type: 'authenticated',
                        folder: 'resumes',
                        public_id: `${randomUUID()}.pdf`,
                    },
                    (error, result) => {
                        if (error || !result) {
                            reject(new Error(error?.message ?? 'Cloudinary upload failed'));
                            return;
                        }
                        resolve(result);
                    },
                )
                .end(buffer);
        });
    }

    /** Profile photos are shown in the app, so they get a normal public URL. */
    uploadImage(buffer: Buffer): Promise<string> {
        return new Promise((resolve, reject) => {
            cloudinary.uploader
                .upload_stream({ resource_type: 'image', folder: 'profile-photos' }, (error, result) => {
                    if (error || !result) {
                        reject(new Error(error?.message ?? 'Cloudinary upload failed'));
                        return;
                    }
                    resolve(result.secure_url);
                })
                .end(buffer);
        });
    }

    /** Temporary link to view a stored resume; the file has no permanent public URL. */
    getPdfUrl(publicId: string, expiresInSeconds = 300): string {
        return cloudinary.utils.private_download_url(publicId, '', {
            resource_type: 'raw',
            type: 'authenticated',
            expires_at: Math.floor(Date.now() / 1000) + expiresInSeconds,
        });
    }

    /** Best-effort cleanup: a failure here must not hide the original error. */
    async deletePdf(publicId: string): Promise<void> {
        try {
            await cloudinary.uploader.destroy(publicId, {
                resource_type: 'raw',
                type: 'authenticated',
            });
        } catch (error) {
            this.logger.warn(`Could not delete ${publicId}: ${(error as Error).message}`);
        }
    }
}
