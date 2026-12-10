/**
 * cache/cache.js — In-memory cache with 30-min TTL
 */
const NodeCache = require('node-cache');
const cache = new NodeCache({ stdTTL: 1800, checkperiod: 300 });

module.exports = {
  get:   (key)        => cache.get(key),
  set:   (key, val, ttl) => cache.set(key, val, ttl || 1800),
  del:   (key)        => cache.del(key),
  clear: ()           => cache.flushAll(),
  keys:  ()           => cache.keys(),
};
