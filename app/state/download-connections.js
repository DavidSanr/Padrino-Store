// How a transfer is opened: a debrid service's own CDN counts connections per account and sheds
// the rest, so those links take fewer, larger ranges than the hosts they replaced. The check is by
// domain as well as by the flag, since a resumed job's options outlive the run that made them.
import { webURL } from './download-sources.js';

  // TorBox's CDN answers HTTP 429 with a five-minute Retry-After after about 550 to 780 requests, so
  // it gets few large ranges; Real-Debrid's and Premiumize's nodes take the same connection budget.
  var SERVICE_HOSTS = ["tb-cdn.io", "tb-cdn.st", "tb-cdn.cx", "tb-cdn.earth", "torbox.app", "real-debrid.com", "premiumize.me"];
  // A new download's range size; a resumed one keeps the size its checkpoint was written with.
  var RANGE_BYTES = 4 * 1024 * 1024;
  var SERVICE_RANGE_BYTES = 128 * 1024 * 1024;

  function onServiceHost(options) {
    try {
      const { host } = webURL(options?.url);
      return SERVICE_HOSTS.some((domain) => host === domain || host.endsWith(`.${domain}`));
    } catch {
      return false;
    }
  }

  var served = (options, viaTorbox) => viaTorbox === true || onServiceHost(options);

  function connectionsForJob(options, viaTorbox = false) {
    return served(options, viaTorbox) ? 16 : 64;
  }

  function freshRangeBytes(options, viaTorbox = false) {
    return served(options, viaTorbox) ? SERVICE_RANGE_BYTES : RANGE_BYTES;
  }

export { connectionsForJob, freshRangeBytes, onServiceHost, RANGE_BYTES, SERVICE_RANGE_BYTES };
