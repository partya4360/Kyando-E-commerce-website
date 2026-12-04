const Order = require('../models/orders');
const StorefrontSettings = require('../models/storefrontSettings');
const { waitUntil } = require('@vercel/functions');
const sendEmail = require('../utils/sendEmail');
const createInvoiceImages = require('../utils/createInvoiceImages');
const getGuideVideoEmailSection = require('../utils/guideVideoEmailSection');

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[character]);

const getEmailFailureReason = (error) => {
  const message = typeof error?.message === 'string' ? error.message : '';
  const responseCode = Number(error?.responseCode);

  if (/email credentials are missing/i.test(message)) {
    return 'Backend email credentials are missing. Configure EMAIL_USER and EMAIL_PASS in the deployed backend.';
  }
  if (/recipient email is missing/i.test(message)) {
    return 'This customer account has no email address.';
  }
  if (error?.code === 'EAUTH' || responseCode === 535) {
    return 'The email provider rejected authentication. Verify EMAIL_USER and the Gmail app password in the deployed backend.';
  }
  if (['ETIMEDOUT', 'ECONNECTION', 'ESOCKET', 'ENOTFOUND', 'ECONNREFUSED'].includes(error?.code)) {
    return 'The backend could not connect to the email provider. Check its network access and backend logs.';
  }
  return 'The email provider rejected the message. Check the backend logs for details.';
};

const getFirstHeroVideoEmailLink = async () => {
  try {
    const settings = await StorefrontSettings.findOne({ key: 'default' })
      .select('heroVideoUrl heroVideos');
    const firstVideo = settings?.heroVideos?.find((video) => video.slot === 1)?.videoUrl
      || settings?.heroVideoUrl
      || '';

    if (!firstVideo) {
      return '';
    }
    if (!/^https:\/\//i.test(firstVideo)) {
      console.warn('Skipped hero video link in order email because its URL is not HTTPS.');
      return '';
    }

    return `<p><a href="${escapeHtml(firstVideo)}" style="display:inline-block;padding:10px 16px;background:#1f2937;color:#ffffff;text-decoration:none;border-radius:6px;">Watch our featured video</a></p>`;
  } catch (error) {
    console.error('Could not load the first hero video for order email:', error.message);
    return '';
  }
};

const renderOrderProducts = (items) => items.map(({ product, quantity, price }) => {
  if (!product) {
    return '';
  }

  const itemPrice = Number(price);
  const itemTotal = itemPrice * Number(quantity);
  const images = [
    product.imageUrl,
    ...(product.galleryImages || []).map((image) => image.url)
  ].filter(Boolean);
  const photoRows = [];
  for (let index = 0; index < images.length; index += 2) {
    const cells = [index, index + 1].map((imageIndex, column) => {
      const url = images[imageIndex];
      const image = url
        ? `<img src="${escapeHtml(url)}" alt="${escapeHtml(product.name)}${imageIndex ? ` - photo ${imageIndex + 1}` : ''}" style="display:block;width:100%;max-width:180px;height:auto;border-radius:6px;" />`
        : '&nbsp;';
      const padding = column === 0 ? '4px 8px 4px 0' : '4px 0 4px 8px';
      return `<td width="50%" valign="top" style="width:50%;padding:${padding};">${image}</td>`;
    });
    photoRows.push(`<tr>${cells.join('')}</tr>`);
  }
  const photos = photoRows.length
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;"><tbody>${photoRows.join('')}</tbody></table>`
    : '';

  return `
    <div style="margin:16px 0;padding:16px;border:1px solid #e5e5e5;border-radius:8px;">
      <h3 style="margin:0 0 10px;">${escapeHtml(product.name)}</h3>
      <p style="margin:4px 0;"><b>Product ID:</b> ${escapeHtml(product._id || product.id || 'Not available')}</p>
      <p style="margin:4px 0;"><b>Category:</b> ${escapeHtml(product.category || 'Not specified')}</p>
      <p style="margin:4px 0;"><b>Description:</b> ${escapeHtml(product.description || 'Not specified')}</p>
      ${Number(product.rating) > 0 ? `<p style="margin:4px 0;"><b>Rating:</b> ${Number(product.rating).toFixed(1)} / 5 (${escapeHtml(product.numReviews || 0)} reviews)</p>` : ''}
      <p style="margin:4px 0;"><b>Quantity:</b> ${escapeHtml(quantity)}</p>
      <p style="margin:4px 0;"><b>Price:</b> ₹${Number.isFinite(itemPrice) ? itemPrice.toFixed(2) : '0.00'} each</p>
      <p style="margin:4px 0;"><b>Item total:</b> ₹${Number.isFinite(itemTotal) ? itemTotal.toFixed(2) : '0.00'}</p>
      ${photos ? `<div style="margin-top:12px;">${photos}</div>` : '<p>Product photos are not available.</p>'}
    </div>
  `;
}).join('');

