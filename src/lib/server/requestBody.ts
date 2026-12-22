/** The biggest body a page or endpoint open to everyone reads, in bytes. The longest real one is the login form's */
const maxPublicBodyBytes = 4096;

/** Whether a request's body is over the public limit, or its size isn't given, as in a chunked request */
export function isBodyTooLarge(request: Request): boolean {
  if (request.body === null) return false;

  const contentLength = request.headers.get("content-length");
  return contentLength === null || Number(contentLength) > maxPublicBodyBytes;
}
