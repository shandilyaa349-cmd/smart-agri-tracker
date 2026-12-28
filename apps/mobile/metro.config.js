const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');
const sharedPackages = [
  path.resolve(workspaceRoot, 'packages/ui-tokens'),
  path.resolve(workspaceRoot, 'packages/api-client'),
];

const config = getDefaultConfig(projectRoot);

// Watch sibling shared packages so Metro resolves file: dependencies cleanly.
config.watchFolders = [...(config.watchFolders || []), ...sharedPackages];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
];
config.resolver.unstable_enableSymlinks = true;

module.exports = config;
