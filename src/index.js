'use strict';

// Forge function entry points — handler names must match manifest.yml
// (`function.handler: index.<name>`).
const {
  auditPageHandler,
  listStalePagesHandler,
  checkClaimSourcesHandler,
} = require('./handlers');

exports.auditPage = auditPageHandler;
exports.listStalePages = listStalePagesHandler;
exports.checkClaimSources = checkClaimSourcesHandler;
