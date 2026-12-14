/** @type {import("next").NextConfig} */
module.exports = {
  // Load PDF.js and its native canvas bindings with the Node runtime.
  serverExternalPackages: ["pdf-parse"],
};
