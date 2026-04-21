const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../../.env') });
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { createServer } = require('http');
const { Server } = require('socket.io');
const rateLimit = require('express-rate-limit');


const { createProxyMiddleware } = require('http-proxy-middleware');
const { errorHandler, notFound } = require('./middleware/errorHandler');
const authRouter = require('./modules/auth/auth.router');
const projectsRouter = require('./modules/projects/projects.router');
const testCasesRouter = require('./modules/test-cases/test-cases.router');
const testSuitesRouter = require('./modules/test-suites/test-suites.router');
const testPlansRouter = require('./modules/test-plans/test-plans.router');
const executionsRouter = require('./modules/executions/executions.router');
const dashboardRouter = require('./modules/dashboard/dashboard.router');
const jiraRouter = require('./modules/jira/jira.router');
const adminRouter = require('./modules/admin/admin.router');
const uploadsRouter = require('./modules/projects/uploads.router');

const app = express();
const httpServer = createServer(app);

// Socket.io setup
const io = new Server(httpServer, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:3000',
    methods: ['GET', 'POST'],
  },
});
app.set('io', io);

// Security middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: false,
  frameguard: false,
}));
app.use(cors({
  origin: (origin, callback) => {
    const allowed = [
      process.env.CLIENT_URL || 'http://localhost:3000',
      'http://localhost:5173',
    ];
    if (!origin || allowed.includes(origin) || /\.atlassian\.net$/.test(origin)) {
      callback(null, true);
    } else {
      callback(null, true);
    }
  },
  credentials: true,
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  message: { error: 'Too many requests, please try again later.' },
});
app.use('/api/', limiter);

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Logging
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// Static file serving for uploads
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', version: '1.0.0', timestamp: new Date().toISOString() });
});

// Atlassian Connect descriptor
app.get('/atlassian-connect.json', (req, res) => {
  const baseUrl = process.env.APP_BASE_URL || `${req.protocol}://${req.get('host')}`;
  const descriptor = require('../atlassian-connect.json');
  const json = JSON.parse(JSON.stringify(descriptor).replace(/\{\{BASE_URL\}\}/g, baseUrl));
  res.json(json);
});

// Jira embed page — loads QaHive frontend via same-origin proxy (single ngrok)
app.get('/jira/embed', async (req, res) => {
  const { page, projectId, execId } = req.query;
  const baseUrl = process.env.APP_BASE_URL || `${req.protocol}://${req.get('host')}`;

  const db = require('./config/database');
  let integration;
  try {
    integration = await db('jira_integrations')
      .where({ jira_project_key: projectId, is_active: true })
      .first();
    if (!integration) {
      integration = await db('jira_integrations')
        .where({ project_id: projectId, is_active: true })
        .first();
    }
  } catch {
    integration = await db('jira_integrations')
      .where({ jira_project_key: projectId, is_active: true })
      .first();
  }

  const qahiveProjectId = integration?.project_id || projectId;

  const pageMap = {
    cases: `/embed/${qahiveProjectId}/cases`,
    plans: `/embed/${qahiveProjectId}/plans`,
    executions: `/embed/${qahiveProjectId}/executions`,
    dashboard: `/embed/${qahiveProjectId}/dashboard`,
    runner: `/embed/${qahiveProjectId}/executions/${execId}/run`,
  };

  const embedPath = pageMap[page] || pageMap.cases;

  res.send(`<!DOCTYPE html>
<html><head>
  <meta charset="utf-8">
  <title>QaHive</title>
  <style>
    body { margin: 0; padding: 0; overflow: hidden; }
    iframe { width: 100%; height: 100vh; border: none; }
  </style>
</head><body>
  <iframe src="${baseUrl}${embedPath}" allow="clipboard-write"></iframe>
  <script>
    window.addEventListener('message', function(e) {
      if (e.data?.type === 'qahive:resize') {
        document.querySelector('iframe').style.height = e.data.height + 'px';
      }
    });
  </script>
</body></html>`);
});

// Forge embed — generates token server-side and redirects to frontend embed
app.get('/jira/embed-app', async (req, res) => {
  try {
    const { page, projectId } = req.query;
    const db = require('./config/database');
    const { generateAccessToken } = require('./utils/jwt');

    const admin = await db('users')
      .where({ role: 'super_admin', is_active: true })
      .first();
    if (!admin) return res.status(500).send('No admin user configured');

    const token = generateAccessToken(admin.id);

    const qahiveProjectId = projectId || '5e8412b9-9155-47ff-8d6a-4f90dcfeaadf';
    const validPage = ['cases', 'plans', 'executions', 'dashboard'].includes(page) ? page : 'cases';

    res.redirect(`/embed/${qahiveProjectId}/${validPage}?token=${token}`);
  } catch (err) {
    res.status(500).send('Failed to initialize embed: ' + err.message);
  }
});

