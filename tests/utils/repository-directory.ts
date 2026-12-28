import { fileURLToPath } from "node:url";

export const REPOSITORY_DIRECTORY = fileURLToPath(
  new URL("../../", import.meta.url),
);
