// Compiles the JSX of the Solid bench (`/spike/solid`, MAR-788) and of `registry/solid`, with the
// compiler Solid's own Vite plugin uses. It leaves the types, which Turbopack strips.
const { transform } = require("@solidjs/compiler");

/** @this {{ resourcePath: string }} */
module.exports = function solidLoader(source) {
  // Always for the browser: the bench only renders there.
  return transform(source, { filename: this.resourcePath, generate: "dom" }).code;
};
