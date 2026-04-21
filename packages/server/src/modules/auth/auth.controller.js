const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('../../config/database');
const { generateAccessToken, generateRefreshToken, verifyRefreshToken } = require('../../utils/jwt');

const SALT_ROUNDS = 12;

const register = async (req, res, next) => {
  try {
    const { email, password, name } = req.body;

    const existing = await db('users').where({ email }).first();
    if (existing) return res.status(409).json({ error: 'Email already registered' });

    const password_hash = await bcrypt.hash(password, SALT_ROUNDS);
    const [user] = await db('users').insert({ email, name, password_hash, role: 'tester' }).returning(['id', 'email', 'name', 'role', 'created_at']);

    const accessToken = generateAccessToken(user.id);
    const refreshToken = generateRefreshToken(user.id);

    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    await db('refresh_tokens').insert({
      user_id: user.id,
      token_hash: tokenHash,
      expires_at: new Date(Date.now() + 7 * 24 * 3600 * 1000),
    });

    res.status(201).json({ user, accessToken, refreshToken });
  } catch (err) {
    next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await db('users').where({ email, is_active: true }).first();
    if (!user) return res.status(401).json({ error: 'Invalid email or password' });

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Invalid email or password' });

    await db('users').where({ id: user.id }).update({ last_login_at: new Date() });

    const accessToken = generateAccessToken(user.id);
    const refreshToken = generateRefreshToken(user.id);

    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    await db('refresh_tokens').insert({
      user_id: user.id,
      token_hash: tokenHash,
      expires_at: new Date(Date.now() + 7 * 24 * 3600 * 1000),
    });

    const { password_hash, ...safeUser } = user;
    res.json({ user: safeUser, accessToken, refreshToken });
  } catch (err) {
    next(err);
  }
};

const refresh = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ error: 'Refresh token required' });

    const decoded = verifyRefreshToken(refreshToken);
    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');

    const stored = await db('refresh_tokens')
      .where({ user_id: decoded.userId, token_hash: tokenHash, revoked: false })
      .where('expires_at', '>', new Date())
      .first();

    if (!stored) return res.status(401).json({ error: 'Invalid or expired refresh token' });

    const user = await db('users').where({ id: decoded.userId, is_active: true }).first();
    if (!user) return res.status(401).json({ error: 'User not found' });

    const newAccessToken = generateAccessToken(user.id);
    const newRefreshToken = generateRefreshToken(user.id);

    await db('refresh_tokens').where({ id: stored.id }).update({ revoked: true });
    const newHash = crypto.createHash('sha256').update(newRefreshToken).digest('hex');
    await db('refresh_tokens').insert({
      user_id: user.id,
      token_hash: newHash,
      expires_at: new Date(Date.now() + 7 * 24 * 3600 * 1000),
    });

    res.json({ accessToken: newAccessToken, refreshToken: newRefreshToken });
  } catch (err) {
    next(err);
  }
};

const logout = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (refreshToken) {
      const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
      await db('refresh_tokens').where({ user_id: req.user.id, token_hash: tokenHash }).update({ revoked: true });
    }
    res.json({ message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
};

const me = async (req, res, next) => {
  try {
    const user = await db('users')
      .where({ id: req.user.id })
      .select('id', 'email', 'name', 'role', 'avatar_url', 'jira_account_id', 'last_login_at', 'created_at')
      .first();
    res.json(user);
  } catch (err) {
    next(err);
  }
};

const updateMe = async (req, res, next) => {
  try {
    const { name, email, avatar_url } = req.body;
    const updates = {};
    if (name) updates.name = name;
    if (email) updates.email = email;
    if (avatar_url !== undefined) updates.avatar_url = avatar_url;

    const [user] = await db('users')
      .where({ id: req.user.id })
      .update({ ...updates, updated_at: new Date() })
      .returning(['id', 'email', 'name', 'role', 'avatar_url']);

    res.json(user);
  } catch (err) {
    next(err);
  }
};

const createApiToken = async (req, res, next) => {
  try {
    const { name, expiresAt } = req.body;
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    const [token] = await db('api_tokens').insert({
      user_id: req.user.id,
      name,
      token_hash: tokenHash,
      expires_at: expiresAt || null,
    }).returning(['id', 'name', 'created_at', 'expires_at']);

    res.status(201).json({ ...token, token: rawToken }); // Return raw token only once
  } catch (err) {
    next(err);
  }
};

const listApiTokens = async (req, res, next) => {
  try {
    const tokens = await db('api_tokens')
      .where({ user_id: req.user.id })
      .select('id', 'name', 'last_used_at', 'expires_at', 'created_at')
      .orderBy('created_at', 'desc');
    res.json(tokens);
  } catch (err) {
    next(err);
  }
};

const deleteApiToken = async (req, res, next) => {
  try {
    const deleted = await db('api_tokens')
      .where({ id: req.params.tokenId, user_id: req.user.id })
      .delete();
    if (!deleted) return res.status(404).json({ error: 'Token not found' });
    res.json({ message: 'Token deleted' });
  } catch (err) {
    next(err);
  }
};

const embedToken = async (req, res, next) => {
  try {
    const secret = req.query.secret || req.headers['x-embed-secret'];
    const expected = process.env.EMBED_SECRET;
    if (!expected || secret !== expected) {
      return res.status(403).json({ error: 'Invalid embed secret' });
    }

    const admin = await db('users')
      .where({ role: 'super_admin', is_active: true })
      .first();
    if (!admin) {
      return res.status(404).json({ error: 'No admin user found' });
    }

    const token = generateAccessToken(admin.id);
    res.json({ token });
  } catch (err) {
    next(err);
  }
};

module.exports = { register, login, refresh, logout, me, updateMe, createApiToken, listApiTokens, deleteApiToken, embedToken };
