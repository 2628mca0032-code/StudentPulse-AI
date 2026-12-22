const mongoose = require('mongoose');
const push = require('web-push');
const { alerts, dayOf } = require('./planner');
const Device = mongoose.model(
  'ReminderDevice',
  new mongoose.Schema(
    {
      user: { type: mongoose.Schema.Types.ObjectId, index: true },
      endpoint: { type: String, unique: true },
      keys: { p256dh: String, auth: String },
      sent: [String],
      version: Number,
      expiresAt: { type: Date, expires: 0 },
    },
    { timestamps: true },
  ),
);
// Generated once per database, scoped to this deployment. No private key is returned to the client.
const Settings = mongoose.model(
  'ReminderKeys',
  new mongoose.Schema({ _id: String, publicKey: String, privateKey: String }),
);
let cached;
async function getKeys() {
  if (cached) return cached;
  const doc =
    (await Settings.findById('web-push')) ||
    (await Settings.findOneAndUpdate(
      { _id: 'web-push' },
      { $setOnInsert: push.generateVAPIDKeys() },
      { upsert: true, new: true },
    ));
  cached = {
    publicKey: doc.publicKey,
    privateKey: doc.privateKey,
    subject: process.env.VAPID_SUBJECT || 'https://localhost/studentpulse',
  };
  return cached;
}
function trusted(endpoint) {
  try {
    const u = new URL(endpoint);
    return (
      u.protocol === 'https:' &&
      !u.port &&
      !u.username &&
      !u.password &&
      u.href === endpoint &&
      /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|(?:[a-z0-9-]+\.)?push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/.test(
        u.hostname,
      )
    );
  } catch {
    return false;
  }
}
function register(router, safe) {
  router.get(
    '/reminders/key',
    safe(async (req, res) => res.json({ key: (await getKeys()).publicKey })),
  );
  router.post(
    '/reminders/device',
    safe(async (req, res) => {
      const { endpoint, keys } = req.body;
      const valid = (s, n) =>
        typeof s === 'string' && /^[\w-]+={0,2}$/.test(s) && Buffer.from(s, 'base64url').length === n;
      if (
        typeof endpoint !== 'string' ||
        endpoint.length > 2048 ||
        !trusted(endpoint) ||
        !valid(keys?.p256dh, 65) ||
        !valid(keys?.auth, 16)
      )
        return res
          .status(400)
          .json({ error: 'This push service is unsupported. In-app reminders remain on.' });
      await Device.findOneAndUpdate(
        { endpoint },
        {
          $set: {
            user: req.user._id,
            keys: { p256dh: keys.p256dh, auth: keys.auth },
            version: req.user.sessionVersion || 0,
            expiresAt: new Date(Date.now() + 90 * 86400000),
          },
        },
        { upsert: true },
      );
      res.json({ ok: true });
    }),
  );
  router.delete(
    '/reminders/device',
    safe(async (req, res) => {
      await Device.deleteOne({ user: req.user._id, endpoint: String(req.body.endpoint || '') });
      res.json({ ok: true });
    }),
  );
}
async function deliver(
  { User, Project, Assessment },
  send = push.sendNotification.bind(push),
  now = Date.now(),
) {
  const today = dayOf(now);
  for await (const device of Device.find({ expiresAt: { $gt: new Date(now) } }).cursor()) {
    try {
      const u = await User.findOne({
        _id: device.user,
        role: 'student',
        deletedAt: null,
        suspended: { $ne: true },
      }).select('createdAt sessionVersion');
      if (!u || device.version !== (u.sessionVersion || 0)) {
        await Device.deleteOne({ _id: device._id });
        continue;
      }
      const [last, projects] = await Promise.all([
        Assessment.findOne({ user: u._id, weekly: true }).sort({ createdAt: -1 }),
        Project.find({ user: u._id, status: { $ne: 'Completed' } }),
      ]);
      const items = alerts(projects, last?.createdAt, u.createdAt, today).items.filter((a) => a.push);
      for (const page of ['weekly', 'projects']) {
        const matches = items.filter((x) => x.page === page),
          first = matches[0];
        if (!first) continue;
        const key = page === 'weekly' ? first.key : 'projects-' + today;
        if (device.sent.includes(key)) continue;
        const payload = {
          title: page === 'weekly' ? first.title : 'Project check-in',
          body:
            matches.length > 1
              ? matches.length + ' projects need your attention. Check your task schedule.'
              : first.privateBody || first.body,
          page,
        };
        await send({ endpoint: device.endpoint, keys: device.keys.toObject() }, JSON.stringify(payload), {
          TTL: 43200,
          timeout: 7000,
          vapidDetails: await getKeys(),
        });
        await Device.updateOne({ _id: device._id }, { $push: { sent: { $each: [key], $slice: -40 } } });
      }
    } catch (e) {
      if ([404, 410].includes(e.statusCode)) await Device.deleteOne({ _id: device._id });
    }
  }
}
function start(models) {
  let running = false;
  async function tick() {
    const hour = new Date(Date.now() + 330 * 60000).getUTCHours();
    if (running || hour < 9 || hour >= 21) return;
    running = true;
    try {
      await deliver(models);
    } catch {
      console.warn('Reminder delivery will retry later.');
    } finally {
      running = false;
    }
  }
  setInterval(tick, 15 * 60000).unref();
  tick();
}
module.exports = { Device, register, start, deliver, trusted };
