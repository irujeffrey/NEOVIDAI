const { getUser, databaseRequest } = require('./_lib/supabase');

module.exports = async function handler(req, res) {
  if (!['GET', 'POST', 'PATCH', 'DELETE'].includes(req.method)) {
    res.setHeader('Allow', 'GET, POST, PATCH, DELETE');
    return res.status(405).json({ error: 'Method not allowed.' });
  }
  try {
    const session = await getUser(req, res);
    if (!session) return res.status(401).json({ error: 'Sign in to access your projects.' });

    if (req.method === 'GET') {
      const projects = await databaseRequest(session, 'projects?select=id,title,format,status,plan,render_url,render_public_id,render_format,render_duration,created_at,updated_at&order=updated_at.desc');
      return res.status(200).json({ projects });
    }

    if (req.method === 'POST') {
      const { title, format, plan, status = 'script_ready' } = req.body || {};
      if (typeof title !== 'string' || !title.trim() || title.length > 180) {
        return res.status(400).json({ error: 'Project title is required and must be 180 characters or fewer.' });
      }
      if (!['short', 'landscape', 'square'].includes(format)) return res.status(400).json({ error: 'Choose a supported video format.' });
      if (!plan || typeof plan !== 'object' || !Array.isArray(plan.scenes) || plan.scenes.length < 1 || plan.scenes.length > 40) return res.status(400).json({ error: 'A valid video plan with 1–40 scenes is required.' });
      if (Buffer.byteLength(JSON.stringify(plan), 'utf8') > 750000) return res.status(413).json({ error: 'The project plan is too large to save.' });
      if (!['script_ready', 'rendering', 'render_failed', 'rendered', 'published', 'archived'].includes(status)) return res.status(400).json({ error: 'Choose a supported project status.' });
      const rows = await databaseRequest(session, 'projects', {
        method: 'POST',
        body: { title: title.trim(), format, plan, status },
        prefer: 'return=representation'
      });
      return res.status(201).json({ project: rows?.[0] || null });
    }

    if (req.method === 'PATCH' || req.method === 'DELETE') {
      const id = new URL(req.url, 'http://localhost').searchParams.get('id');
      if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ error: 'A valid project ID is required.' });
      if (req.method === 'DELETE') {
        await databaseRequest(session, `projects?id=eq.${id}`, { method: 'DELETE', prefer: 'return=minimal' });
        return res.status(204).end();
      }
      const updates = {};
      if (typeof req.body?.title === 'string' && req.body.title.trim() && req.body.title.length <= 180) updates.title = req.body.title.trim();
      if (['short', 'landscape', 'square'].includes(req.body?.format)) updates.format = req.body.format;
      if (['script_ready', 'rendering', 'render_failed', 'rendered', 'published', 'archived'].includes(req.body?.status)) updates.status = req.body.status;
      if (req.body?.plan && typeof req.body.plan === 'object') {
        if (Buffer.byteLength(JSON.stringify(req.body.plan), 'utf8') > 750000) return res.status(413).json({ error: 'The project plan is too large to save.' });
        updates.plan = req.body.plan;
      }
      if (req.body?.render_asset && typeof req.body.render_asset === 'object') {
        const asset = req.body.render_asset;
        if (typeof asset.secure_url !== 'string' || !asset.secure_url.startsWith('https://') || typeof asset.public_id !== 'string' || !asset.public_id.trim()) {
          return res.status(400).json({ error: 'A valid uploaded render asset is required.' });
        }
        updates.render_url = asset.secure_url;
        updates.render_public_id = asset.public_id.slice(0, 255);
        updates.render_format = ['webm', 'mp4', 'mov'].includes(asset.format) ? asset.format : 'webm';
        if (Number.isFinite(asset.duration) && asset.duration >= 0) updates.render_duration = asset.duration;
        updates.status = 'rendered';
      }
      if (!Object.keys(updates).length) return res.status(400).json({ error: 'No valid project changes were supplied.' });
      updates.updated_at = new Date().toISOString();
      const rows = await databaseRequest(session, `projects?id=eq.${id}`, { method: 'PATCH', body: updates });
      return res.status(200).json({ project: rows?.[0] || null });
    }

    res.setHeader('Allow', 'GET, POST, PATCH, DELETE');
    return res.status(405).json({ error: 'Method not allowed.' });
  } catch (error) {
    return res.status(503).json({ error: error.message || 'Project service unavailable.' });
  }
};
