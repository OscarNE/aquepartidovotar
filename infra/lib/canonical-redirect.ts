// CloudFront provides query strings as a map, including repeated values.
// Keep their existing URL encoding when reconstructing the redirect URL.
export function canonicalRedirectCode(domainName: string): string {
  return `function handler(event) {
  var request = event.request;
  if (request.headers.host.value !== ${JSON.stringify(`www.${domainName}`)}) return request;
  var parts = [];
  Object.keys(request.querystring).forEach(function (key) {
    var entry = request.querystring[key];
    var values = entry.multiValue || [entry];
    values.forEach(function (item) { parts.push(key + '=' + item.value); });
  });
  return {
    statusCode: 301,
    statusDescription: 'Moved Permanently',
    headers: { location: { value: ${JSON.stringify(`https://${domainName}`)} + request.uri +
      (parts.length ? '?' + parts.join('&') : '') } }
  };
}`
}
