import { HttpErrorResponse, HttpHeaders, HttpResponse, type HttpHandlerFn } from '@angular/common/http';
import { type IncomingHttpHeaders, request } from 'node:http';
import { Observable } from 'rxjs';

/** Converts Node response headers to Angular headers, retaining repeated header values. */
function toResponseHeaders(headers: IncomingHttpHeaders): HttpHeaders {
  return new HttpHeaders(Object.fromEntries(Object.entries(headers).map(([key, value]) => [key, value ?? ''])));
}

/** Sends an approved SSR session request through the server's Unix socket without following redirects. */
export function createSsrSocketRequest(socketPath: string): HttpHandlerFn {
  return (outgoing) =>
    new Observable((subscriber) => {
      const headers: Record<string, string> = {};
      outgoing.headers.keys().forEach((name) => {
        headers[name] = outgoing.headers.get(name)!;
      });
      const url = new URL(outgoing.urlWithParams);
      const call = request({ socketPath, method: 'GET', path: url.pathname + url.search, headers }, (response) => {
        let text = '';
        response.setEncoding('utf8');
        response.on('data', (chunk: string) => {
          text += chunk;
        });
        response.on('error', (error) => subscriber.error(new HttpErrorResponse({ error, status: 0 })));
        response.on('end', () => {
          const responseHeaders = toResponseHeaders(response.headers);
          const status = response.statusCode ?? 0;
          const options = { status, headers: responseHeaders, url: outgoing.url };
          let body: unknown = text;
          try {
            if (outgoing.responseType === 'json') body = text ? JSON.parse(text) : null;
          } catch (error) {
            subscriber.error(new HttpErrorResponse({ ...options, error }));
            return;
          }
          if (status >= 200 && status < 300) {
            subscriber.next(new HttpResponse({ ...options, body }));
            subscriber.complete();
          } else {
            subscriber.error(new HttpErrorResponse({ ...options, error: body }));
          }
        });
      });
      call.on('error', (error) => subscriber.error(new HttpErrorResponse({ error, status: 0 })));
      call.setTimeout(30000, () => call.destroy(new Error('Local SSR request timed out')));
      call.end();
      return () => {
        call.destroy();
      };
    });
}