// Atlassian Connect — serves QaHive directly in Jira iframe (no double iframe)
app.get('/jira/connect-embed', async (req, res) => {
  try {
    const { page, jiraProject } = req.query;
    const db = require('./config/database');
    const { generateAccessToken } = require('./utils/jwt');

    const admin = await db('users')
      .where({ role: 'super_admin', is_active: true })
      .first();
    if (!admin) return res.status(500).send('No admin user configured');

    const token = generateAccessToken(admin.id);

    let qahiveProjectId;
    try {
      const integration = await db('jira_integrations')
        .where({ jira_project_key: jiraProject, is_active: true })
        .first();
      qahiveProjectId = integration?.project_id;
    } catch { /* ignore */ }
    if (!qahiveProjectId) {
      const firstProject = await db('projects').first();
      qahiveProjectId = firstProject?.id || jiraProject;
    }

    const baseUrl = process.env.APP_BASE_URL || `${req.protocol}://${req.get('host')}`;
    const validPage = ['cases', 'plans', 'executions', 'dashboard'].includes(page) ? page : 'cases';

    res.send(`<!DOCTYPE html>
<html><head>
  <meta charset="utf-8">
  <title>QaHive</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #fff; }
    .tabs { display: flex; gap: 4px; padding: 8px 16px 0; border-bottom: 2px solid #dfe1e6; background: #fff; }
    .tab { padding: 10px 20px; font-size: 14px; font-weight: 500; color: #6b778c; cursor: pointer; border: none; background: none; border-bottom: 3px solid transparent; }
    .tab:hover { color: #172b4d; background: #f4f5f7; }
    .tab.active { color: #0052cc; border-bottom-color: #0052cc; }
    iframe { display: block; width: 100%; border: none; height: calc(100vh - 50px); min-height: 700px; }
  </style>
</head><body>
  <div class="tabs">
    <button class="tab${validPage === 'cases' ? ' active' : ''}" onclick="loadPage('cases')">Test Cases</button>
    <button class="tab${validPage === 'plans' ? ' active' : ''}" onclick="loadPage('plans')">Test Plans</button>
    <button class="tab${validPage === 'executions' ? ' active' : ''}" onclick="loadPage('executions')">Executions</button>
    <button class="tab${validPage === 'dashboard' ? ' active' : ''}" onclick="loadPage('dashboard')">Dashboard</button>
  </div>
  <iframe id="qahive-frame" src="${baseUrl}/embed/${qahiveProjectId}/${validPage}?token=${token}"></iframe>
  <script>
    var baseUrl = '${baseUrl}';
    var projectId = '${qahiveProjectId}';
    var token = '${token}';
    function loadPage(page) {
      document.querySelectorAll('.tab').forEach(function(t) { t.classList.remove('active'); });
      event.target.classList.add('active');
      document.getElementById('qahive-frame').src = baseUrl + '/embed/' + projectId + '/' + page + '?token=' + token;
    }
  </script>
</body></html>`);
  } catch (err) {
    res.status(500).send('Error: ' + err.message);
  }
});

app.post('/atlassian/installed', (req, res) => {
  res.sendStatus(204);
});

// API Routes
app.use('/api/auth', authRouter);
app.use('/api/projects', projectsRouter);
app.use('/api/projects', testCasesRouter);
app.use('/api/projects', testSuitesRouter);
app.use('/api/projects', testPlansRouter);
app.use('/api/projects', executionsRouter);
app.use('/api/projects', dashboardRouter);
app.use('/api/projects/:projectId/upload', uploadsRouter);
app.use('/api/integrations/jira', jiraRouter);
app.use('/api/admin', adminRouter);

// Socket.io connection
io.on('connection', (socket) => {
  socket.on('join:project', (projectId) => {
    socket.join(`project:${projectId}`);
  });
  socket.on('leave:project', (projectId) => {
    socket.leave(`project:${projectId}`);
  });
});

// Proxy Vite assets to dev server (for Jira iframe — single ngrok tunnel)
const VITE_URL = process.env.VITE_DEV_URL || 'http://localhost:3000';
const viteProxy = createProxyMiddleware({
  target: VITE_URL,
  changeOrigin: true,
  ws: true,
  onError: (err, req, res) => {
    if (!res.headersSent) {
      res.status(502).send('Frontend not available. Make sure Vite dev server is running.');
    }
  },
});
app.use((req, res, next) => {
  const p = req.path;
  if (p.startsWith('/embed') || p.startsWith('/@') || p.startsWith('/src/') || p.startsWith('/node_modules/')) {
    return viteProxy(req, res, next);
  }
  next();
});

// Error handling
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

// Sync: ensure all users are members of all projects
async function syncProjectMembers() {
  try {
    const db = require('./config/database');
    const roleMap = { super_admin: 'admin', admin: 'admin', manager: 'manager', tester: 'tester', viewer: 'viewer' };
    const [users, projects] = await Promise.all([
      db('users').select('id', 'role'),
      db('projects').select('id'),
    ]);
    if (!users.length || !projects.length) return;
    const rows = [];
    for (const p of projects) {
      for (const u of users) {
        rows.push({ project_id: p.id, user_id: u.id, role: roleMap[u.role] || 'viewer' });
      }
    }
    await db('project_members').insert(rows).onConflict(['project_id', 'user_id']).ignore();
    console.log(`✅ Synced project members: ${users.length} users × ${projects.length} projects`);
  } catch (err) {
    console.error('⚠️ Failed to sync project members:', err.message);
  }
}

httpServer.listen(PORT, async () => {
  console.log(`🚀 QaHive Server running on http://localhost:${PORT}`);
  await syncProjectMembers();
});

module.exports = { app, httpServer };
