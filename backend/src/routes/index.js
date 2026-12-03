import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../constants/index.js';
import * as admin from '../controllers/adminController.js';
import * as assets from '../controllers/assetController.js';
import * as auth from '../controllers/authController.js';
import * as catalog from '../controllers/catalogController.js';
import * as designs from '../controllers/designController.js';
import * as orders from '../controllers/orderController.js';
import * as payments from '../controllers/paymentController.js';
import { authenticate, optionalAuth, requireRole } from '../middlewares/auth.js';
import { authLimiter, uploadLimiter } from '../middlewares/rateLimit.js';
import { uploadSingle } from '../middlewares/upload.js';
import { validate } from '../middlewares/validate.js';
import * as v from '../validators/index.js';

const proofParams = z.object({ proofId: v.objectId });
const fileParams = z.object({ id: v.objectId, fileId: v.objectId });
const id = { params: v.idParams };

/* ---------------- Public & customer API ---------------- */
const api = Router();

api.get('/health', (_req, res) => res.json({ success: true, message: 'ok', data: { uptime: process.uptime() } }));

api.post('/auth/register', authLimiter, validate({ body: v.registerSchema }), auth.register);
api.post('/auth/login', authLimiter, validate({ body: v.loginSchema }), auth.login);
api.post('/auth/supabase-exchange', authLimiter, validate({ body: v.supabaseExchangeSchema }), auth.supabaseExchange);
api.post('/auth/logout', auth.logout);
// Session probe: 200 with user:null for visitors, so a guest page load isn't an error.
api.get('/auth/me', optionalAuth, auth.me);
api.patch('/auth/me', authenticate, validate({ body: v.profileSchema }), auth.updateProfile);
api.patch('/auth/me/password', authenticate, authLimiter, validate({ body: v.passwordSchema }), auth.changePassword);

api.get('/divisions', catalog.divisions);
api.get('/products', catalog.products);
api.get('/products/:slug', catalog.productDetail);
api.post('/pricing/quote', validate({ body: v.quoteSchema }), catalog.quote);
api.get('/gallery', catalog.gallery);
api.get('/payments/config', payments.config);

api.post('/assets', authenticate, uploadLimiter, validate({ query: v.uploadKindQuery }), uploadSingle, assets.upload);
api.get('/assets/:id/file', optionalAuth, validate(id), assets.file);

api.get('/designs', authenticate, designs.list);
api.post('/designs', authenticate, validate({ body: v.createDesignSchema }), designs.create);
api.get('/designs/:id', authenticate, validate(id), designs.detail);
api.patch('/designs/:id', authenticate, validate({ ...id, body: v.updateDesignSchema }), designs.update);
api.delete('/designs/:id', authenticate, validate(id), designs.remove);
api.post('/designs/:id/order', authenticate, validate({ ...id, body: v.orderFromDesignSchema }), designs.order);

api.get('/dashboard', authenticate, orders.dashboard);
api.get('/orders', authenticate, validate({ query: v.orderListQuery }), orders.list);
api.post('/orders', authenticate, validate({ body: v.createOrderSchema }), orders.create);
api.get('/orders/:id', authenticate, validate(id), orders.detail);
api.delete('/orders/:id', authenticate, validate(id), orders.remove);
api.post('/orders/:id/reorder', authenticate, validate(id), orders.reorder);
api.post('/orders/:id/checkout', authenticate, validate(id), orders.checkout);
api.post('/orders/:id/pay/demo', authenticate, validate(id), orders.payDemo);
api.post('/orders/:id/pay/confirm', authenticate, validate(id), orders.confirmStripe);
api.get('/orders/:id/invoice', authenticate, validate(id), orders.invoice);
api.get('/orders/:id/proofs', authenticate, validate(id), orders.proofs);
api.post('/orders/:id/proofs', authenticate, uploadLimiter, validate({ ...id, body: v.revisionSchema }), orders.submitRevision);

api.get('/proofs/:proofId/preview', authenticate, validate({ params: proofParams }), orders.proofPreview);
api.get('/proofs/:proofId/file', authenticate, validate({ params: proofParams }), orders.proofFile);
api.post('/proofs/:proofId/approve', authenticate, requireRole(ROLES.CUSTOMER), validate({ params: proofParams }), orders.approveProof);
api.post('/proofs/:proofId/request-changes', authenticate, requireRole(ROLES.CUSTOMER), validate({ params: proofParams, body: v.changeRequestSchema }), orders.requestChanges);

/* ---------------- Admin console (role-gated as a whole) ---------------- */
const adminApi = Router();
adminApi.use(authenticate, requireRole(ROLES.ADMIN));

adminApi.get('/users', validate({ query: v.userListQuery }), admin.users);
adminApi.patch('/users/:id', validate({ ...id, body: v.updateUserSchema }), admin.updateUser);

adminApi.get('/jobs', validate({ query: v.jobListQuery }), admin.jobs);
adminApi.post('/jobs/:id/advance', validate({ ...id, body: v.advanceSchema }), admin.advance);
adminApi.post('/jobs/:id/proofs', validate({ ...id, body: v.adminProofSchema }), admin.issueProof);
adminApi.post('/jobs/:id/files/regenerate', validate(id), admin.regenerateFiles);
adminApi.get('/jobs/:id/files/:fileId', validate({ params: fileParams }), admin.downloadFile);
adminApi.get('/jobs/:id/xero', validate(id), admin.xeroPreview);

adminApi.get('/reports', validate({ query: v.dateRangeQuery }), admin.reports);
adminApi.get('/exports/xero.csv', validate({ query: v.dateRangeQuery }), admin.xeroExport);

adminApi.get('/divisions', admin.divisions);
adminApi.post('/divisions', validate({ body: v.divisionSchema }), admin.createDivision);
adminApi.put('/divisions/:id', validate({ ...id, body: v.divisionSchema }), admin.updateDivision);

adminApi.get('/products', admin.products);
adminApi.get('/products/:id', validate(id), admin.product);
adminApi.post('/products', validate({ body: v.productSchema }), admin.createProduct);
adminApi.put('/products/:id', validate({ ...id, body: v.productSchema }), admin.updateProduct);
adminApi.delete('/products/:id', validate(id), admin.archiveProduct);

adminApi.post('/templates', validate({ body: v.templateSchema }), admin.createTemplate);
adminApi.put('/templates/:id', validate({ ...id, body: v.templateSchema }), admin.updateTemplate);
adminApi.delete('/templates/:id', validate(id), admin.deleteTemplate);

adminApi.get('/gallery', admin.gallery);
adminApi.post('/gallery', validate({ body: v.gallerySchema }), admin.createGalleryItem);
adminApi.put('/gallery/:id', validate({ ...id, body: v.gallerySchema }), admin.updateGalleryItem);
adminApi.delete('/gallery/:id', validate(id), admin.deleteGalleryItem);

api.use('/admin', adminApi);

export default api;
