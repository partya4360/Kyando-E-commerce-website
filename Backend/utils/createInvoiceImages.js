const sharp = require('sharp');

const PAGE_WIDTH = 1240;
const PAGE_HEIGHT = 1754;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const ITEMS_PER_PAGE = 6;

const escapeXml = (value) => String(value ?? '')
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;');

const formatAmount = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
})}`;

const wrapText = (value, maxChars) => {
  const words = String(value || '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    if (!line) {
      line = word;
    } else if (`${line} ${word}`.length <= maxChars) {
      line += ` ${word}`;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
};

const downloadInvoicePhoto = async (imageUrl) => {
  if (!imageUrl) return null;

  let parsedUrl;
  try {
    parsedUrl = new URL(imageUrl);
  } catch {
    return null;
  }
  if (parsedUrl.protocol !== 'https:' || parsedUrl.hostname !== 'res.cloudinary.com'
    || !parsedUrl.pathname.includes('/image/upload/')) {
    return null;
  }

  parsedUrl.pathname = parsedUrl.pathname.replace('/image/upload/', '/image/upload/f_jpg/');
  try {
    const response = await fetch(parsedUrl, {
      signal: AbortSignal.timeout(15000),
      redirect: 'error'
    });
    if (!response.ok || !response.body
      || !response.headers.get('content-type')?.toLowerCase().startsWith('image/jpeg')) {
      return null;
    }

    const reader = response.body.getReader();
    const chunks = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX_IMAGE_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(Buffer.from(value));
    }

    return await sharp(Buffer.concat(chunks, size), { limitInputPixels: 40000000 })
      .resize(240, 160, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 72 })
      .toBuffer();
  } catch {
    return null;
  }
};

const svgText = (x, y, value, { size = 24, color = '#20211e', weight = 400, anchor = 'start' } = {}) => (
  `<text x="${x}" y="${y}" font-family="Arial, sans-serif" font-size="${size}" ` +
  `font-weight="${weight}" fill="${color}" text-anchor="${anchor}">${escapeXml(value)}</text>`
);

const renderInvoicePage = (order, items, pageIndex, pageCount, photos) => {
  const address = order.address || {};
  const customerName = address.fullName || order.user?.name || 'Customer';
  const shippingAddress = [
    address.street,
    address.city,
    address.postalcode,
    address.country
  ].filter(Boolean).join(', ');
  const date = order.createdAt ? new Date(order.createdAt) : new Date();
  const orderId = String(order._id || '');
  const pageItems = items.map((item, index) => {
    const top = 524 + index * 148;
    const product = item.product;
    const productName = product?.name || 'Product';
    const nameLines = wrapText(productName, 35).slice(0, 3);
    if (wrapText(productName, 35).length > 3) {
      nameLines[2] = `${nameLines[2].slice(0, 31)}...`;
    }
    const quantity = Number(item.quantity || 0);
    const unitPrice = Number(item.price || 0);
    const image = photos.get(product?.imageUrl);
    const imageBlock = image
      ? `<image href="data:image/jpeg;base64,${image.toString('base64')}" x="104" y="${top + 23}" width="112" height="102" preserveAspectRatio="xMidYMid meet"/>`
      : `<rect x="104" y="${top + 23}" width="112" height="102" rx="8" fill="#f3f2ee"/>` +
        svgText(160, top + 81, 'No photo', { size: 15, color: '#777a73', anchor: 'middle' });
    const nameBlock = nameLines.map((line, lineIndex) => (
      svgText(246, top + 53 + lineIndex * 30, line, { size: 22, weight: 600 })
    )).join('');

    return `
      <rect x="80" y="${top}" width="1080" height="148" fill="${index % 2 ? '#ffffff' : '#f8f8f5'}"/>
      ${imageBlock}
      ${nameBlock}
      ${svgText(805, top + 61, String(quantity), { size: 21, anchor: 'end' })}
      ${svgText(970, top + 61, formatAmount(unitPrice), { size: 19, anchor: 'end' })}
      ${svgText(1135, top + 61, formatAmount(quantity * unitPrice), { size: 19, weight: 600, anchor: 'end' })}
      <path d="M80 ${top + 148} H1160" stroke="#e5e5e0" stroke-width="2"/>
    `;
  }).join('');

  const addressLines = wrapText(shippingAddress || 'Not provided', 45).slice(0, 2);
  const addressBlock = addressLines.map((line, index) => (
    svgText(120, 346 + index * 30, line, { size: 19 })
  )).join('');
  const isLastPage = pageIndex === pageCount - 1;
  const totalBlock = isLastPage
    ? `<path d="M790 1465 H1160" stroke="#c9cbc4" stroke-width="2"/>` +
      svgText(800, 1520, 'TOTAL', { size: 23, weight: 700 }) +
      svgText(1150, 1520, formatAmount(order.totalAmount), { size: 30, weight: 700, anchor: 'end' })
    : '';

  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="${PAGE_WIDTH}" height="${PAGE_HEIGHT}" viewBox="0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}">
      <rect width="100%" height="100%" fill="#ffffff"/>
      <rect width="${PAGE_WIDTH}" height="18" fill="#657253"/>
      ${svgText(80, 105, 'KYANDO', { size: 38, weight: 700, color: '#657253' })}
      ${svgText(1160, 101, 'DELIVERY INVOICE', { size: 30, weight: 700, anchor: 'end' })}
      ${svgText(80, 154, `Order: ${orderId}`, { size: 19, color: '#64665f' })}
      ${svgText(1160, 154, date.toLocaleDateString('en-IN'), { size: 19, color: '#64665f', anchor: 'end' })}
      <path d="M80 184 H1160" stroke="#dedfd9" stroke-width="2"/>

      <rect x="80" y="214" width="1080" height="194" rx="8" fill="#f7f7f4"/>
      ${svgText(120, 265, 'BILLED TO', { size: 16, weight: 700, color: '#777a73' })}
      ${svgText(120, 302, customerName, { size: 22, weight: 600 })}
      ${svgText(120, 342, 'SHIPPING ADDRESS', { size: 16, weight: 700, color: '#777a73' })}
      ${addressBlock}
      ${svgText(710, 265, 'CUSTOMER EMAIL', { size: 16, weight: 700, color: '#777a73' })}
      ${svgText(710, 302, order.user?.email || 'Not provided', { size: 20 })}
      ${svgText(710, 342, 'PAYMENT STATUS', { size: 16, weight: 700, color: '#777a73' })}
      ${svgText(710, 378, order.paymentStatus || (order.paymentId ? 'Paid' : 'Pending'), { size: 20 })}
      ${svgText(1160, 378, `Page ${pageIndex + 1} of ${pageCount}`, { size: 16, color: '#777a73', anchor: 'end' })}

      ${svgText(80, 460, pageIndex ? 'ORDER ITEMS · CONTINUED' : 'ORDER ITEMS', { size: 22, weight: 700 })}
      <rect x="80" y="474" width="1080" height="50" rx="5" fill="#f0f1ed"/>
      ${svgText(246, 507, 'PRODUCT', { size: 15, weight: 700, color: '#64665f' })}
      ${svgText(805, 507, 'QTY', { size: 15, weight: 700, color: '#64665f', anchor: 'end' })}
      ${svgText(970, 507, 'UNIT PRICE', { size: 15, weight: 700, color: '#64665f', anchor: 'end' })}
      ${svgText(1135, 507, 'AMOUNT', { size: 15, weight: 700, color: '#64665f', anchor: 'end' })}
      ${pageItems}
      ${totalBlock}
      ${svgText(80, 1680, `Thank you for shopping with Kyando · Order ${orderId}`, { size: 15, color: '#777a73' })}
    </svg>
  `;
};

const createInvoiceImages = async (order) => {
  const items = order.items || [];
  const photoUrls = [...new Set(items.map((item) => item.product?.imageUrl).filter(Boolean))];
  const photos = new Map();
  await Promise.all(photoUrls.map(async (url) => {
    const image = await downloadInvoicePhoto(url);
    if (image) photos.set(url, image);
  }));

  const pages = [];
  const pageCount = Math.max(1, Math.ceil(items.length / ITEMS_PER_PAGE));
  for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
    const pageItems = items.slice(pageIndex * ITEMS_PER_PAGE, (pageIndex + 1) * ITEMS_PER_PAGE);
    const svg = renderInvoicePage(order, pageItems, pageIndex, pageCount, photos);
    pages.push(await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer());
  }
  return pages;
};

module.exports = createInvoiceImages;
