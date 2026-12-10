import express, { Application, Request, Response, NextFunction } from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import { connectDB } from './DB/connection.js';
import indexRouter from './Modules/index.routes.js';
import { seedDatabaseIfEmpty } from './seedDatabase.js';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';

dotenv.config();

const app: Application = express();

interface AppError extends Error {
  statusCode?: number;
}

const allowedOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (
        allowedOrigins.length === 0 ||
        allowedOrigins.includes(origin) ||
        /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin) ||
        /^http:\/\/localhost:\d+$/i.test(origin)
      ) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static("uploads"));


app.set('trust proxy', 1);

const limiter = {
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 500,
  message: "Too much requests try again later",
  standardHeaders: "draft-7" as const,
  legacyHeaders: false,
  validate: { trustProxy: false }
};

app.use(rateLimit(limiter));
app.use(helmet());
app.use(morgan('dev'));



app.use('/uploads', express.static('uploads'));

app.use(async (req: Request, res: Response, next: NextFunction) => {
  if (req.path === '/' || req.path === '/favicon.ico') {
    return next();
  }
  try {
    await connectDB();
    next();
  } catch (error) {
    res.status(503).json({
      success: false,
      message: `Database connection failed: ${(error as Error).message}`,
    });
  }
});

app.use('/', indexRouter);

app.use('*', (req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
  });
});

app.use((err: AppError, req: Request, res: Response, next: NextFunction) => {
  console.error(err.stack);
  res.status(err.statusCode || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

export default app;

// const startServer = async (): Promise<void> => {
//   try {
//     await connectDB();
//     await seedDatabaseIfEmpty();

//     app.listen(PORT, () => {
//       console.log(`Server is running on port ${PORT}`);
//       console.log(`http://localhost:${PORT}`);
//     });
//   } catch (error) {
//     console.error('Server startup failed:', error);
//     process.exit(1);
//   }
// };

// startServer();
