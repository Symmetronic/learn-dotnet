export const VERSION = String.raw`\d+\.\d+\.\d+(?:-[\da-z-]+(?:\.[\da-z-]+)*)?(?:\+[\da-z-]+(?:\.[\da-z-]+)*)?`;

export const EXACT_VERSION = new RegExp(`^${VERSION}$`, "iu");
