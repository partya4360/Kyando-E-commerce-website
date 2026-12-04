import { apiRequest } from './api.js';

export const MEDIA_UPLOAD_EVENT = 'kyando:media-upload';
let uploadSequence = 0;

const notifyUpload = (detail) => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(MEDIA_UPLOAD_EVENT, { detail }));
  }
};

const uploadFile = (url, form, uploadId) => new Promise((resolve, reject) => {
  const request = new XMLHttpRequest();
  request.open('POST', url);
  request.upload.addEventListener('progress', (event) => {
    if (event.lengthComputable) {
      notifyUpload({
        type: 'progress',
        id: uploadId,
        progress: event.total ? event.loaded / event.total : 0
      });
    }
  });
  request.addEventListener('error', () => reject(new Error('Cloudinary upload failed. Check your connection.')));
  request.addEventListener('abort', () => reject(new Error('Cloudinary upload was cancelled.')));
  request.addEventListener('load', () => {
    let result;
    try {
      result = JSON.parse(request.responseText);
    } catch {
      reject(new Error(`Cloudinary returned an invalid response (${request.status}).`));
      return;
    }

    if (request.status < 200 || request.status >= 300) {
      reject(new Error(result.error?.message || `Cloudinary upload failed (${request.status}).`));
      return;
    }
    resolve(result);
  });
  request.send(form);
});

export async function uploadToCloudinary(file, folder, token) {
  const uploadId = `media-upload-${Date.now()}-${++uploadSequence}`;
  notifyUpload({ type: 'start', id: uploadId });

  try {
    const credentials = await apiRequest('/api/storefront/upload-signature', {
      method: 'POST',
      body: JSON.stringify({ folder })
    }, token);
    const form = new FormData();
    form.append('file', file);
    form.append('api_key', credentials.apiKey);
    form.append('public_id', credentials.publicId);
    form.append('timestamp', String(credentials.timestamp));
    form.append('signature', credentials.signature);

    const result = await uploadFile(
      `https://api.cloudinary.com/v1_1/${credentials.cloudName}/${credentials.resourceType}/upload`,
      form,
      uploadId
    );
    if (!result.public_id || !result.version || !result.format || !result.signature
      || result.public_id !== credentials.publicId || result.resource_type !== credentials.resourceType) {
      throw new Error('Cloudinary returned incomplete upload details.');
    }
    return {
      public_id: result.public_id,
      version: result.version,
      format: result.format,
      resource_type: result.resource_type,
      signature: result.signature
    };
  } finally {
    notifyUpload({ type: 'end', id: uploadId });
  }
}
