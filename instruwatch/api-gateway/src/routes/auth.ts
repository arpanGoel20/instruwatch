import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { pool } from '../config';
import {
  signAccessToken,
  signRefreshToken,
  authenticate,
} from '../middleware/auth';

export const authRoutes = Router();

// ─── POST /auth/login ─────────────────────────────────────────────────────

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

authRoutes.post('/login', async (req, res) => {
  const parse = loginSchema.safeParse(req.body);
  if (!parse.success) {
    return res.status(400).json({ error: 'Invalid credentials', code: 'VALIDATION_ERROR' });
  }

  const { email, password } = parse.data;

  try {
    const result = await pool.query(
      'SELECT id, tenant_id, name, email, password, role FROM users WHERE email = $1',
      [email]
    );
    const user = result.rows[0];

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ error: 'Invalid email or password', code: 'INVALID_CREDENTIALS' });
    }

    await pool.query('UPDATE users SET last_login = NOW() WHERE id = $1', [user.id]);

    const payload = { userId: user.id, tenantId: user.tenant_id, role: user.role, email: user.email };
    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken({ userId: user.id, tenantId: user.tenant_id });

    // Store refresh token
    await pool.query(
      'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, NOW() + INTERVAL \'7 days\')',
      [user.id, refreshToken]
    );

    res.json({ accessToken, refreshToken, expiresIn: 900 });
  } catch (err) {
    res.status(500).json({ error: 'Login failed', code: 'INTERNAL_ERROR' });
  }
});

// ─── POST /auth/refresh ───────────────────────────────────────────────────

authRoutes.post('/refresh', async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) {
    return res.status(400).json({ error: 'Missing refresh token', code: 'MISSING_TOKEN' });
  }

  try {
    const stored = await pool.query(
      `SELECT rt.*, u.role, u.email, u.tenant_id
       FROM refresh_tokens rt JOIN users u ON rt.user_id = u.id
       WHERE rt.token = $1 AND rt.expires_at > NOW()`,
      [refreshToken]
    );

    if (!stored.rows[0]) {
      return res.status(401).json({ error: 'Invalid or expired refresh token', code: 'TOKEN_INVALID' });
    }

    const { user_id, tenant_id, role, email } = stored.rows[0];
    const payload = { userId: user_id, tenantId: tenant_id, role, email };
    const newAccessToken = signAccessToken(payload);
    const newRefreshToken = signRefreshToken({ userId: user_id, tenantId: tenant_id });

    // Rotate refresh token
    await pool.query('DELETE FROM refresh_tokens WHERE token = $1', [refreshToken]);
    await pool.query(
      'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, NOW() + INTERVAL \'7 days\')',
      [user_id, newRefreshToken]
    );

    res.json({ accessToken: newAccessToken, refreshToken: newRefreshToken, expiresIn: 900 });
  } catch (err) {
    res.status(500).json({ error: 'Token refresh failed', code: 'INTERNAL_ERROR' });
  }
});

// ─── POST /auth/logout ────────────────────────────────────────────────────

authRoutes.post('/logout', authenticate, async (req, res) => {
  const { refreshToken } = req.body;
  if (refreshToken) {
    await pool.query('DELETE FROM refresh_tokens WHERE token = $1', [refreshToken]);
  }
  res.json({ success: true });
});

// ─── GET /auth/me ─────────────────────────────────────────────────────────

authRoutes.get('/me', authenticate, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, tenant_id, name, email, role, last_login FROM users WHERE id = $1',
      [req.user!.userId]
    );
    if (!result.rows[0]) {
      return res.status(404).json({ error: 'User not found', code: 'NOT_FOUND' });
    }
    res.json({ data: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch user', code: 'INTERNAL_ERROR' });
  }
});
