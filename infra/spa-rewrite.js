// CloudFront Function: anything that isn't a file is a client-side route.
function handler(event) {
  var request = event.request;
  var lastSegment = request.uri.split('/').pop();
  if (!request.uri.startsWith('/assets/') && !lastSegment.includes('.')) {
    request.uri = '/index.html';
  }
  return request;
}
