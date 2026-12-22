// Promote an existing user after verifying their email. Run only as an authorized maintainer.
require('dotenv').config();
const mongoose = require('mongoose');
const email = String(process.argv[2] || '')
  .trim()
  .toLowerCase();
if (!/^\S+@\S+\.\S+$/.test(email) || !process.env.MONGODB_URI) {
  console.error('Usage: node scripts/make-admin.js student@example.com (requires MONGODB_URI)');
  process.exit(1);
}
(async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const result = await mongoose.connection
      .collection('users')
      .updateOne(
        { email, deletedAt: null, suspended: { $ne: true } },
        { $set: { role: 'admin' }, $inc: { sessionVersion: 1 } },
      );
    if (result.matchedCount !== 1)
      throw Error('No enabled account found. Check the database, email and account status.');
    console.log('Admin role enabled for existing account:', email);
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
