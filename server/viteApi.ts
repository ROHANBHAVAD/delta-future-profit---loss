import type { Plugin } from "vite";
import productsHandler from "../api/products";
import tickerHandler from "../api/ticker/[symbol]";
import type { ApiRequest, ApiResponse } from "./http";

type ApiHandler = (request: ApiRequest, response: ApiResponse) => Promise<unknown>;

export function deltaDevApi(): Plugin {
  return {
    name: "delta-dev-api",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (!request.url) return next();

        const path = request.url.split("?")[0];
        let handler: ApiHandler | undefined;
        const apiRequest: ApiRequest = { method: request.method, query: {} };

        if (path === "/api/products") {
          handler = productsHandler;
        } else {
          const tickerMatch = /^\/api\/ticker\/([A-Z0-9%_-]{1,120})$/.exec(path);
          if (tickerMatch) {
            try {
              apiRequest.query.symbol = decodeURIComponent(tickerMatch[1]);
            } catch (error) {
              return next(error);
            }
            handler = tickerHandler;
          }
        }

        if (!handler) return next();

        const apiResponse: ApiResponse = {
          setHeader(name, value) {
            response.setHeader(name, value);
          },
          status(code) {
            response.statusCode = code;
            return apiResponse;
          },
          json(body) {
            if (!response.headersSent) {
              response.setHeader("Content-Type", "application/json; charset=utf-8");
            }
            response.end(JSON.stringify(body));
            return apiResponse;
          }
        };

        void handler(apiRequest, apiResponse).catch(next);
      });
    }
  };
}
