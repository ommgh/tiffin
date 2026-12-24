// The app shares pure code (game sims and views, stud rules, API types) with the Next.js app one
// level up: "@/..." is ../src and "~/..." is ./src, as in tsconfig.json.
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
const shared = path.resolve(__dirname, "../src");

config.watchFolders = [...(config.watchFolders ?? []), shared];

const fromHere = path.join(__dirname, "package.json");
config.resolver.resolveRequest = (context, name, platform) => {
  // Shared files take their packages (react, pixi.js, gsap) from this app's node_modules, never the
  // web app's, so there is one React and EAS doesn't need the web app installed.
  const bare = !name.startsWith(".") && !name.startsWith("/") && !name.startsWith("@/") && !name.startsWith("~/");
  if (bare && context.originModulePath.startsWith(shared + path.sep)) {
    return context.resolveRequest({ ...context, originModulePath: fromHere }, name, platform);
  }
  return context.resolveRequest(context, name, platform);
};

module.exports = config;