const createOrder = async (req, res) => {
  try {
    const { items, totalAmount, address } = req.body;
    if (!Array.isArray(items) || items.length === 0 || !Number.isFinite(Number(totalAmount)) || !address) {
      return res.status(400).json({ message: 'Invalid order data.' });
    }

    const order = new Order({
      user: req.user._id,
      items,
      totalAmount,
      address,
      paymentStatus: 'pending'
    });

    await order.save();
    await order.populate('items.product', 'name description category price imageUrl galleryImages rating numReviews');

    const shippingAddress = [
      address.street,
      address.city,
      address.postalcode,
      address.country
    ].filter(Boolean).map(escapeHtml).join(', ');
    const heroVideoEmailLink = await getFirstHeroVideoEmailLink();
    const message = `
      <h2>Thank you for your order, ${escapeHtml(req.user.name || 'Customer')}!</h2>
      <p>Your order has been created successfully. Here are your order details:</p>
      <ul>
        <li><b>Order ID:</b> ${escapeHtml(order._id)}</li>
        <li><b>Total Amount:</b> ₹${Number(order.totalAmount).toFixed(2)}</li>
        <li><b>Shipping Address:</b> ${shippingAddress || 'Not provided'}</li>
        <li><b>Payment Status:</b> Pending (offline payment)</li>
      </ul>
      <h2>Products in your order</h2>
      ${renderOrderProducts(order.items)}
      ${heroVideoEmailLink}
      <p>We will notify you once your order is shipped.</p>
      <p>Best Regards,<br/><b>Kyando Team</b></p>
    `;

    const emailPromise = sendEmail({
        email: req.user.email,
        subject: 'Your Kyando order was created successfully',
        message
      }).then(() => ({ emailSent: true, emailError: null })).catch((emailError) => {
        console.error(`Failed to send order confirmation to ${req.user.email}:`, emailError.message);
        return { emailSent: false, emailError: getEmailFailureReason(emailError) };
      });

    if (process.env.VERCEL) {
      waitUntil(emailPromise);
      return res.status(201).json({
        message: 'Order created successfully.',
        emailPending: true
      });
    }

    const emailResult = await emailPromise;
    res.status(201).json({ message: 'Order created successfully.', ...emailResult });
  } catch (error) {
    console.error('Failed to create order:', error);
    res.status(500).json({ message: 'Error creating order.' });
  }
};


const myOrders = async (req, res) => {
    try {
        // 'items.productId' ऐवजी 'items.product' वापरले आहे
        const orders = await Order.find({ user: req.user._id })
            .populate('items.product', 'name price');

        res.json(orders);
    } catch (error) {
        console.log(error);
        res.status(500).json({ message: 'Error fetching orders', error: error.message });
    }
};

const getOrders = async (req, res) => {
    try {
        const orders = await Order.find({}).populate('user', 'id name')
        res.json(orders);
    }
    catch (error) {
        console.log(error);
        res.status(500).json({ message: 'error fetching orders.', error });
    }
};

