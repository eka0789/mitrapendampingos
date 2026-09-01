import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { AppEnv } from './types';
import { errorHandler, notFound, logger } from './middlewares/error';
import authRoutes from './routes/auth';
import orgRoutes from './routes/organizations';
import partnerRoutes from './routes/partners';
import umkmRoutes from './routes/umkms';
import serviceRoutes from './routes/services';
import srRoutes from './routes/serviceRequests';
import commissionRoutes from './routes/commissions';
import pksRoutes from './routes/pks';
import pksDigitalRoutes from './routes/pksDigital';
import followUpRoutes from './routes/followUps';
import notifRoutes from './routes/notifications';
import docRoutes from './routes/documents';
import reportRoutes from './routes/reports';
import dashRoutes from './routes/dashboard';
import assignmentRoutes from './routes/assignments';
import knowledgeRoutes from './routes/knowledge';
import activityLogRoutes from './routes/activityLogs';
import pipelineRoutes from './routes/pipeline';
import auditLogRoutes from './routes/auditLogs';
import paymentBatchRoutes from './routes/paymentBatches';

export const app = new Hono<AppEnv>();

app.use('*', logger);
app.use(
  '*',
  cors({
    origin: (origin) => origin ?? '*',
    allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
  }),
);

app.onError(errorHandler);
app.notFound(notFound);

app.get('/health', (c) => c.json({ status: 'ok', service: 'mitraos' }));
app.get('/api/health', (c) => c.json({ status: 'ok', service: 'mitraos' }));

// Service root — so opening the deployed base URL doesn't 404.
app.get('/', (c) =>
  c.json({
    service: 'mitraos',
    status: 'ok',
    endpoints: ['/api/health', '/api/auth', '/api/organizations', '/api/partners', '/api/umkms', '/api/services', '/api/service-requests', '/api/commissions', '/api/pks', '/api/follow-ups', '/api/notifications', '/api/documents', '/api/reports', '/api/dashboard', '/api/assignments', '/api/knowledge', '/api/activity-logs', '/api/pipeline', '/api/audit-logs', '/api/payment-batches'],
  }),
);

app.route('/api/auth', authRoutes);
app.route('/api/organizations', orgRoutes);
app.route('/api/partners', partnerRoutes);
app.route('/api/umkms', umkmRoutes);
app.route('/api/services', serviceRoutes);
app.route('/api/service-requests', srRoutes);
app.route('/api/commissions', commissionRoutes);
app.route('/api/pks', pksRoutes);
// Digital contract flow: templates, e-sign, versions, audit trail.
// Mounted before /api/pks so its /:id routes don't shadow these paths.
app.route('/api/pks/digital', pksDigitalRoutes);
app.route('/api/follow-ups', followUpRoutes);
app.route('/api/notifications', notifRoutes);
app.route('/api/documents', docRoutes);
app.route('/api/reports', reportRoutes);
app.route('/api/dashboard', dashRoutes);
app.route('/api/assignments', assignmentRoutes);
app.route('/api/knowledge', knowledgeRoutes);
app.route('/api/activity-logs', activityLogRoutes);
app.route('/api/pipeline', pipelineRoutes);
app.route('/api/audit-logs', auditLogRoutes);
app.route('/api/payment-batches', paymentBatchRoutes);

// Local dev entrypoint uses @hono/node-server; for Vercel use handler.
export const handler = app.fetch;
