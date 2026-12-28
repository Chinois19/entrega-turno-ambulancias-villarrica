/**
 * Cloudflare Pages Function — Same-Origin Signature Image Proxy
 * Securely proxies signature PNG images from this project's Firebase Storage bucket
 * so jsPDF can embed historical & new signatures into Accreditation PDFs without CORS blocks.
 */
const ALLOWED_PREFIX = 'https://firebasestorage.googleapis.com/v0/b/ambulancias-villarrica.';

export async function onRequestGet(context) {
  const reqUrl = new URL(context.request.url);
  const targetUrl = reqUrl.searchParams.get('url');

  if (!targetUrl || !targetUrl.startsWith(ALLOWED_PREFIX)) {
    return new Response('URL de firma no permitida', { status: 400 });
  }

  try {
    const upstream = await fetch(targetUrl);
    if (!upstream.ok) {
      return new Response('Firma no encontrada en almacenamiento', { status: upstream.status });
    }

    const body = await upstream.arrayBuffer();
    const contentType = upstream.headers.get('content-type') || 'image/png';

    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch (err) {
    return new Response('Error al obtener firma', { status: 502 });
  }
}
