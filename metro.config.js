// Keeps data with unconfirmed redistribution rights out of the app bundle.
// Files in src/data/restricted/ are swapped for an empty stub unless the build sets
//   BATEEKH_INCLUDE_RESTRICTED_DATA=1
// (for local development, or once the rights holder has given permission; see docs/SOURCES.md).
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// Bateekh Dash ships as one offline web page (assets/dash/dash.html).
config.resolver.assetExts.push('html');
const include = process.env.BATEEKH_INCLUDE_RESTRICTED_DATA === '1';
const stub = path.resolve(__dirname, 'src/data/restricted-stub.json');
const upstream = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const res = upstream ? upstream(context, moduleName, platform) : context.resolveRequest(context, moduleName, platform);
  if (!include && res && res.type === 'sourceFile' && res.filePath.includes(`${path.sep}data${path.sep}restricted${path.sep}`)) {
    return { type: 'sourceFile', filePath: stub };
  }
  return res;
};

module.exports = config;