const updateOrderStatus = async (req, res) => {
    try {
        const { status } = req.body;
    const normalizedStatus = typeof status === 'string' ? status.trim().toLowerCase() : '';
    const allowedStatuses = ['pending', 'shipped', 'delivered'];

    if (!allowedStatuses.includes(normalizedStatus)) {
      return res.status(400).json({ message: 'Invalid order status' });
    }

        const order = await Order.findById(req.params.id)
            .populate('user', 'name email')
            .populate('items.product', 'name description category price imageUrl galleryImages rating numReviews');
        if (!order) {
          return res.status(404).json({ message: 'Order not found' });
        }
        const shouldSendStatusEmail = ['shipped', 'delivered'].includes(normalizedStatus)
            && order.status !== normalizedStatus;
        let emailSent = null;
        if (shouldSendStatusEmail) {
          const address = order.address || {};
          const shippingAddress = [
            address.street,
            address.city,
            address.postalcode,
            address.country
          ].filter(Boolean).join(', ');
          const customerName = order.user?.name || address.fullName || 'Customer';
          const productNames = order.items
              .map(item => item.product?.name || 'Product')
              .join(', ');
          const isDelivered = normalizedStatus === 'delivered';
          const productPhotos = renderOrderProducts(order.items);
          const heroVideoEmailLink = await getFirstHeroVideoEmailLink();
          const guideVideoEmailSection = await getGuideVideoEmailSection(
            isDelivered ? [3, 4] : [3]
          );
          const message = `
            <h3>Dear ${escapeHtml(customerName)},</h3>
            <p>Your order has been ${isDelivered ? 'delivered' : 'shipped'}.</p>
            ${isDelivered ? '<p>Your invoice is attached as PNG image pages.</p>' : ''}
            <ul>
              <li><b>Order ID:</b> ${escapeHtml(order._id)}</li>
              <li><b>Total Amount:</b> ₹${Number(order.totalAmount).toFixed(2)}</li>
              <li><b>Shipping Address:</b> ${escapeHtml(shippingAddress || 'Not provided')}</li>
              <li><b>Products:</b> ${escapeHtml(productNames || 'Not available')}</li>
            </ul>
            ${productPhotos}
            ${heroVideoEmailLink}
            ${guideVideoEmailSection}
            <p>Thank you for shopping with WearValut.</p>
            <p>Best Regards,<br/><b>WearValut Team</b></p>
          `;

          try {
            const invoiceImages = isDelivered ? await createInvoiceImages(order) : [];
            const attachments = invoiceImages.map((content, index) => ({
              filename: `Kyando-Invoice-${order._id}-page-${index + 1}.png`,
              content,
              contentType: 'image/png'
            }));
            await sendEmail({
              email: order.user?.email,
              subject: isDelivered
                  ? 'Your WearValut Order Has Been Delivered'
                  : 'Your WearValut Order Has Shipped',
              message,
              attachments
            });
            emailSent = true;
          } catch (mailError) {
            console.error(`Failed to send ${normalizedStatus} notification for order ${order._id}:`, mailError.message);
            return res.status(502).json({
              message: `Order status was not changed because the notification email failed. ${getEmailFailureReason(mailError)}`
            });
          }
        }

        order.status = normalizedStatus;
        await order.save();
        return res.json({ message: 'Order status updated.', order, emailSent });
    } catch (error) {
        res.status(500).json({ message: 'Error updating order status..', error });
    }
};

const updatePaymentStatus = async (req, res) => {
  try {
    const normalizedStatus = typeof req.body.paymentStatus === 'string'
      ? req.body.paymentStatus.trim().toLowerCase()
      : '';
    if (!['pending', 'paid'].includes(normalizedStatus)) {
      return res.status(400).json({ message: 'Invalid payment status.' });
    }

    const order = await Order.findById(req.params.id).populate('user', 'name email');
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    const wasPaid = order.paymentStatus === 'paid' || Boolean(order.paymentId);
    order.paymentStatus = normalizedStatus;
    await order.save();

    let emailSent = null;
    if (normalizedStatus === 'paid' && !wasPaid && order.user?.email) {
      try {
        const heroVideoEmailLink = await getFirstHeroVideoEmailLink();
        await sendEmail({
          email: order.user.email,
          subject: 'Payment received for your Kyando order',
          message: `<p>Hi ${escapeHtml(order.user.name || 'Customer')},</p><p>We have recorded your offline payment for order <b>${escapeHtml(order._id)}</b>.</p>${heroVideoEmailLink}<p>Thank you,<br/>Kyando Team</p>`
        });
        emailSent = true;
      } catch (emailError) {
        emailSent = false;
        console.error(`Failed to send payment confirmation for order ${order._id}:`, emailError.message);
      }
    }

    return res.json({ message: 'Payment status updated.', order, emailSent });
  } catch (error) {
    console.error('Failed to update payment status:', error);
    return res.status(500).json({ message: 'Error updating payment status.' });
  }
};

module.exports = { updateOrderStatus, updatePaymentStatus, createOrder, myOrders, getOrders };