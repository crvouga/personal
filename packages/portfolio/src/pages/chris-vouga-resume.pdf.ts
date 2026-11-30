import { renderResumePdf } from '../resume';

export const GET = async (): Promise<Response> =>
  new Response(Buffer.from(await renderResumePdf()), {
    headers: { 'content-type': 'application/pdf' },
  });
