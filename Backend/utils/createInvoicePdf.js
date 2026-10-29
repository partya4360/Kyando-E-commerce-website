const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 48;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

const formatAmount = (amount) => `INR ${Number(amount || 0).toLocaleString('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
})}`;

const asPdfText = (value) => String(value ?? '')
  .normalize('NFKD')
  .replace(/[^\x20-\x7e]/g, '?')
  .replace(/([\\()])/g, '\\$1');

const getJpegDimensions = (buffer) => {
  const startOfFrameMarkers = new Set([
    0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf
  ]);

  for (let index = 2; index < buffer.length - 9;) {
    if (buffer[index] !== 0xff) {
      index += 1;
      continue;
    }

    while (buffer[index] === 0xff) {
      index += 1;
    }
    const marker = buffer[index];
    index += 1;
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      continue;
    }

    const segmentLength = buffer.readUInt16BE(index);
    if (startOfFrameMarkers.has(marker)) {
      const height = buffer.readUInt16BE(index + 3);
      const width = buffer.readUInt16BE(index + 5);
      const components = buffer[index + 7];
      if (!width || !height || components !== 3) {
        throw new Error('An invoice photo uses an unsupported JPEG color format.');
      }
      return { width, height };
    }
    index += segmentLength;
  }

  throw new Error('An invoice photo is not a valid JPEG image.');
};

const downloadInvoicePhoto = async (imageUrl) => {
  if (!imageUrl) {
    return null;
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(imageUrl);
  } catch {
    return null;
  }

  if (parsedUrl.protocol !== 'https:' || parsedUrl.hostname !== 'res.cloudinary.com') {
    return null;
  }
  if (!parsedUrl.pathname.includes('/image/upload/')) {
    return null;
  }

  parsedUrl.pathname = parsedUrl.pathname.replace('/image/upload/', '/image/upload/f_jpg/');

  try {
    const response = await fetch(parsedUrl, {
      signal: AbortSignal.timeout(15000),
      redirect: 'error'
    });
    if (!response.ok || !response.body) {
      return null;
    }
    if (!response.headers.get('content-type')?.toLowerCase().startsWith('image/jpeg')) {
      return null;
    }

    const reader = response.body.getReader();
    const chunks = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      size += value.length;
      if (size > MAX_IMAGE_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(Buffer.from(value));
    }

    const buffer = Buffer.concat(chunks, size);
    return { buffer, ...getJpegDimensions(buffer) };
  } catch {
    return null;
  }
};

