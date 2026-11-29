import http from "node:http";
import { pathToFileURL } from "node:url";
import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@apollo/server/express4";
import { ApolloServerPluginDrainHttpServer } from "@apollo/server/plugin/drainHttpServer";
import cors, { CorsOptions } from "cors";
import express, { Express } from "express";
import rateLimit from "express-rate-limit";
import {
  connectDatabase,
  disconnectDatabase,
  prisma,
} from "./config/database.js";
import { env } from "./config/env.js";
import { createContext, GraphQLContext } from "./graphql/context.js";
import { resolvers } from "./graphql/resolvers.js";
import { typeDefs } from "./graphql/schema.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { ReleaseRepository } from "./services/release.service.js";
import { AppError } from "./utils/errors.js";

export interface CreateAppOptions {
  db?: ReleaseRepository;
  enableRateLimit?: boolean;
}

export interface AppInstance {
  app: Express;
  httpServer: http.Server;
  apolloServer: ApolloServer<GraphQLContext>;
}

export async function createApp(
  options: CreateAppOptions = {},
): Promise<AppInstance> {
  const db = options.db ?? prisma;
  const enableRateLimit = options.enableRateLimit ?? env.nodeEnv !== "test";

  const app = express();
  const httpServer = http.createServer(app);

  app.set("trust proxy", 1);

  const apolloServer = new ApolloServer<GraphQLContext>({
    typeDefs,
    resolvers,
    plugins: [ApolloServerPluginDrainHttpServer({ httpServer })],
    includeStacktraceInErrorResponses: env.nodeEnv !== "production",
    formatError: (formattedError) => {
      if (env.nodeEnv === "production") {
        const { extensions, message, locations, path } = formattedError;
        const safeExtensions = extensions
          ? {
              code: extensions.code ?? "INTERNAL_SERVER_ERROR",
              ...(extensions.details ? { details: extensions.details } : {}),
            }
          : { code: "INTERNAL_SERVER_ERROR" };

        return {
          message,
          ...(locations ? { locations } : {}),
          ...(path ? { path } : {}),
          extensions: safeExtensions,
        };
      }
      return formattedError;
    },
  });

  await apolloServer.start();

  const allowedOrigins = Array.from(
    new Set(["http://localhost:5173", ...env.corsOrigins]),
  );

  const corsOptions: CorsOptions = {
    origin: (origin, callback) => {
      // Allow server-to-server requests, curl, and health probes with no Origin header
      if (!origin) {
        callback(null, true);
        return;
      }

      const normalizedOrigin = origin.replace(/\/+$/, "");
      if (allowedOrigins.includes(normalizedOrigin)) {
        callback(null, true);
        return;
      }

      callback(
        new AppError(
          "BAD_USER_INPUT",
          `Origin "${origin}" is not allowed by CORS policy.`,
          403,
        ),
      );
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
    optionsSuccessStatus: 204,
  };

  // Register CORS and preflight handling BEFORE GraphQL routes and rate limiting
  app.use(cors(corsOptions));
  app.options("*", cors(corsOptions));

  app.use(express.json({ limit: "1mb" }));

  // Lightweight liveness probe for container & Render platform health checks
  app.get("/health", (_req, res) => {
    res.status(200).json({ status: "ReleaseCheck API is running" });
  });

  if (enableRateLimit) {
    const graphqlLimiter = rateLimit({
      windowMs: env.rateLimitWindowMs,
      max: env.rateLimitMaxRequests,
      standardHeaders: true,
      legacyHeaders: false,
      skip: (req) => req.method === "OPTIONS",
      message: {
        errors: [
          {
            message: "Too many requests. Please slow down and try again.",
            extensions: { code: "RATE_LIMITED" },
          },
        ],
      },
    });
    app.use("/graphql", graphqlLimiter);
  }

  app.use(
    "/graphql",
    expressMiddleware(apolloServer, {
      context: async () => createContext(db),
    }),
  );

  app.use(errorHandler);

  return { app, httpServer, apolloServer };
}

async function startServer(): Promise<void> {
  await connectDatabase();
  const { httpServer, apolloServer } = await createApp();

  await new Promise<void>((resolve) => {
    httpServer.listen(env.port, "0.0.0.0", () => {
      console.log(
        `ReleaseCheck GraphQL server ready at http://0.0.0.0:${env.port}/graphql`,
      );
      resolve();
    });
  });

  const shutdown = async (signal: string) => {
    console.log(`Received ${signal}. Shutting down gracefully...`);
    await apolloServer.stop();
    await new Promise<void>((resolve, reject) => {
      httpServer.close((err) => (err ? reject(err) : resolve()));
    });
    await disconnectDatabase();
    process.exit(0);
  };

  process.on("SIGINT", () => {
    void shutdown("SIGINT");
  });
  process.on("SIGTERM", () => {
    void shutdown("SIGTERM");
  });
}

const isEntryPoint =
  typeof process.argv[1] === "string" &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntryPoint) {
  startServer().catch(async (error) => {
    console.error("Failed to start ReleaseCheck server:", error);
    await disconnectDatabase().catch(() => undefined);
    process.exit(1);
  });
}
