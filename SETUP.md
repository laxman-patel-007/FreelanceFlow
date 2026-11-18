# Setup Instructions

## Quick Start

1. **Install Dependencies**
   ```bash
   npm run install-all
   ```

2. **Set up Environment Variables**
   
   Copy the example environment file:
   ```bash
   cp backend/.env.example backend/.env
   ```
   
   Then edit `backend/.env` and update:
   - `MONGODB_URI` - Your MongoDB connection string
   - `JWT_SECRET` - A secure random string for JWT tokens

3. **Start MongoDB**
   
   Make sure MongoDB is running on your system, or use MongoDB Atlas.

4. **Run the Application**
   ```bash
   npm run dev
   ```
   
   This starts both backend (port 5000) and frontend (port 3000).

5. **Access the Application**
   
   Open your browser to `http://localhost:3000`

## First Time Setup

1. Register a new account
2. Complete your profile with business information
3. Add your first client
4. Create a project
5. Start tracking time!

## Creating an Admin User

To create an admin user, you can either:

1. Register normally and update the role in MongoDB:
   ```javascript
   db.users.updateOne(
     { email: "your-email@example.com" },
     { $set: { role: "admin" } }
   )
   ```

2. Or modify the registration route temporarily to allow admin registration.

## Troubleshooting

### MongoDB Connection Issues
- Ensure MongoDB is running
- Check your connection string in `.env`
- For MongoDB Atlas, ensure your IP is whitelisted

### Port Already in Use
- Change the PORT in `backend/.env`
- Or kill the process using the port

### Module Not Found Errors
- Run `npm install` in both `backend/` and `frontend/` directories
- Delete `node_modules` and reinstall if needed

