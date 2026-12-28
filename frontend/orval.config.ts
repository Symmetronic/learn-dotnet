import { defineConfig } from "orval";

const OPENAPI_DESCRIPTION = "../backend/openapi/openapi.json";

export default defineConfig({
  client: {
    input: OPENAPI_DESCRIPTION,
    output: {
      target: "src/api/generated/client.ts",
      schemas: "src/api/generated/models",
      client: "react-query",
      httpClient: "fetch",
      clean: true,
    },
  },
  schemas: {
    input: OPENAPI_DESCRIPTION,
    output: {
      target: "src/api/generated/schemas/schemas.ts",
      client: "zod",
      clean: true,
    },
  },
});
