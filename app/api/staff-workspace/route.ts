import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { authorize } from '@/lib/preeval/auth';
import { AppError } from '@/lib/preeval/domain';
import { workspaceBatch, workspaceSnapshot } from '@/lib/crm/workspace-server';
import { workspaceCsv } from '@/lib/crm/contracts';
import { productionMode } from '@/lib/preeval/production';
import { statusAccess } from '@/lib/crm/status-server';
import { liveEnabled } from '@/lib/crm/live-db';
import { liveBatch, liveSnapshot } from '@/lib/crm/live-server';
import { requireIntakePreview } from '@/lib/application/intake-server';
import { requireStaff } from '@/lib/staff/session';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow' };
export async function GET(request: Request) {
  try {
    const production = productionMode();
    const staff = production || liveEnabled() ? await requireStaff() : await authorize();
    const query = Object.fromEntries(new URL(request.url).searchParams);
    const preview=query.source==='preview';delete query.source;if(preview)requireIntakePreview();
    const live = !production && liveEnabled() && !preview;
    if (query.mode === 'scroll') {
      delete query.mode;
      const [batch, access] = await Promise.all([live ? liveBatch(query, staff as Awaited<ReturnType<typeof requireStaff>>)
        : workspaceBatch(query, staff, production && !preview),
        query.after ? undefined : statusAccess(production, live, preview)]);
      return NextResponse.json({ ...batch, statusAccess: access },{headers});
    }
    const result = live ? await liveSnapshot(query, staff as Awaited<ReturnType<typeof requireStaff>>) : await workspaceSnapshot(query, staff, production && !preview);
    if (query.export === 'csv') return new Response(workspaceCsv(result.rows), { headers: { ...headers,'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="aet-applications.csv"','X-Content-Type-Options':'nosniff' } });
    return NextResponse.json(result,{headers});
  } catch(error) {
    const status = error instanceof AppError ? error.status : error instanceof ZodError ? 400 : 503;
    return NextResponse.json({error:error instanceof AppError ? error.code : status===400 ? 'invalid_request' : 'service_unavailable'},{status,headers});
  }
}
