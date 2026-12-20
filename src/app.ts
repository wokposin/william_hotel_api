import express, { Express, Request, Response, NextFunction } from 'express';
import HttpError from './errors/http-error';
import authRoutes from './routes/auth';
//import userRoutes from './routes/user';
import hotelRoutes from './routes/hotel';
import serviceRoutes from './routes/service';
import syncRoutes from './routes/sync';
import orderRoutes from './routes/order';
import roomRoutes from './routes/room';
import userRoutes from './routes/user';
import guestRoutes from './routes/guest';
import billRoutes from './routes/clearBill';
import bookingRoutes from './routes/booking';
import staffReqRoutes from './routes/staff-requests';
import payrollRoutes from './routes/payroll';
import expenditureRoutes from './routes/expenditure';
import saleRoutes from './routes/sale';
import vendorRoutes from './routes/vendor';
import paymentRoutes from './routes/payment';
import maintenanceRoutes from './routes/maintenance';
import pingRoutes from './routes/ping';
import cors from "cors";

/**
 * Creates and configures an Express application instance.
 *
 * This instance will be used as the main entry point for handling HTTP requests
 * throughout the application.
 *
 * @constant
 * @type {Express}
 * @see https://expressjs.com/
 */
const app: Express = express();

app.use(express.json());
// app.use(express.urlencoded({ extended: true }));

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (Postman, mobile apps, etc.)
    if (!origin) return callback(null, true);

    try {
      const url = new URL(origin);
      const hostname = url.hostname;

      // Allow root domain
      const isRoot = hostname === 'williamscourthotel.com';
      // Allow any subdomain of wiventory.com
      const isSubdomain = hostname.endsWith('.williamscourthotel.com');
      // Allow local testing
      const isLocal = hostname.endsWith('.localhost');

      if (isRoot || isSubdomain || isLocal) {
        return callback(null, true);
      }

      return callback(new Error('Not allowed by CORS'));
    } catch (err) {
      return callback(new Error('Invalid origin'));
    }
  },
  credentials: true,
}));

app.use('/api/v2/auth', authRoutes);
app.use('/api/v2/users', userRoutes);
app.use('/api/v2/guests', guestRoutes);
app.use('/api/v2/hotels', hotelRoutes);
app.use('/api/v2/services', serviceRoutes);
app.use('/api/v2/orders', orderRoutes);
app.use('/api/v2/rooms', roomRoutes);
app.use('/api/v2/sync', syncRoutes);
app.use('/api/v2/bills', billRoutes);
app.use('/api/v2/bookings', bookingRoutes);
app.use('/api/v2/requests', staffReqRoutes);
app.use('/api/v2/payrolls', payrollRoutes);
app.use('/api/v2/expenditures', expenditureRoutes );
app.use('/api/v2/sales',saleRoutes);
app.use('/api/v2/vendors', vendorRoutes);
app.use("/api/v2/payment", paymentRoutes);
app.use("/api/v2/maintenances", maintenanceRoutes);
app.use('/api/v2/ping', pingRoutes);


// 404 handler
app.use((req: Request, res: Response) => {
  res.status(404).json({
    statusCode: 404,
    error: 'The requested URL was not found on this server.'
  });
});


app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  if (err instanceof HttpError) {
    return res.status(err.status).json({
      statusCode: err.status,
      error: err.message
    });
  }

  console.error(err); // log unexpected errors
  res.status(500).json({
    statusCode: 500,
    error: `Internal Server Error: ${err.message}`
  });
});

export default app;