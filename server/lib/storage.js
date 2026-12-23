import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { v2 as cloudinary } from 'cloudinary';

const EXT_BY_MIME = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/avif': '.avif'
};

export function hasValidImageMagicBytes(buffer, mimetype) {
  if (!buffer || buffer.length < 12) return false;
  if (mimetype === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimetype === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimetype === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mimetype === 'image/avif') {
    const ftyp = buffer.subarray(4, 8).toString('ascii');
    const brand = buffer.subarray(8, 12).toString('ascii');
    return ftyp === 'ftyp' && /avif|avis|mif1|msf1/i.test(brand);
  }
  return false;
}

function safeLocalPath(uploadsDir, filename) {
  if (!filename) return null;
  const base = path.basename(String(filename));
  const resolved = path.resolve(uploadsDir, base);
  const resolvedDir = path.resolve(uploadsDir);
  if (!resolved.startsWith(resolvedDir + path.sep)) {
    return null;
  }
  return resolved;
}

export function createStorage({ uploadsDir }) {
  fs.mkdirSync(uploadsDir, { recursive: true });

  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();
  const useCloudinary = Boolean(cloudName && apiKey && apiSecret);

  if (useCloudinary) {
    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true
    });
  }

  function uploadBufferToCloudinary(buffer, options) {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(options, (err, result) => {
        if (err) {
          const msg = err.http_code === 403 || err.http_code === 401
            ? 'Cloudinary rejected the upload (401/403). Please check that your Cloudinary API Key has upload/create permissions.'
            : `Image storage upload failed: ${err.message || 'Unknown error'}`;
          const wrapped = new Error(msg);
          wrapped.statusCode = 502;
          wrapped.isSafeMessage = true;
          return reject(wrapped);
        }
        resolve(result);
      });
      stream.end(buffer);
    });
  }

  return {
    mode: useCloudinary ? 'cloudinary' : 'local',
    isCloudinary: useCloudinary,

    async saveGalleryImage(file) {
      if (useCloudinary) {
        const result = await uploadBufferToCloudinary(file.buffer, {
          folder: 'abdullah-bureau/gallery',
          resource_type: 'image',
          type: 'upload',
          allowed_formats: ['jpg', 'jpeg', 'png', 'webp', 'avif']
        });
        return {
          filename: result.public_id,
          url: result.secure_url,
          provider: 'cloudinary'
        };
      }

      const ext = EXT_BY_MIME[file.mimetype] || '.jpg';
      const filename = `gallery-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
      const fullPath = safeLocalPath(uploadsDir, filename);
      await fs.promises.writeFile(fullPath, file.buffer);
      return {
        filename,
        url: `/uploads/${filename}`,
        provider: 'local'
      };
    },

    async saveProfilePhoto(file) {
      if (useCloudinary) {
        // Store profile photos with 'authenticated' delivery so raw public URLs cannot be accessed.
        const result = await uploadBufferToCloudinary(file.buffer, {
          folder: 'abdullah-bureau/profiles',
          resource_type: 'image',
          type: 'authenticated',
          allowed_formats: ['jpg', 'jpeg', 'png', 'webp']
        });
        return {
          filename: result.public_id,
          provider: 'cloudinary'
        };
      }

      const ext = EXT_BY_MIME[file.mimetype] || '.jpg';
      const filename = `profile-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
      const fullPath = safeLocalPath(uploadsDir, filename);
      await fs.promises.writeFile(fullPath, file.buffer);
      return {
        filename,
        provider: 'local'
      };
    },

    getSignedProfilePhotoUrl(publicId, ttlSeconds = 300) {
      if (!useCloudinary || !publicId) return null;
      const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
      return cloudinary.utils.url(publicId, {
        resource_type: 'image',
        type: 'authenticated',
        sign_url: true,
        secure: true,
        expires_at: expiresAt
      });
    },

    async sendProfilePhoto(res, row) {
      if (!row?.filename) {
        return res.status(404).json({ error: 'Profile photo not found.' });
      }
      const provider = row.image_provider || 'local';

      if (provider === 'cloudinary' && useCloudinary) {
        const signedUrl = this.getSignedProfilePhotoUrl(row.filename, 300);
        const upstream = await fetch(signedUrl);
        if (!upstream.ok) {
          return res.status(404).json({ error: 'Profile photo not found in storage.' });
        }
        const contentType = upstream.headers.get('content-type') || 'image/jpeg';
        const arrayBuf = await upstream.arrayBuffer();
        res.set({
          'Content-Type': contentType,
          'Cache-Control': 'no-store, no-cache, must-revalidate, private',
          Pragma: 'no-cache'
        });
        return res.send(Buffer.from(arrayBuf));
      }

      const fullPath = safeLocalPath(uploadsDir, row.filename);
      if (!fullPath || !fs.existsSync(fullPath)) {
        return res.status(404).json({ error: 'Profile photo file not found.' });
      }
      res.set({
        'Cache-Control': 'no-store, no-cache, must-revalidate, private',
        Pragma: 'no-cache'
      });
      return res.sendFile(fullPath);
    },

    async deleteImage(filename, provider = 'local', isPrivate = false) {
      if (!filename) return;
      if (provider === 'cloudinary' && useCloudinary) {
        try {
          await cloudinary.uploader.destroy(filename, {
            resource_type: 'image',
            type: isPrivate ? 'authenticated' : 'upload',
            invalidate: true
          });
        } catch (err) {
          console.error('Failed to delete Cloudinary asset:', err.message);
        }
        return;
      }

      const fullPath = safeLocalPath(uploadsDir, filename);
      if (fullPath) {
        await fs.promises.rm(fullPath, { force: true }).catch(() => {});
      }
    }
  };
}
