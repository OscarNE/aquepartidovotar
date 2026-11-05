import { canonicalRedirectCode } from './canonical-redirect'

// The site's clean addresses (/metodologia/, /temas/vivienda/), on CloudFront: the bucket
// has each page as <folder>/index.html and, behind CloudFront, answers only exact keys
// (defaultRootObject covers the root alone). A CloudFront Function on viewer requests:
// - /folder/ is served as /folder/index.html (a rewrite, the address stays clean);
// - /folder/index.html and /folder (no file extension) are sent, 301, to /folder/, so each
//   page has one address (as its canonical) and relative paths resolve from its folder;
// - anything with an extension (/assets/…, /data/….json) goes through untouched.
// The query string is kept on redirects (?final, ?debug…). ES5 + cloudfront-js-2.0.
export const CLEAN_URLS_CODE = `
function search(query) {
  var parts = []
  for (var key in query) {
    var entry = query[key]
    var values = entry.multiValue ? entry.multiValue.map(function (each) { return each.value }) : [entry.value]
    values.forEach(function (value) { parts.push(value === '' ? key : key + '=' + value) })
  }
  return parts.length ? '?' + parts.join('&') : ''
}
function moved(to, request) {
  return { statusCode: 301, statusDescription: 'Moved Permanently', headers: { location: { value: to + search(request.querystring) } } }
}
function handler(event) {
  var request = event.request
  var uri = request.uri
  if (uri.endsWith('/index.html')) return moved(uri.slice(0, -'index.html'.length), request)
  if (uri.endsWith('/')) {
    request.uri = uri + 'index.html'
    return request
  }
  if (uri.split('/').pop().indexOf('.') === -1) return moved(uri + '/', request)
  return request
}
`

// CloudFront allows only one function per viewer-request event. Redirect the host
// before rewriting the URI, so www redirects never expose S3's index.html keys.
export function viewerRequestCode(domainName?: string): string {
  if (!domainName) return CLEAN_URLS_CODE
  return `var canonicalRedirect = (${canonicalRedirectCode(domainName)});
var cleanUrls = (function () {
${CLEAN_URLS_CODE}
return handler;
})();
function handler(event) {
  var result = canonicalRedirect(event);
  if (result.statusCode) return result;
  return cleanUrls(event);
}`
}
