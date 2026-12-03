const express = require('express');
const path = require('path');
const pool = require('./db/pool');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
// Allow Express to also serve frontend pages from the public folder
app.use(express.static(path.join(__dirname, 'public')));

// simple utility functions
const parseId = (val) => (/^\d+$/.test(String(val)) && Number(val) <= 2147483647 ? Number(val) : null);
const hasText = (val) => typeof val === 'string' && val.trim().length > 0;
const isNonNegNum = (val) => typeof val === 'number' && Number.isFinite(val) && val >= 0;

function handleDbError(res, err) {
  console.error('DB error:', err);
  if (err.code === '23505') {
    return res.status(409).json({ error: 'Duplicate record' });
  }
  if (err.code === '23503') {
    return res.status(400).json({ error: 'Referenced record does not exist' });
  }
  res.status(500).json({ error: 'Database error' });
}

// health check + database connectivity test
app.get('/api/health', async (req, res) => {
  try {
    const r = await pool.query('SELECT NOW() AS now');
    res.json({ ok: true, dbTime: r.rows[0].now });
  } catch (err) {
    handleDbError(res, err);
  }
});

// ================= CUSTOMERS =================
app.get('/api/customers', async (req, res) => {
  try {
    const r = await pool.query('SELECT * FROM customers ORDER BY id ASC');
    res.json(r.rows);
  } catch (err) {
    handleDbError(res, err);
  }
});

app.get('/api/customers/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ error: 'Customer not found' });
  try {
    const r = await pool.query('SELECT * FROM customers WHERE id = $1', [id]);
    if (!r.rows.length) return res.status(404).json({ error: 'Customer not found' });
    res.json(r.rows[0]);
  } catch (err) {
    handleDbError(res, err);
  }
});

app.post('/api/customers', async (req, res) => {
  const { full_name, email, phone } = req.body ?? {};
  if (!hasText(full_name) || !hasText(email)) {
    return res.status(400).json({ error: 'full_name and email are required' });
  }
  try {
    const r = await pool.query(
      'INSERT INTO customers (full_name, email, phone) VALUES ($1, $2, $3) RETURNING *',
      [full_name.trim(), email.trim(), phone ? String(phone).trim() : null]
    );
    res.status(201).json(r.rows[0]);
  } catch (err) {
    handleDbError(res, err);
  }
});

app.patch('/api/customers/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ error: 'Customer not found' });
  const { full_name, email, phone } = req.body ?? {};
  if (full_name !== undefined && !hasText(full_name)) {
    return res.status(400).json({ error: 'Invalid full_name' });
  }
  if (email !== undefined && !hasText(email)) {
    return res.status(400).json({ error: 'Invalid email' });
  }
  try {
    const r = await pool.query(
      `UPDATE customers
       SET full_name = COALESCE($1, full_name),
           email = COALESCE($2, email),
           phone = COALESCE($3, phone)
       WHERE id = $4 RETURNING *`,
      [
        full_name !== undefined ? full_name.trim() : null,
        email !== undefined ? email.trim() : null,
        phone !== undefined ? (phone === null ? null : String(phone).trim()) : null,
        id,
      ]
    );
    if (!r.rows.length) return res.status(404).json({ error: 'Customer not found' });
    res.json(r.rows[0]);
  } catch (err) {
    handleDbError(res, err);
  }
});

app.delete('/api/customers/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ error: 'Customer not found' });
  try {
    const r = await pool.query('DELETE FROM customers WHERE id = $1 RETURNING id', [id]);
    if (!r.rows.length) return res.status(404).json({ error: 'Customer not found' });
    res.status(204).end();
  } catch (err) {
    handleDbError(res, err);
  }
});

// ================= EMPLOYEES =================
app.get('/api/employees', async (req, res) => {
  try {
    const r = await pool.query('SELECT * FROM employees ORDER BY id ASC');
    res.json(r.rows);
  } catch (err) {
    handleDbError(res, err);
  }
});

app.get('/api/employees/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ error: 'Employee not found' });
  try {
    const r = await pool.query('SELECT * FROM employees WHERE id = $1', [id]);
    if (!r.rows.length) return res.status(404).json({ error: 'Employee not found' });
    res.json(r.rows[0]);
  } catch (err) {
    handleDbError(res, err);
  }
});

app.post('/api/employees', async (req, res) => {
  const { full_name, role, email } = req.body ?? {};
  if (!hasText(full_name) || !hasText(role) || !hasText(email)) {
    return res.status(400).json({ error: 'full_name, role and email are required' });
  }
  try {
    const r = await pool.query(
      'INSERT INTO employees (full_name, role, email) VALUES ($1, $2, $3) RETURNING *',
      [full_name.trim(), role.trim(), email.trim()]
    );
    res.status(201).json(r.rows[0]);
  } catch (err) {
    handleDbError(res, err);
  }
});

