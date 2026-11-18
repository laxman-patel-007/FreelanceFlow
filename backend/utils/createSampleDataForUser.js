const Client = require('../models/Client');
const Project = require('../models/Project');
const TimeEntry = require('../models/TimeEntry');
const Invoice = require('../models/Invoice');
const Payment = require('../models/Payment');
const Expense = require('../models/Expense');

async function createSampleDataForUser(user) {
  const existingClients = await Client.countDocuments({ user: user._id });
  if (existingClients > 0) {
    return; // already has data, skip
  }

  console.log(`Creating sample data for ${user.email}...`);

  // Clients
  const client1 = await Client.create({
    user: user._id,
    name: 'Acme Corp',
    email: 'projects@acmecorp.test',
    company: 'Acme Corp',
    address: {
      street: '123 Market Street',
      city: 'San Francisco',
      state: 'CA',
      zipCode: '94105',
      country: 'USA',
    },
    status: 'active',
  });

  const client2 = await Client.create({
    user: user._id,
    name: 'Brightside Studio',
    email: 'hello@brightside.test',
    company: 'Brightside Studio',
    address: {
      street: '21 Sunset Blvd',
      city: 'Los Angeles',
      state: 'CA',
      zipCode: '90028',
      country: 'USA',
    },
    status: 'active',
  });

  // Projects
  const project1 = await Project.create({
    user: user._id,
    client: client1._id,
    name: 'Website Redesign',
    description: 'Full redesign of marketing site with new branding.',
    hourlyRate: user.hourlyRate,
    budget: 6000,
    startDate: new Date(),
    status: 'active',
  });

  const project2 = await Project.create({
    user: user._id,
    client: client2._id,
    name: 'Social Media Content',
    description: 'Monthly content package for social channels.',
    hourlyRate: user.hourlyRate,
    budget: 2500,
    startDate: new Date(),
    status: 'active',
  });

  // Time entries
  const time1 = await TimeEntry.create({
    user: user._id,
    project: project1._id,
    client: client1._id,
    description: 'Wireframing and UX exploration',
    hours: 5,
    date: new Date(),
    hourlyRate: user.hourlyRate,
    billable: true,
  });

  const time2 = await TimeEntry.create({
    user: user._id,
    project: project1._id,
    client: client1._id,
    description: 'High‑fidelity homepage design',
    hours: 8,
    date: new Date(),
    hourlyRate: user.hourlyRate,
    billable: true,
  });

  const time3 = await TimeEntry.create({
    user: user._id,
    project: project2._id,
    client: client2._id,
    description: 'Content calendar planning',
    hours: 3,
    date: new Date(),
    hourlyRate: user.hourlyRate,
    billable: true,
  });

  const timeEntries = [time1, time2, time3];
  const timeSubtotal = timeEntries.reduce(
    (sum, t) => sum + t.hours * t.hourlyRate,
    0
  );

  // Expenses
  const expense1 = await Expense.create({
    user: user._id,
    project: project1._id,
    client: client1._id,
    description: 'Design software subscription',
    amount: 49,
    category: 'software',
    date: new Date(),
    billable: true,
  });

  const expense2 = await Expense.create({
    user: user._id,
    project: project2._id,
    client: client2._id,
    description: 'Stock photos for campaign',
    amount: 120,
    category: 'supplies',
    date: new Date(),
    billable: true,
  });

  const expenses = [expense1, expense2];
  const expenseTotal = expenses.reduce((sum, e) => sum + e.amount, 0);

  // Invoice
  const invoiceNumber = `FF-${Date.now().toString().slice(-6)}-${user._id
    .toString()
    .slice(-3)}`;

  const subtotal = timeSubtotal + expenseTotal;
  const taxRate = 0.1;
  const taxAmount = subtotal * taxRate;
  const total = subtotal + taxAmount;

  const invoice = await Invoice.create({
    user: user._id,
    client: client1._id,
    project: project1._id,
    invoiceNumber,
    issueDate: new Date(),
    dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    status: 'sent',
    items: [
      {
        description: 'Design & development services',
        quantity: 1,
        rate: subtotal,
        amount: subtotal,
      },
    ],
    subtotal,
    taxRate: taxRate * 100,
    taxAmount,
    discount: 0,
    lateFee: 0,
    total,
    currency: user.currency || 'USD',
    notes: 'Thank you for your business!',
    terms: 'Payment due within 14 days.',
    timeEntries: timeEntries.map((t) => t._id),
    expenses: expenses.map((e) => e._id),
  });

  // Attach invoice refs to time entries and expenses
  await TimeEntry.updateMany(
    { _id: { $in: timeEntries.map((t) => t._id) } },
    { invoiced: true, invoice: invoice._id }
  );
  await Expense.updateMany(
    { _id: { $in: expenses.map((e) => e._id) } },
    { invoiced: true, invoice: invoice._id }
  );

  // Payment (partial)
  const payment = await Payment.create({
    user: user._id,
    invoice: invoice._id,
    client: client1._id,
    amount: total * 0.5,
    paymentDate: new Date(),
    paymentMethod: 'bank-transfer',
    reference: 'Sample payment',
  });

  invoice.paidAmount = payment.amount;
  invoice.paidDate = payment.paymentDate;
  await invoice.save();

  console.log(`Sample data created for ${user.email}`);
}

module.exports = { createSampleDataForUser };


