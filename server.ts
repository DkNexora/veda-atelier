import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  createOrder,
  createProduct,
  deleteProduct,
  getAdminDashboardData,
  listProducts,
  updateOrderStatus,
  updateProduct,
} from './src/db/repository.ts';
import { AuthRequest, requireAdmin, requireAuth } from './src/middleware/auth.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_CATEGORIES = new Set([
  'Sofas',
  'Beds',
  'Dining Tables',
  'Office Chairs',
  'Wardrobes',
  'Coffee Tables',
  'TV Units',
  'Home Decor',
]);

const ALLOWED_ORDER_STATUSES = new Set([
  'NEW ORDER',
  'PENDING',
  'CONFIRMED',
  'CANCELLED',
]);

function cleanPhone(value: unknown): string {
  return String(value ?? '').replace(/\D/g, '');
}

function sanitizeText(value: unknown, maxLen = 500): string {
  return String(value ?? '')
    .trim()
    .slice(0, maxLen);
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/products', async (_req, res) => {
    try {
      const items = await listProducts();
      res.json({ products: items });
    } catch (error: any) {
      res
        .status(500)
        .json({ error: error.message || 'Failed to load products.' });
    }
  });

  app.post('/api/orders', async (req, res) => {
    try {
      const body = req.body || {};
      const customerName = sanitizeText(body.customerName, 120);
      const mobile = cleanPhone(body.mobile);
      const whatsapp = cleanPhone(body.whatsapp);
      const address = sanitizeText(body.address, 400);
      const city = sanitizeText(body.city, 100);
      const state = sanitizeText(body.state, 100);
      const pinCode = cleanPhone(body.pinCode);
      const instructions = sanitizeText(body.instructions, 500);
      const confirmedDetails = Boolean(body.confirmedDetails);
      const rawItems = Array.isArray(body.items) ? body.items : [];

      if (customerName.length < 2) {
        return res.status(400).json({ error: 'Please enter your full name.' });
      }
      if (mobile.length < 10 || mobile.length > 13) {
        return res
          .status(400)
          .json({ error: 'Please enter a valid 10-digit mobile number.' });
      }
      if (whatsapp.length < 10 || whatsapp.length > 13) {
        return res
          .status(400)
          .json({ error: 'Please enter a valid 10-digit WhatsApp number.' });
      }
      if (address.length < 6) {
        return res
          .status(400)
          .json({ error: 'Please enter your complete delivery address.' });
      }
      if (city.length < 2) {
        return res.status(400).json({ error: 'Please enter your city.' });
      }
      if (state.length < 2) {
        return res.status(400).json({ error: 'Please enter your state.' });
      }
      if (pinCode.length !== 6) {
        return res
          .status(400)
          .json({ error: 'Please enter a valid 6-digit PIN code.' });
      }
      if (!confirmedDetails) {
        return res.status(400).json({
          error: 'Please confirm that your delivery details are correct.',
        });
      }
      if (rawItems.length === 0) {
        return res
          .status(400)
          .json({ error: 'Please select at least one furniture product.' });
      }

      const items = rawItems.map((it: any) => ({
        productId: Number(it.productId),
        selectedColor: sanitizeText(it.selectedColor, 80),
        quantity: Number(it.quantity),
      }));

      if (
        items.some(
          (it: { productId: number; quantity: number }) =>
            !Number.isInteger(it.productId) ||
            it.productId <= 0 ||
            !Number.isInteger(it.quantity) ||
            it.quantity <= 0
        )
      ) {
        return res.status(400).json({ error: 'Invalid cart item selection.' });
      }

      const order = await createOrder({
        customerName,
        mobile: mobile.slice(-10),
        whatsapp: whatsapp.slice(-10),
        address,
        city,
        state,
        pinCode,
        instructions,
        items,
      });

      res.status(201).json({ order });
    } catch (error: any) {
      res
        .status(500)
        .json({ error: error.message || 'Unable to submit order request.' });
    }
  });

  app.get('/api/admin/me', requireAuth, (req: AuthRequest, res) => {
    res.json({
      user: {
        uid: req.dbUser?.uid,
        email: req.dbUser?.email,
        name: req.dbUser?.name,
        role: req.dbUser?.role,
      },
    });
  });

  app.get('/api/admin/dashboard', requireAdmin, async (_req, res) => {
    try {
      const data = await getAdminDashboardData();
      res.json(data);
    } catch (error: any) {
      res
        .status(500)
        .json({ error: error.message || 'Failed to load dashboard.' });
    }
  });

  app.post('/api/admin/products', requireAdmin, async (req, res) => {
    try {
      const body = req.body || {};
      const name = sanitizeText(body.name, 160);
      const category = sanitizeText(body.category, 60);
      const price = Math.round(Number(body.price));
      const shortDescription = sanitizeText(body.shortDescription, 300);
      const details = sanitizeText(body.details, 1500);
      const dimensions = sanitizeText(body.dimensions, 120);
      const material = sanitizeText(body.material, 160);
      const colors = Array.isArray(body.colors)
        ? body.colors
            .map((c: unknown) => sanitizeText(c, 50))
            .filter(Boolean)
            .slice(0, 8)
        : [];
      const imageUrl = sanitizeText(body.imageUrl, 300);
      const illustrationKey = sanitizeText(body.illustrationKey, 40) || 'sofa';

      if (
        imageUrl &&
        !imageUrl.startsWith('/src/assets/images/') &&
        !imageUrl.startsWith('https://')
      ) {
        return res.status(400).json({ error: 'Invalid product image URL.' });
      }
      if (name.length < 2) {
        return res.status(400).json({ error: 'Product name is required.' });
      }
      if (!ALLOWED_CATEGORIES.has(category)) {
        return res.status(400).json({ error: 'Invalid furniture category.' });
      }
      if (!Number.isFinite(price) || price <= 0) {
        return res
          .status(400)
          .json({ error: 'Product price must be greater than zero.' });
      }

      const product = await createProduct({
        name,
        category,
        price,
        shortDescription: shortDescription || `${name} crafted for modern interiors.`,
        details: details || 'Handcrafted solid wood construction with artisan upholstery.',
        dimensions: dimensions || 'Custom dimensions available on request',
        material: material || 'Solid Walnut & Natural Upholstery',
        colors: colors.length > 0 ? colors : ['Natural Walnut'],
        imageUrl,
        illustrationKey,
        isFeatured: Boolean(body.isFeatured),
        isBestSeller: Boolean(body.isBestSeller),
        isNewArrival: Boolean(body.isNewArrival),
        inStock: body.inStock !== false,
      });

      res.status(201).json({ product });
    } catch (error: any) {
      res
        .status(500)
        .json({ error: error.message || 'Failed to create product.' });
    }
  });

  app.patch('/api/admin/products/:id', requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid product ID.' });
      }

      const body = req.body || {};
      const updates: Record<string, any> = {};

      if (body.name !== undefined) updates.name = sanitizeText(body.name, 160);
      if (body.category !== undefined) {
        const category = sanitizeText(body.category, 60);
        if (!ALLOWED_CATEGORIES.has(category)) {
          return res.status(400).json({ error: 'Invalid category.' });
        }
        updates.category = category;
      }
      if (body.price !== undefined) {
        const price = Math.round(Number(body.price));
        if (!Number.isFinite(price) || price <= 0) {
          return res.status(400).json({ error: 'Invalid price.' });
        }
        updates.price = price;
      }
      if (body.shortDescription !== undefined)
        updates.shortDescription = sanitizeText(body.shortDescription, 300);
      if (body.details !== undefined)
        updates.details = sanitizeText(body.details, 1500);
      if (body.dimensions !== undefined)
        updates.dimensions = sanitizeText(body.dimensions, 120);
      if (body.material !== undefined)
        updates.material = sanitizeText(body.material, 160);
      if (Array.isArray(body.colors)) {
        updates.colors = body.colors
          .map((c: unknown) => sanitizeText(c, 50))
          .filter(Boolean)
          .slice(0, 8);
      }
      if (body.imageUrl !== undefined) {
        const imageUrl = sanitizeText(body.imageUrl, 300);
        if (
          imageUrl &&
          !imageUrl.startsWith('/src/assets/images/') &&
          !imageUrl.startsWith('https://')
        ) {
          return res.status(400).json({ error: 'Invalid product image URL.' });
        }
        updates.imageUrl = imageUrl;
      }
      if (body.illustrationKey !== undefined)
        updates.illustrationKey = sanitizeText(body.illustrationKey, 40);
      if (body.isFeatured !== undefined)
        updates.isFeatured = Boolean(body.isFeatured);
      if (body.isBestSeller !== undefined)
        updates.isBestSeller = Boolean(body.isBestSeller);
      if (body.isNewArrival !== undefined)
        updates.isNewArrival = Boolean(body.isNewArrival);
      if (body.inStock !== undefined) updates.inStock = Boolean(body.inStock);

      const updated = await updateProduct(id, updates);
      if (!updated) {
        return res.status(404).json({ error: 'Product not found.' });
      }
      res.json({ product: updated });
    } catch (error: any) {
      res
        .status(500)
        .json({ error: error.message || 'Failed to update product.' });
    }
  });

  app.delete('/api/admin/products/:id', requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid product ID.' });
      }
      const deleted = await deleteProduct(id);
      if (!deleted) {
        return res.status(404).json({ error: 'Product not found.' });
      }
      res.json({ deletedId: id });
    } catch (error: any) {
      res
        .status(500)
        .json({ error: error.message || 'Failed to delete product.' });
    }
  });

  app.patch('/api/admin/orders/:id/status', requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const status = sanitizeText(req.body?.status, 30).toUpperCase();
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid order ID.' });
      }
      if (!ALLOWED_ORDER_STATUSES.has(status)) {
        return res.status(400).json({ error: 'Invalid order status.' });
      }
      const updated = await updateOrderStatus(id, status);
      if (!updated) {
        return res.status(404).json({ error: 'Order not found.' });
      }
      res.json({ order: updated });
    } catch (error: any) {
      res
        .status(500)
        .json({ error: error.message || 'Failed to update order status.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Veda Atelier server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