const createInvoicePdf = async (order) => {
  const photos = new Map();
  for (const item of order.items) {
    const product = item.product;
    if (!product) {
      continue;
    }
    const urls = [product.imageUrl, ...(product.galleryImages || []).map((image) => image.url)]
      .filter(Boolean);
    for (const url of urls) {
      if (!photos.has(url)) {
        photos.set(url, downloadInvoicePhoto(url));
      }
    }
  }

  const resolvedPhotos = [];
  for (const [url, promise] of photos) {
    try {
      const photo = await promise;
      if (photo) {
        resolvedPhotos.push([url, photo]);
      }
    } catch {
      // Ignore deleted or inaccessible product photos so the invoice still renders.
    }
  }

  const photoMap = new Map(resolvedPhotos);

  const objects = [null];
  const reserveObject = () => {
    objects.push(null);
    return objects.length - 1;
  };
  const addObject = (value) => {
    objects.push(Buffer.isBuffer(value) ? value : Buffer.from(value, 'ascii'));
    return objects.length - 1;
  };
  const catalogId = reserveObject();
  const pagesId = reserveObject();
  const regularFontId = addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const boldFontId = addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const photoObjectIds = new Map();

  for (const [url, photo] of photoMap) {
    const imageObjectId = objects.length;
    const imageHeader = Buffer.from(
      `<< /Type /XObject /Subtype /Image /Width ${photo.width} /Height ${photo.height} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${photo.buffer.length} >>\nstream\n`,
      'ascii'
    );
    const imageFooter = Buffer.from('\nendstream', 'ascii');
    objects.push(Buffer.concat([imageHeader, photo.buffer, imageFooter]));
    photoObjectIds.set(url, imageObjectId);
  }

  const pages = [];
  let operations = [];
  let pagePhotos = new Set();
  let y = 48;

  const addText = (value, x, top, size = 10, bold = false, color = '0.12 0.12 0.12') => {
    operations.push(
      `q ${color} rg BT /${bold ? 'F2' : 'F1'} ${size} Tf 1 0 0 1 ${x.toFixed(2)} ` +
      `${(PAGE_HEIGHT - top - size).toFixed(2)} Tm (${asPdfText(value)}) Tj ET Q`
    );
  };
  const addLine = (x1, top1, x2, top2, color = '0.85 0.85 0.85', width = 0.7) => {
    operations.push(
      `q ${color} RG ${width} w ${x1.toFixed(2)} ${(PAGE_HEIGHT - top1).toFixed(2)} m ` +
      `${x2.toFixed(2)} ${(PAGE_HEIGHT - top2).toFixed(2)} l S Q`
    );
  };
  const addRect = (x, top, width, height, color) => {
    operations.push(
      `q ${color} rg ${x.toFixed(2)} ${(PAGE_HEIGHT - top - height).toFixed(2)} ` +
      `${width.toFixed(2)} ${height.toFixed(2)} re f Q`
    );
  };
  const addImage = (url, x, top, width, height) => {
    const photo = photoMap.get(url);
    if (!photo) {
      return;
    }
    const scale = Math.min(width / photo.width, height / photo.height);
    const imageWidth = photo.width * scale;
    const imageHeight = photo.height * scale;
    const imageX = x + (width - imageWidth) / 2;
    const imageY = PAGE_HEIGHT - top - (height + imageHeight) / 2;
    const imageObjectId = photoObjectIds.get(url);
    if (imageObjectId === undefined) {
      return;
    }
    const imageName = `Im${imageObjectId}`;
    operations.push(
      `q ${imageWidth.toFixed(2)} 0 0 ${imageHeight.toFixed(2)} ${imageX.toFixed(2)} ` +
      `${imageY.toFixed(2)} cm /${imageName} Do Q`
    );
    pagePhotos.add(imageObjectId);
    operations.push(
      `q 0.88 0.88 0.88 RG 0.5 w ${x.toFixed(2)} ${(PAGE_HEIGHT - top - height).toFixed(2)} ` +
      `${width.toFixed(2)} ${height.toFixed(2)} re S Q`
    );
  };
  const wrapText = (value, maxChars) => {
    const words = String(value || 'Not provided').split(/\s+/);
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
    if (line) {
      lines.push(line);
    }
    return lines;
  };
  const drawWrapped = (value, x, top, maxChars, lineHeight = 13, size = 9) => {
    const lines = wrapText(value, maxChars);
    lines.forEach((line, index) => addText(line, x, top + index * lineHeight, size));
    return lines.length * lineHeight;
  };
  const startPage = (continued = false) => {
    operations = [];
    pagePhotos = new Set();
    pages.push({ operations, photos: pagePhotos });
    if (continued) {
      addText('WearValut - DELIVERY INVOICE (CONTINUED)', MARGIN, 34, 9, true, '0.35 0.35 0.35');
      addLine(MARGIN, 51, PAGE_WIDTH - MARGIN, 51);
      y = 68;
    }
  };
  const ensureSpace = (height) => {
    if (y + height > PAGE_HEIGHT - MARGIN) {
      startPage(true);
    }
  };

  startPage();
  const address = order.address || {};
  const customerName = address.fullName || order.user?.name || 'Customer';
  const shippingAddress = [
    address.street,
    address.city,
    address.postalcode,
    address.country
  ].filter(Boolean).join(', ');
  const orderDate = order.createdAt ? new Date(order.createdAt) : new Date();
  const right = PAGE_WIDTH - MARGIN;
  const columnGap = 24;
  const columnWidth = (right - MARGIN - columnGap) / 2;
  addText('WearValut', MARGIN, y, 25, true);
  addText('DELIVERY INVOICE', right - 175, y + 4, 15, true, '0.35 0.35 0.35');
  y += 39;
  addText(`Order: ${order._id}`, right - 175, y, 9, false, '0.35 0.35 0.35');
  addText('Order completed - thank you for shopping with us', MARGIN, y, 9, false, '0.4 0.4 0.4');
  y += 24;
  addLine(MARGIN, y, right, y);
  y += 16;

  const details = [
    { label: 'BILLED TO', value: customerName, x: MARGIN, width: columnWidth },
    { label: 'ORDER DATE', value: orderDate.toLocaleDateString('en-IN'), x: MARGIN + columnWidth + columnGap, width: columnWidth },
    { label: 'SHIPPING ADDRESS', value: shippingAddress, x: MARGIN, width: columnWidth },
    { label: 'STATUS', value: String(order.status || 'delivered').toUpperCase(), x: MARGIN + columnWidth + columnGap, width: columnWidth },
    { label: 'CUSTOMER EMAIL', value: order.user?.email, x: MARGIN, width: columnWidth },
    { label: 'PAYMENT STATUS', value: order.paymentStatus || (order.paymentId ? 'paid' : 'pending'), x: MARGIN + columnWidth + columnGap, width: columnWidth }
  ];
  for (let index = 0; index < details.length; index += 2) {
    const leftDetail = details[index];
    const rightDetail = details[index + 1];
    addText(leftDetail.label, leftDetail.x, y, 8, true, '0.45 0.45 0.45');
    addText(rightDetail.label, rightDetail.x, y, 8, true, '0.45 0.45 0.45');
    const leftHeight = drawWrapped(leftDetail.value, leftDetail.x, y + 13, 44);
    const rightHeight = drawWrapped(rightDetail.value, rightDetail.x, y + 13, 44);
    y += Math.max(leftHeight, rightHeight, 13) + 13;
  }

  y += 4;
  addText('ORDER ITEMS', MARGIN, y, 12, true);
  y += 20;
  addRect(MARGIN, y, right - MARGIN, 23, '0.95 0.96 0.97');
  addText('PRODUCT', MARGIN + 8, y + 7, 8, true, '0.35 0.35 0.35');
  addText('QTY', right - 164, y + 7, 8, true, '0.35 0.35 0.35');
  addText('UNIT PRICE', right - 124, y + 7, 8, true, '0.35 0.35 0.35');
  addText('AMOUNT', right - 62, y + 7, 8, true, '0.35 0.35 0.35');
  y += 31;

  for (const item of order.items) {
    const product = item.product;
    const productName = product?.name || 'Product';
    const quantity = Number(item.quantity || 0);
    const unitPrice = Number(item.price || 0);
    const nameLines = wrapText(productName, 43);
    const rowHeight = Math.max(27, nameLines.length * 12 + 12);
    ensureSpace(rowHeight + 8);
    nameLines.forEach((line, index) => addText(line, MARGIN + 8, y + 7 + index * 12, 9));
    addText(String(quantity), right - 164, y + 7, 9);
    addText(formatAmount(unitPrice), right - 124, y + 7, 8);
    addText(formatAmount(quantity * unitPrice), right - 62, y + 7, 8);
    y += rowHeight;
    addLine(MARGIN, y, right, y, '0.9 0.9 0.9', 0.5);
    y += 10;

    const imageUrls = product
      ? [product.imageUrl, ...(product.galleryImages || []).map((image) => image.url)].filter(Boolean)
      : [];
    const availableImageUrls = imageUrls.filter((url) => photoMap.has(url));
    if (!availableImageUrls.length) {
      ensureSpace(26);
      addText('No product photos available', MARGIN + 8, y, 8, false, '0.5 0.5 0.5');
      y += 19;
      continue;
    }

    ensureSpace(20);
    addText(`${productName} - product photos`, MARGIN + 8, y, 8, true, '0.4 0.4 0.4');
    y += 15;
    const columns = 3;
    const gap = 10;
    const photoWidth = (right - MARGIN - gap * (columns - 1)) / columns;
    const photoHeight = 96;
    for (let index = 0; index < availableImageUrls.length; index += columns) {
      ensureSpace(photoHeight + 12);
      for (let column = 0; column < columns && index + column < availableImageUrls.length; column += 1) {
        addImage(availableImageUrls[index + column], MARGIN + column * (photoWidth + gap), y, photoWidth, photoHeight);
      }
      y += photoHeight + 12;
    }
    y += 5;
  }

  ensureSpace(80);
  y += 5;
  addLine(right - 210, y, right, y, '0.7 0.7 0.7');
  y += 15;
  addText('TOTAL PAID', right - 210, y, 10, true);
  addText(formatAmount(order.totalAmount), right - 112, y - 2, 13, true);
  y += 25;
  addText('This invoice reflects the order total recorded by WearValut.', MARGIN, y, 8, false, '0.4 0.4 0.4');

  const pageObjectIds = [];
  for (const page of pages) {
    const stream = Buffer.from(page.operations.join('\n'), 'ascii');
    const contentObjectId = addObject(Buffer.concat([
      Buffer.from(`<< /Length ${stream.length} >>\nstream\n`, 'ascii'),
      stream,
      Buffer.from('\nendstream', 'ascii')
    ]));
    const xObjects = [...page.photos]
      .map((objectId) => `/Im${objectId} ${objectId} 0 R`)
      .join(' ');
    const pageObjectId = addObject(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] ` +
      `/Resources << /Font << /F1 ${regularFontId} 0 R /F2 ${boldFontId} 0 R >> ` +
      `/XObject << ${xObjects} >> >> /Contents ${contentObjectId} 0 R >>`
    );
    pageObjectIds.push(pageObjectId);
  }

  objects[catalogId] = Buffer.from(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`, 'ascii');
  objects[pagesId] = Buffer.from(
    `<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjectIds.length} >>`,
    'ascii'
  );

  const parts = [Buffer.from('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n', 'binary')];
  const offsets = [0];
  let fileLength = parts[0].length;
  for (let id = 1; id < objects.length; id += 1) {
    const objectBytes = Buffer.concat([
      Buffer.from(`${id} 0 obj\n`, 'ascii'),
      objects[id],
      Buffer.from('\nendobj\n', 'ascii')
    ]);
    offsets[id] = fileLength;
    parts.push(objectBytes);
    fileLength += objectBytes.length;
  }

  const xrefOffset = fileLength;
  const xref = [
    `xref\n0 ${objects.length}\n`,
    '0000000000 65535 f \n',
    ...offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`),
    `trailer\n<< /Size ${objects.length} /Root ${catalogId} 0 R >>\n`,
    `startxref\n${xrefOffset}\n%%EOF\n`
  ].join('');
  parts.push(Buffer.from(xref, 'ascii'));
  return Buffer.concat(parts);
};

module.exports = createInvoicePdf;
