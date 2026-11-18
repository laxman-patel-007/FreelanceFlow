# FreelanceFlow - Freelancer Time & Invoice Manager

A comprehensive MERN stack application for freelancers to track work hours, create invoices, manage clients, and analyze their business.

## Features

### Core Features
- **Time Tracking**: Real-time timer to track work hours per project/client
- **Invoice Management**: Create, manage, and generate PDF invoices
- **Payment Tracking**: Record payments and track overdue amounts
- **Client Management**: Manage client details and project timelines
- **Project Management**: Organize work by projects with budgets and timelines
- **Reports & Analytics**: View earnings reports, tax estimates, and time summaries
- **Expense Tracking**: Log and categorize business expenses

### Advanced Features
- **Automatic Late Fee Calculation**: Calculates late fees for overdue invoices
- **PDF Invoice Generation**: Generate professional PDF invoices
- **Role-Based Access**: Separate admin and freelancer roles
- **Tax Estimation**: Calculate estimated taxes based on earnings and expenses

## Tech Stack

### Backend
- Node.js & Express
- MongoDB with Mongoose
- JWT Authentication
- PDFKit for invoice generation

### Frontend
- React 18
- React Router
- Axios for API calls
- Recharts for data visualization
- React Toastify for notifications

## Installation

### Prerequisites
- Node.js (v14 or higher)
- MongoDB (local or MongoDB Atlas)
- npm or yarn

### Setup

1. **Clone the repository**
   ```bash
   cd FreelanceFlow
   ```

2. **Install dependencies**
   ```bash
   npm run install-all
   ```

3. **Configure environment variables**
   
   Create a `.env` file in the `backend` directory:
   ```env
   PORT=5000
   MONGODB_URI=mongodb://localhost:27017/freelanceflow
   JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
   JWT_EXPIRE=7d
   NODE_ENV=development
   ```

4. **Start the development servers**
   ```bash
   npm run dev
   ```

   This will start both the backend (port 5000) and frontend (port 3000) concurrently.

   Or start them separately:
   ```bash
   # Backend
   npm run server

   # Frontend (in a new terminal)
   npm run client
   ```

## Usage

1. **Register/Login**: Create an account or login with existing credentials
2. **Add Clients**: Start by adding your clients
3. **Create Projects**: Set up projects for each client
4. **Track Time**: Use the time tracker to log your work hours
5. **Create Invoices**: Generate invoices from time entries or manually
6. **Record Payments**: Track payments received
7. **View Reports**: Analyze your earnings, taxes, and time spent

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user
- `PUT /api/auth/profile` - Update user profile

### Clients
- `GET /api/clients` - Get all clients
- `POST /api/clients` - Create client
- `PUT /api/clients/:id` - Update client
- `DELETE /api/clients/:id` - Delete client

### Projects
- `GET /api/projects` - Get all projects
- `POST /api/projects` - Create project
- `PUT /api/projects/:id` - Update project
- `DELETE /api/projects/:id` - Delete project

### Time Entries
- `GET /api/time-entries` - Get all time entries
- `POST /api/time-entries` - Create time entry
- `PUT /api/time-entries/:id` - Update time entry
- `DELETE /api/time-entries/:id` - Delete time entry

### Invoices
- `GET /api/invoices` - Get all invoices
- `POST /api/invoices` - Create invoice
- `GET /api/invoices/:id/pdf` - Download invoice PDF
- `PUT /api/invoices/:id` - Update invoice
- `PUT /api/invoices/:id/status` - Update invoice status

### Payments
- `GET /api/payments` - Get all payments
- `POST /api/payments` - Record payment
- `PUT /api/payments/:id` - Update payment
- `DELETE /api/payments/:id` - Delete payment

### Expenses
- `GET /api/expenses` - Get all expenses
- `POST /api/expenses` - Create expense
- `PUT /api/expenses/:id` - Update expense
- `DELETE /api/expenses/:id` - Delete expense

### Reports
- `GET /api/reports/earnings` - Get earnings report
- `GET /api/reports/tax-estimate` - Get tax estimate
- `GET /api/reports/time-summary` - Get time summary
- `GET /api/reports/invoice-summary` - Get invoice summary

### Admin
- `GET /api/admin/stats` - Get platform statistics
- `GET /api/admin/users` - Get all users

## Project Structure

```
FreelanceFlow/
├── backend/
│   ├── models/          # MongoDB models
│   ├── routes/          # API routes
│   ├── middleware/      # Auth middleware
│   └── server.js        # Express server
├── frontend/
│   ├── public/
│   └── src/
│       ├── components/  # React components
│       ├── context/     # Context providers
│       └── App.js
└── package.json
```

## License

ISC

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

