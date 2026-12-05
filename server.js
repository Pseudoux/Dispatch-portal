const express = require('express');
const path = require('path');
const { Pool } = require('pg');

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set. Add your database connection string as an environment variable.');
  process.exit(1);
}

const isLocal = /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL);
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: isLocal ? false : { rejectUnauthorized: false }
});

async function init() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS records (
      id SERIAL PRIMARY KEY,
      date TEXT NOT NULL,
      transporter TEXT NOT NULL,
      invoice TEXT NOT NULL,
      lr TEXT NOT NULL,
      boxes INTEGER NOT NULL CHECK (boxes >= 0),
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`);
  await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS records_invoice_unique ON records (lower(trim(invoice)))`);
}

const app = express();
app.use(express.json({ limit: '200kb' }));
app.use(express.static(path.join(__dirname, 'public')));

const clean = (v, max = 200) => String(v == null ? '' : v).trim().slice(0, max);

app.get('/api/records', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT date, transporter, invoice, lr, boxes FROM records ORDER BY created_at DESC, id DESC LIMIT 5000');
    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/records', async (req, res) => {
  const date = clean(req.body.date, 20);
  const transporter = clean(req.body.transporter);
  const invoices = Array.isArray(req.body.invoices) ? req.body.invoices : [];
  if (!date || !transporter || !invoices.length || invoices.length > 200) {
    return res.status(400).json({ error: 'Please complete all fields.' });
  }
  const items = invoices.map(x => ({
    invoice: clean(x.invoice), lr: clean(x.lr), boxes: Number(x.boxes)
  }));
  if (items.some(x => !x.invoice || !x.lr || !Number.isInteger(x.boxes) || x.boxes < 0)) {
    return res.status(400).json({ error: 'Please complete all fields. Box Count must be zero or more.' });
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const x of items) {
      await client.query(
        'INSERT INTO records (date, transporter, invoice, lr, boxes) VALUES ($1,$2,$3,$4,$5)',
        [date, transporter, x.invoice, x.lr, x.boxes]);
    }
    await client.query('COMMIT');
    res.status(201).json({ saved: items.length });
  } catch (e) {
    await client.query('ROLLBACK');
    if (e.code === '23505') {
      return res.status(409).json({ error: 'An invoice number was just saved by someone else. Please check for duplicates and try again.' });
    }
    console.error(e);
    res.status(500).json({ error: 'Server error' });
  } finally {
    client.release();
  }
});

app.get('/api/export.csv', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT date, transporter, invoice, lr, boxes FROM records ORDER BY created_at, id');
    const esc = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const lines = [['Date', 'Transporter Name', 'Invoice No', 'LR No', 'Box Count']]
      .concat(rows.map(r => [r.date, r.transporter, r.invoice, r.lr, r.boxes]))
      .map(r => r.map(esc).join(','));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="Transport_Dispatch_Records.csv"');
    res.send('\ufeff' + lines.join('\r\n'));
  } catch (e) {
    console.error(e);
    res.status(500).send('Server error');
  }
});

const port = process.env.PORT || 3000;
init().then(() => app.listen(port, () => console.log('Portal running on port ' + port)))
  .catch(e => { console.error('Database setup failed:', e.message); process.exit(1); });
