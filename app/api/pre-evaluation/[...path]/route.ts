import { handleStandaloneEvent } from '@/lib/crm/standalone-checkout';
import { readRequestBody as read } from '@/lib/application-core/request-body';
import { handleLegacyPaymentEvent } from '@/lib/customer-status/legacy-checkout';
import { applicationUnavailableResponse } from '@/lib/application-release';
import { preEvaluationInput } from '@/lib/application/preevaluation';
import {formalCore} from '@/lib/application-core/formal-store';
import { compact, compactFileRecords } from '../../../../lib/application-core/compact-files';
import { workflowRows } from "../../../../lib/application-core/converged-store";
import { NextResponse, after } from "next/server";
import { z } from "zod";
import { table, db } from "@/lib/preeval/db";
import { preEvaluationWebhookSecret, preEvaluationPaymentTag } from '@/lib/preeval/payment-mode';
import { configuration, required } from "@/lib/preeval/config";
import { AppError, resultPath, locales, MAX_FILE_BYTES } from "@/lib/preeval/domain";
import {
  authorize,
  session,
  sameOrigin,
  limit,
  hash,
} from "@/lib/preeval/auth";
import {
  applicationEmail,
  deliverApplicationEmails,
} from "@/lib/preeval/email";
import {
  submit,
  application,
  addFile,
  staffAction,
} from "@/lib/preeval/service";
import {
  checkout,
  reconcile,
  handleStripeEvent,
  stripeClient,
  cancelApplication,
} from "@/lib/preeval/payments";
import { flushFormalEmails } from '@/lib/evaluation-application/email';
import { handleStripeEvent as handleFormalEvent } from '@/lib/evaluation-application/payments';
import { abandonUpload, unfinishedUploads } from "@/lib/preeval/upload-recovery";
import { completeUploads, retryAnalysis } from "@/lib/preeval/ai-jobs";
import { scheduleAI } from "@/lib/preeval/ai-scheduler";
import { coreRuntimeEnabled, isCoreApplication, coreAdminApplications } from "@/lib/application-core/runtime";
import { coreTable } from "@/lib/application-core/connection";
import { requireStaffApplication } from "@/lib/staff/session";
import { preEvaluationZelle, reviewPreEvaluationZelle } from "@/lib/application-core/pre-evaluation-zelle";
import { staffPreviewResponse } from "@/lib/crm/document-preview";
import { isTechStaff, requireTechStaff } from "@/lib/crm/test-access";
import { coreSupportingFile, downloadCoreFile } from "@/lib/application-core/documents";
import { downloadFile } from "@/lib/preeval/dropbox";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";
const response = (value: unknown, status = 200) =>
  NextResponse.json(value, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "Referrer-Policy": "no-referrer",
    },
  });