app.patch('/api/employees/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ error: 'Employee not found' });
  const { full_name, role, email } = req.body ?? {};
  if (full_name !== undefined && !hasText(full_name)) {
    return res.status(400).json({ error: 'Invalid full_name' });
  }
  if (role !== undefined && !hasText(role)) {
    return res.status(400).json({ error: 'Invalid role' });
  }
  if (email !== undefined && !hasText(email)) {
    return res.status(400).json({ error: 'Invalid email' });
  }
  try {
    const r = await pool.query(
      `UPDATE employees
       SET full_name = COALESCE($1, full_name),
           role = COALESCE($2, role),
           email = COALESCE($3, email)
       WHERE id = $4 RETURNING *`,
      [
        full_name !== undefined ? full_name.trim() : null,
        role !== undefined ? role.trim() : null,
        email !== undefined ? email.trim() : null,
        id,
      ]
    );
    if (!r.rows.length) return res.status(404).json({ error: 'Employee not found' });
    res.json(r.rows[0]);
  } catch (err) {
    handleDbError(res, err);
  }
});

app.delete('/api/employees/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ error: 'Employee not found' });
  try {
    const r = await pool.query('DELETE FROM employees WHERE id = $1 RETURNING id', [id]);
    if (!r.rows.length) return res.status(404).json({ error: 'Employee not found' });
    res.status(204).end();
  } catch (err) {
    handleDbError(res, err);
  }
});

// ================= PRODUCTS =================
app.get('/api/products', async (req, res) => {
  const search = (req.query.name || '').trim();
  try {
    if (search) {
      const r = await pool.query(
        'SELECT * FROM products WHERE name ILIKE $1 ORDER BY id ASC',
        [`%${search}%`]
      );
      return res.json(r.rows);
    }
    const r = await pool.query('SELECT * FROM products ORDER BY id ASC');
    res.json(r.rows);
  } catch (err) {
    handleDbError(res, err);
  }
});

app.get('/api/products/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ error: 'Product not found' });
  try {
    const r = await pool.query('SELECT * FROM products WHERE id = $1', [id]);
    if (!r.rows.length) return res.status(404).json({ error: 'Product not found' });
    res.json(r.rows[0]);
  } catch (err) {
    handleDbError(res, err);
  }
});

app.post('/api/products', async (req, res) => {
  const { name, price, stock = 0 } = req.body ?? {};
  if (!hasText(name) || !isNonNegNum(price) || !Number.isInteger(stock) || stock < 0) {
    return res.status(400).json({ error: 'Valid name, price (>= 0), and integer stock (>= 0) required' });
  }
  try {
    const r = await pool.query(
      'INSERT INTO products (name, price, stock) VALUES ($1, $2, $3) RETURNING *',
      [name.trim(), price, stock]
    );
    res.status(201).json(r.rows[0]);
  } catch (err) {
    handleDbError(res, err);
  }
});

app.put('/api/products/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ error: 'Product not found' });
  const { name, price, stock } = req.body ?? {};
  if (!hasText(name) || !isNonNegNum(price) || !Number.isInteger(stock) || stock < 0) {
    return res.status(400).json({ error: 'name, price (>= 0), and integer stock (>= 0) are required' });
  }
  try {
    const r = await pool.query(
      'UPDATE products SET name = $1, price = $2, stock = $3 WHERE id = $4 RETURNING *',
      [name.trim(), price, stock, id]
    );
    if (!r.rows.length) return res.status(404).json({ error: 'Product not found' });
    res.json(r.rows[0]);
  } catch (err) {
    handleDbError(res, err);
  }
});

app.patch('/api/products/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ error: 'Product not found' });
  const { name, price, stock } = req.body ?? {};
  if (name === undefined && price === undefined && stock === undefined) {
    return res.status(400).json({ error: 'Provide at least one field to update' });
  }
  if (name !== undefined && !hasText(name)) {
    return res.status(400).json({ error: 'Invalid name' });
  }
  if (price !== undefined && !isNonNegNum(price)) {
    return res.status(400).json({ error: 'Invalid price' });
  }
  if (stock !== undefined && (!Number.isInteger(stock) || stock < 0)) {
    return res.status(400).json({ error: 'Invalid stock' });
  }
  try {
    const r = await pool.query(
      `UPDATE products
       SET name = COALESCE($1, name),
           price = COALESCE($2, price),
           stock = COALESCE($3, stock)
       WHERE id = $4 RETURNING *`,
      [
        name !== undefined ? name.trim() : null,
        price ?? null,
        stock ?? null,
        id,
      ]
    );
    if (!r.rows.length) return res.status(404).json({ error: 'Product not found' });
    res.json(r.rows[0]);
  } catch (err) {
    handleDbError(res, err);
  }
});

