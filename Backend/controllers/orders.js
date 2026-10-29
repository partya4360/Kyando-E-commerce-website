const Order = require('../models/orders');
const sendEmail = require('../utils/sendEmail');
const createInvoicePdf = require('../utils/createInvoicePdf');

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[character]);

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
  const photos = images.map((url, index) => `
    <img
      src="${escapeHtml(url)}"
      alt="${escapeHtml(product.name)}${index ? ` - photo ${index + 1}` : ''}"
      style="display:inline-block;max-width:180px;width:100%;height:auto;margin:4px;border-radius:6px;"
    />
  `).join('');

  return `
    <div style="margin:16px 0;padding:16px;border:1px solid #e5e5e5;border-radius:8px;">
      <h3 style="margin:0 0 10px;">${escapeHtml(product.name)}</h3>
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
      <p>We will notify you once your order is shipped.</p>
      <p>Best Regards,<br/><b>Kyando Team</b></p>
    `;

    let emailSent = false;
    try {
      await sendEmail({
        email: req.user.email,
        subject: 'Your Kyando order was created successfully',
        message
      });
      emailSent = true;
    } catch (emailError) {
      console.error(`Failed to send order confirmation to ${req.user.email}:`, emailError.message);
    }

    res.status(201).json({ message: 'Order created successfully.', emailSent });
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
            .populate('items.product', 'name imageUrl galleryImages');
        if (!order) {
          return res.status(404).json({ message: 'Order not found' });
        }
        const shouldSendStatusEmail = ['shipped', 'delivered'].includes(normalizedStatus)
            && order.status !== normalizedStatus;
        order.status = normalizedStatus;
        await order.save();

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
          const productPhotos = isDelivered ? '' : renderOrderProducts(order.items);
          const message = `
            <h3>Dear ${escapeHtml(customerName)},</h3>
            <p>Your order has been ${isDelivered ? 'delivered' : 'shipped'}.</p>
            <ul>
              <li><b>Order ID:</b> ${escapeHtml(order._id)}</li>
              <li><b>Total Amount:</b> ₹${Number(order.totalAmount).toFixed(2)}</li>
              <li><b>Shipping Address:</b> ${escapeHtml(shippingAddress || 'Not provided')}</li>
              <li><b>Products:</b> ${escapeHtml(productNames || 'Not available')}</li>
            </ul>
            ${productPhotos}
            <p>Thank you for shopping with WearValut.</p>
            <p>Best Regards,<br/><b>WearValut Team</b></p>
          `;

          try {
            const attachments = isDelivered
              ? [{
                  filename: `WearValut-Invoice-${order._id}.pdf`,
                  content: await createInvoicePdf(order),
                  contentType: 'application/pdf'
                }]
              : [];
            await sendEmail({
              email: order.user?.email,
              subject: isDelivered
                  ? 'Your WearValut Order Has Been Delivered'
                  : 'Your WearValut Order Has Shipped',
              message,
              attachments
            });
            emailSent = true;
          } catch (emailError) {
            emailSent = false;
            console.error(`Failed to send ${normalizedStatus} notification for order ${order._id}:`, emailError.message);
          }
        }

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
        await sendEmail({
          email: order.user.email,
          subject: 'Payment received for your Kyando order',
          message: `<p>Hi ${escapeHtml(order.user.name || 'Customer')},</p><p>We have recorded your offline payment for order <b>${escapeHtml(order._id)}</b>.</p><p>Thank you,<br/>Kyando Team</p>`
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