const uuid = (id: string) => {
  if (!z.uuid().safeParse(id).success) throw new AppError("not_found", 404);
  return id;
};
async function handler(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const unavailable = applicationUnavailableResponse(); if (unavailable) return unavailable;

  try {
    configuration();
    const { path } = await params,
      endpoint = path.join("/"),
      isPost = request.method === "POST";
    if (isPost && endpoint !== "stripe-webhook") sameOrigin(request);
    if (endpoint === "stripe-webhook" && isPost) {
      const raw = await read(request, 1024 * 1024),
        signature = request.headers.get("stripe-signature");
      if (!signature) throw new AppError("invalid_signature");
      let event;
      try {
        event = stripeClient("pre-evaluation").webhooks.constructEvent(
          raw,
          signature,
          preEvaluationWebhookSecret(),
        );
      } catch {
        throw new AppError("invalid_signature");
      }
      if (event.account && formalCore() && event.account !== required('APPLICATION_CORE_PROVIDER_ACCOUNT'))
        throw new AppError('invalid_payment');
      if (await handleStandaloneEvent(event, 'main') || await handleLegacyPaymentEvent(event, 'main')) return response({received:true});
      await handleStripeEvent(event);
      // The signed endpoint dispatches events for both application services.
      if (formalCore() || (!configuration().production && !configuration().cloudPreview)) {
        await handleFormalEvent(event);
        after(flushFormalEmails);
      }
      if (event.type.startsWith("checkout.session.")) {
        const metadata = (event.data.object as { metadata?: Record<string, string> }).metadata;
        if (metadata?.pilot === preEvaluationPaymentTag() && z.uuid().safeParse(metadata.applicationId).success)
          after(() => deliverApplicationEmails(metadata.applicationId));
      }
      return response({ received: true });
    }
    const isFileUpload =
      path[0] === "applications" && path[2] === "files" && isPost;
    let body: Record<string, any> = {};
    if (isPost && !isFileUpload) {
      try {
        body = JSON.parse((await read(request)).toString());
      } catch (e) {
        if (e instanceof AppError) throw e;
        throw new AppError("invalid_request");
      }
      if (!body || Array.isArray(body) || typeof body !== "object")
        throw new AppError("invalid_request");
    }
    if (endpoint === "applications" && isPost) {
      if (!compact()) throw new AppError("legacy_customer_access_retired", 410);
      await limit("submissions", 30, 3600);
      const result = await submit('data' in body ? preEvaluationInput(body) : body);
      const res = response(
        {
          id: result.app.id,
          url: resultPath(result.app.locale, result.app.id),
        },
        201,
      );
      await scheduleAI(result.app.id);
      after(() => deliverApplicationEmails(result.app.id));
      return res;
    }
    if (endpoint === "access/request" && isPost) {
      await limit("access:global", 30, 600);
      if (
        typeof body.applicationId === "string" &&
        z.uuid().safeParse(body.applicationId).success
      ) {
        await limit("access:" + body.applicationId, 3, 600);
        const [app] =
          await workflowRows(db(), body.applicationId, false);
        if (app) {
          await applicationEmail(app, "access");
          after(() => deliverApplicationEmails(app.id));
        }
      }
      return response({ ok: true });
    }
    if (["access/consume", "logout"].includes(endpoint) && isPost) {
      throw new AppError("legacy_customer_access_retired", 410);
    }
    if (endpoint === "admin/applications" && !isPost) {
      const current = await authorize();
      const url = new URL(request.url),
        search = (url.searchParams.get("q") || "").slice(0, 100),
        status = url.searchParams.get("status") || "all";
      const page = Math.max(
        1,
        Math.min(10000, Number(url.searchParams.get("page")) || 1),
      );
      const rows = coreRuntimeEnabled() ? await coreAdminApplications(search,status,page,current) :
        await db()`select a.id,a.first_name,a.last_name,a.email,a.status,a.payment_status,a.ai_status,a.created_at,a.updated_at,e.school_name,e.degree_obtained,
        (select count(*)::int from ${table("preeval.files")} f where f.application_id=a.id and f.state='ready') file_count,
        (select count(*)::int from ${table("preeval.emails")} m where m.application_id=a.id and m.state='failed') email_failures,
        count(*) over()::int total
        from ${table("preeval.applications")} a join ${table("preeval.educations")} e on e.application_id=a.id
        where (${!current.offices} or (a.office=any(${current.offices || []}::text[]) or (a.office is null and ${Boolean(current.include_unassigned)})))
        and (${status}='all' or a.status=${status} or a.payment_status=${status} or a.ai_status=${status})
        and (a.first_name||' '||a.last_name||' '||a.email||' '||a.id::text||' '||e.school_name) ilike ${"%" + search + "%"}
        order by a.created_at desc limit 20 offset ${(page - 1) * 20}`;
      return response({ rows, total: rows[0]?.total || 0, page });
    }
    if (path[0] === "applications" && path[1]) {
      const id = uuid(path[1]);
      if (!isPost && path.length === 5 && path[2] === "admin" && path[3] === "documents") {
        await requireStaffApplication("preeval", id);
        const fileId = uuid(path[4]);
        const sql = db();
        if (compact()) {
          const [file] = await sql`select d.storage_location,d.storage_file_id from ${coreTable(sql, 'aet_documents')} d
            join ${coreTable(sql, 'aet_core_applications')} a on a.id=d.application_id
            where a.primary_service='pre-evaluation' and a.id=${id} and d.id=${fileId}
              and d.access_scope='customer_input' and d.upload_state='ready'`;
          if (!file?.storage_file_id) throw new AppError("not_found", 404);
          return await staffPreviewResponse(request, file, true);
        }
        const [file] = await sql`select dropbox_path from ${table("preeval.files")}
          where application_id=${id} and id=${fileId} and state='ready'`;
        if (!file) throw new AppError("not_found", 404);
        const core = await isCoreApplication(id);
        const storedFile = core ? await coreSupportingFile(id, fileId) : file;
        return await staffPreviewResponse(request, storedFile, core);
      }
      const current = await authorize(id);
      if (path.length === 2 && !isPost) {
        const app = await application(id, current.role === "admin");
        if (current.role === "admin") {
          app.payment_verification_enabled = isTechStaff(current.email) && app.payment_verification_enabled === true;
        }
        if (['queued', 'running'].includes(app.ai_status)) await scheduleAI(id);
        after(() => deliverApplicationEmails(id));
        return response(app);
      }
      if (path[2] === "upload-recovery") {
        if (isPost) return response(await abandonUpload(id, body, current.email));
        return response(await unfinishedUploads(id));
      }
      if (path[2] === "uploads-complete" && isPost) {
        if (body.withoutDocuments === true) await completeUploads(id, true);
        else await completeUploads(id);
        await scheduleAI(id); return response({ ok: true });
      }
      if (path[2] === "retry-ai" && isPost) {
        await limit("ai-retry:" + id, 3, 600);
        await retryAnalysis(id); await scheduleAI(id); return response({ ok: true });
      }
      if (path.length === 4 && path[2] === "admin" && path[3] === "zelle" && isPost) {
        const staff = await requireStaffApplication("preeval", id);
        const result = await reviewPreEvaluationZelle(id, body, staff);
        after(() => deliverApplicationEmails(id));
        return response(result);
      }
      if (path.length === 3 && path[2] === "zelle" && isPost) {
        await limit("preeval-zelle:" + id, 15, 600);
        return response(await preEvaluationZelle(id, body));
      }
      if (path[2] === "checkout" && isPost) {
        await limit("checkout:" + id, 10, 600);
        const language = z.enum(locales).optional().safeParse(body.locale);
        if (!language.success) throw new AppError("invalid_request");
        return response({ url: await checkout(id, language.data) });
      }
      const verify = path.length === 4 && path[2] === "admin" && path[3] === "reconcile";
      if (isPost && (verify || (path.length === 3 && path[2] === "reconcile"))) {
        if (verify || current.role === "admin") requireTechStaff(current.role === "admin" ? current.email : null);
        await limit("reconcile:" + id, 20, 600);
        await reconcile(id, current.role === "admin" ? "crm" : "customer");
        after(() => deliverApplicationEmails(id));
        return response({ ok: true });
      }
      if (path[2] === "cancel" && isPost) {
        await cancelApplication(id, current.email);
        return response({ ok: true });
      }
      if (path[2] === "files" && isPost) {
        await limit("files:" + id, 15, 600);
        const raw = await read(request, MAX_FILE_BYTES + 65536);
        const form = await new Response(new Uint8Array(raw), {
          headers: {
            "Content-Type": request.headers.get("content-type") || "",
          },
        }).formData();
        const file = form.get("file");
        if (!(file instanceof File)) throw new AppError("invalid_file");
        await addFile(id, file, current.email);
        return response({ ok: true });
      }
      if (path[2] === "staff" && isPost) {
        await authorize();
        await staffAction(id, body, current.email);
        if (body.action === "retry_ai") await scheduleAI(id);
        after(() => deliverApplicationEmails(id));
        return response({ ok: true });
      }
    }
    if (path[0] === "files" && path[1] && !isPost) {
      const id = uuid(path[1]);
      const [file] =
        compact()?await db()`select * from (${compactFileRecords(db())}) f where id=${id} and state='ready'`:await db()`select * from ${table("preeval.files")} where id=${id} and state='ready'`;
      if (!file) throw new AppError("not_found", 404);
      // A bare file UUID must not become another unscoped customer capability.
      if(compact()){
        const requested=new URL(request.url).searchParams.get('applicationId');
        const staff=await session();
        if(!staff && requested!==file.application_id)throw new AppError('access_denied',403);
      }
      await authorize(file.application_id);
      const content = await isCoreApplication(file.application_id) ? await downloadCoreFile(file.application_id,file.id) : await downloadFile(file.dropbox_path);
      return new NextResponse(new Uint8Array(content), {
        headers: {
          "Content-Type": file.mime_type,
          "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
          "X-Robots-Tag": "noindex",
        },
      });
    }
    throw new AppError("not_found", 404);
  } catch (error) {
    if (error instanceof AppError)
      return response({ error: error.code }, error.status);
    console.error(
      "[pre-evaluation]",
      error instanceof Error ? error.name : "Unexpected error",
    );
    return response({ error: "service_unavailable" }, 503);
  }
}
export const GET = handler;
export const POST = handler;