app.delete('/api/products/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ error: 'Product not found' });
  try {
    const r = await pool.query('DELETE FROM products WHERE id = $1 RETURNING id', [id]);
    if (!r.rows.length) return res.status(404).json({ error: 'Product not found' });
    res.status(204).end();
  } catch (err) {
    handleDbError(res, err);
  }
});

// ================= ORDERS (with translational inventory deduction) =================
app.get('/api/orders', async (req, res) => {
  try {
    const ordersRes = await pool.query(`
      SELECT o.*, c.full_name AS customer_name, e.full_name AS employee_name
      FROM orders o
      LEFT JOIN customers c ON o.customer_id = c.id
      LEFT JOIN employees e ON o.employee_id = e.id
      ORDER BY o.id DESC
    `);
    res.json(ordersRes.rows);
  } catch (err) {
    handleDbError(res, err);
  }
});

app.get('/api/orders/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ error: 'Order not found' });
  try {
    const orderRes = await pool.query('SELECT * FROM orders WHERE id = $1', [id]);
    if (!orderRes.rows.length) return res.status(404).json({ error: 'Order not found' });

    const itemsRes = await pool.query(
      `SELECT oi.*, p.name AS product_name
       FROM order_items oi
       JOIN products p ON oi.product_id = p.id
       WHERE oi.order_id = $1`,
      [id]
    );
    res.json({ ...orderRes.rows[0], items: itemsRes.rows });
  } catch (err) {
    handleDbError(res, err);
  }
});

//  Verify that the customer exists
app.post('/api/orders', async (req, res) => {
  const { customer_id, employee_id, items } = req.body ?? {};
  const custId = parseId(customer_id);
  const empId = employee_id === undefined || employee_id === null ? null : parseId(employee_id);

  if (!custId || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'customer_id and non-empty items array are required' });
  }
  if (employee_id !== undefined && employee_id !== null && !empId) {
    return res.status(400).json({ error: 'Invalid employee_id' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Check whether the employee exists
    const custCheck = await client.query('SELECT id FROM customers WHERE id = $1', [custId]);
    if (!custCheck.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Customer not found' });
    }

    if (empId) {
      const empCheck = await client.query('SELECT id FROM employees WHERE id = $1', [empId]);
      if (!empCheck.rows.length) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Employee not found' });
      }
    }

    let totalAmount = 0;
    const preparedItems = [];

    for (const item of items) {
      const prodId = parseId(item?.product_id);
      const qty = item?.quantity;
      if (!prodId || !Number.isInteger(qty) || qty <= 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'Each item needs valid product_id and positive integer quantity' });
      }

      // Lock the product row and check inventory
      const prodRes = await client.query(
        'SELECT id, name, price, stock FROM products WHERE id = $1 FOR UPDATE',
        [prodId]
      );
      if (!prodRes.rows.length) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: `Product ${prodId} not found` });
      }

      const prod = prodRes.rows[0];
      if (prod.stock < qty) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          error: `Insufficient stock for ${prod.name} (available: ${prod.stock}, requested: ${qty})`,
        });
      }

      // Deduct inventory
      await client.query(
        'UPDATE products SET stock = stock - $1 WHERE id = $2',
        [qty, prodId]
      );

      const unitPrice = Number(prod.price);
      totalAmount += unitPrice * qty;
      preparedItems.push({ product_id: prodId, quantity: qty, unit_price: unitPrice });
    }

    const orderRes = await client.query(
      `INSERT INTO orders (customer_id, employee_id, total_amount, status)
       VALUES ($1, $2, $3, 'CONFIRMED') RETURNING *`,
      [custId, empId, Number(totalAmount.toFixed(2))]
    );
    const order = orderRes.rows[0];

    for (const pi of preparedItems) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, quantity, unit_price)
         VALUES ($1, $2, $3, $4)`,
        [order.id, pi.product_id, pi.quantity, pi.unit_price]
      );
    }

    await client.query('COMMIT');
    res.status(201).json({ ...order, items: preparedItems });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    handleDbError(res, err);
  } finally {
    client.release();
  }
});

//  404 & JSON error fallback
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API route not found' });
});

app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON' });
  }
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
