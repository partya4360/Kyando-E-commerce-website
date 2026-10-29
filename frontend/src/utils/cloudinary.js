import { apiRequest } from './api.js';

export async function uploadToCloudinary(file, folder, token) {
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

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${credentials.cloudName}/${credentials.resourceType}/upload`,
    { method: 'POST', body: form }
  );
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error?.message || `Cloudinary upload failed (${response.status}).`);
  }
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
}
