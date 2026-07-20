import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const output = resolve(root, 'sample-data', 'ecommerce.csv');
const targetsOutput = resolve(root, 'sample-data', 'monthly-targets.csv');
const publicOutput = resolve(root, 'apps', 'web', 'public', 'sample-data', 'ecommerce.csv');

let state = 0x5eed1234;
const random = () => {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return state / 0x1_0000_0000;
};
const pick = (values) => values[Math.floor(random() * values.length)];
const money = (value) => value.toFixed(2);
const csv = (value) => {
  const text = String(value ?? '');
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

const regions = ['Northeast', 'Southeast', 'Midwest', 'Southwest', 'West', 'Pacific'];
const representatives = [
  'Alex Morgan',
  'Casey Rivera',
  'Jordan Lee',
  'Morgan Patel',
  'Riley Chen',
  'Taylor Quinn',
];
const categories = {
  Technology: ['Wireless Mouse', 'Mechanical Keyboard', 'USB-C Hub', '4K Monitor', 'Webcam'],
  Office: ['Notebook Set', 'Desk Organizer', 'Ergonomic Chair', 'Standing Desk', 'Task Lamp'],
  Home: ['Air Purifier', 'Coffee Grinder', 'Storage Basket', 'Throw Blanket', 'Water Bottle'],
  Outdoor: ['Travel Backpack', 'Camping Lantern', 'Hiking Poles', 'Picnic Cooler', 'Rain Jacket'],
};
const productModifiers = [
  'Essential',
  'Studio',
  'Pro',
  'Eco',
  'Compact',
  'Classic',
  'Plus',
  'Ultra',
];
const headers = [
  'order_id',
  'order_line_id',
  'order_date',
  'customer_id',
  'region',
  'product_category',
  'product',
  'quantity',
  'unit_price',
  'discount_amount',
  'revenue',
  'cost',
  'profit',
  'order_total',
  'margin_percentage',
  'shipping_days',
  'returned',
  'sales_representative',
  'business_unit',
];

const rows = [];
const start = Date.UTC(2024, 0, 1);
const completeDays = 365 + 365;
let lineId = 1;
for (let order = 1; order <= 5_400; order += 1) {
  const lineCount = 1 + Math.floor(random() * 4);
  const dayOffset =
    order > 5_150 ? 730 + Math.floor(random() * 12) : Math.floor(random() * completeDays);
  const date = new Date(start + dayOffset * 86_400_000).toISOString().slice(0, 10);
  const region = pick(regions);
  const customer = `C${String(1 + Math.floor(random() * 1_850)).padStart(5, '0')}`;
  const orderLines = [];
  for (let line = 0; line < lineCount; line += 1) {
    const category = pick(Object.keys(categories));
    const base = pick(categories[category]);
    const product = `${pick(productModifiers)} ${base} ${String(1 + Math.floor(random() * 160)).padStart(3, '0')}`;
    const quantity = 1 + Math.floor(random() * 7);
    const unitPrice = 12 + random() * 420;
    const gross = quantity * unitPrice;
    const discount = random() < 0.58 ? gross * pick([0.05, 0.1, 0.15, 0.2]) : 0;
    const revenue = gross - discount;
    const cost = gross * (0.48 + random() * 0.3);
    const profit = revenue - cost;
    orderLines.push({ category, product, quantity, unitPrice, discount, revenue, cost, profit });
  }
  const orderTotal = orderLines.reduce((sum, row) => sum + row.revenue, 0);
  for (const [index, line] of orderLines.entries()) {
    const nullShipping = random() < 0.035;
    rows.push([
      `ORD-${String(order).padStart(6, '0')}`,
      `LINE-${String(lineId).padStart(7, '0')}`,
      date,
      customer,
      region,
      line.category,
      line.product,
      line.quantity,
      money(line.unitPrice),
      money(line.discount),
      money(line.revenue),
      money(line.cost),
      money(line.profit),
      money(orderTotal),
      line.revenue === 0 ? '' : (line.profit / line.revenue).toFixed(4),
      nullShipping ? '' : 1 + Math.floor(random() * 11),
      random() < 0.055,
      pick(representatives),
      'Commerce',
    ]);
    lineId += 1;
    if (order === 4312 && index === 0) rows.push([...rows.at(-1)]);
  }
}

// One deliberately invalid record: negative quantity and missing region.
rows.push([
  'ORD-INVALID',
  `LINE-${String(lineId).padStart(7, '0')}`,
  '2025-05-18',
  'C00999',
  '',
  'Office',
  'Classic Notebook Set 001',
  -1,
  '20.00',
  '0.00',
  '-20.00',
  '12.00',
  '-32.00',
  '-20.00',
  '1.6000',
  '',
  false,
  'Alex Morgan',
  'Commerce',
]);

await mkdir(dirname(output), { recursive: true });
const sampleCsv = [headers, ...rows].map((row) => row.map(csv).join(',')).join('\n') + '\n';
await writeFile(output, sampleCsv);
await mkdir(dirname(publicOutput), { recursive: true });
await writeFile(publicOutput, sampleCsv);

const targets = [['month', 'metric', 'target']];
for (let month = 0; month < 24; month += 1) {
  const date = new Date(Date.UTC(2024 + Math.floor(month / 12), month % 12, 1));
  const seasonality = [0.86, 0.9, 0.95, 0.98, 1.02, 1.04, 0.96, 0.94, 1.0, 1.08, 1.18, 1.35][
    month % 12
  ];
  targets.push([
    date.toISOString().slice(0, 10),
    'total_revenue',
    money((165000 + month * 3500) * seasonality),
  ]);
}
await writeFile(targetsOutput, targets.map((row) => row.map(csv).join(',')).join('\n') + '\n');
console.log(`Generated ${rows.length.toLocaleString()} rows at ${output}`);
console.log(`Copied browser sample to ${publicOutput}`);
console.log(`Generated ${targets.length - 1} target rows at ${targetsOutput}`);
