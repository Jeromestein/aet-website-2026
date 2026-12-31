# Ava AI Platform

Ava is AET’s assistant identity. **Ask Ava** opens **Ava Customer Service**
on public pages. Each specialty has its own instructions, sources, tools,
permissions and quality checks. A task selects a specialty through its entry
point. A visitor cannot switch to a staff role by asking in chat.

## Responsibilities

| Specialty | Work and evidence | Boundary | Quality checks |
| --- | --- | --- | --- |
| Customer Service | Explain public services and pricing, clarify purpose, offer an application or office contact | Anonymous, read-only, up to three turns | Service fit, fees and timing, next action, language, safety and latency |
| GPA | Extract coursework, resolve grading and credit rules, run the AET calculator | Separate public estimate and staff review contexts | Course coverage, weighted totals, grade mappings, correct abstentions |
| Translation | Prepare a draft from authorized documents and approved terminology | Assigned materials only, reviewer approves delivery | Omissions, terminology, names, dates and numbers |
| Evaluation | Prepare an equivalency draft from a case and documented findings | Authorized evaluators review conclusions and issue reports | Evidence, equivalency, consistency and completeness |
| Research | Verify institutions, programs and historical rules against identified sources | Search with public academic context only | Relevant period, source quality and traceability |
| Operations | Assist staff with order and office workflows | Authenticated office scope and explicit authorization for writes | Access controls, correct records and auditable actions |

Customer Service is the first Ava specialty. The [GPA tools](../lib/gpa/totals.ts)
and [GPA benchmark](../benchmarks/gpa/README.md) already exist independently.
The other rows and cross-specialty workflow describe design targets.
See [current status](status.md) for availability.

## Execution and trust

```mermaid
flowchart TD
    Visitor[Public page · Ask Ava] --> CS[Customer Service]
    CS --> Facts[Public service and pricing sources]
    CS --> Reply[Validated answer and optional action]
    Reply --> Exit[Visitor chooses a form or office contact]
    Portal[Separate authorized case workspace] --> Eval[Evaluation draft]
    Eval --> GPA[GPA calculator]
    Eval --> Translation[Translation draft]
    Eval --> Research[Public academic research]
    Eval --> Review[Evaluator review and sign-off]
    Staff[Authenticated staff workspace] --> Operations[Operations]
    Operations --> Office[Office-scoped records]
```

Keep the first implementation in the existing serverless application.
Share code where behavior is the same. A future common layer can provide
model adapters, streaming, schema validation, timing, cost accounting and
benchmark reports. Each entry point owns its model choice, limits, trusted
sources and tool allowlist. Start with a direct request to the selected
specialty. No general dispatcher is required for a public question.

- Enforce access at the server and again at each data or tool boundary.
  Keep credentials, storage, retention settings and conversation state scoped
  to the entry point. Shared branding grants no access to another workspace.
- Prefer deterministic code for prices, GPA arithmetic and link generation.
  Models interpret the request and propose structured choices. Validate
  choices before exposing an action. A missing or invalid choice fails closed.
- A future case workflow may request individual tasks from GPA, Translation
  or Research. Send only authorized fields needed for that task. Return
  structured findings with sources, uncertainties and review status.
  Preserve the human decision on the final report.
- Public chat cannot read orders, receive transcripts, start a case or send
  messages on a visitor’s behalf. Changes to retention require a separate
  product and privacy review.

## Customer Service today

1. The [chat panel](design/ava.md) sends the question, locale and turn number
   to the [route](../app/api/ava/route.ts). The first request includes the page
   path. Later turns send the conversation ID. The [server](../lib/ava-records.ts)
   checks the signed visitor cookie, loads the last two completed exchanges
   from the private store and reserves capacity before any paid call. All
   conversation content is untrusted. The interface locale determines link
   paths. The visitor’s language determines the answer.
2. [Service knowledge](../lib/ava-knowledge.ts) selects public facts locally.
   One model request streams a concise answer with `store: false`. Closing
   clears the panel and its conversation ID. AET retains the transcript
   separately. The [protection switch](ava-customer-service-data.md) controls
   masking, IP storage, expiry and the welcome notice. During testing,
   messages are sent unmasked. The backend keeps the IP out of model input.
3. The [reply handler](../lib/ava-reply.ts) resolves an optional application
   from approved destinations on completion. Formal applications cover
   document and course reports. Preliminary estimates have a separate form.
   A quote, existing order or individual review goes to the office. Ask a
   brief question if purpose is unclear. Keep phone and email available.
   A separate translation question can accompany a formal application.
   The application covers the evaluation only.
4. The [US office directory](../components/offices/office-map.tsx) is a
   structured reply in the chat view. The handler accepts a city ID from
   the shared US map or a null selection and suppresses the application
   action. The client resolves addresses, hours, visit notes and contact
   links from public site data. A visitor can change offices locally.
5. A user following a link starts a separate workflow. Pass the selected
   service only. Never embed chat text or contact details in that link.

## Quality and rollout

Each specialty owns versioned examples and expected outcomes. Reuse
measurement and reporting conventions where they apply. Preserve task-specific
criteria and critical failures separately so an overall average cannot hide
unsafe behavior. Compare the same inputs across changes to the model,
instructions, knowledge or tools. Record the tested revision and environment.

Start with the [Customer Service benchmark](../benchmarks/ava/README.md).
Review mismatches before changing behavior. Keep the GPA suite independent.
Integrate another specialty only after its access boundary, reviewer and
acceptance cases are defined. Benchmark results do not activate hosted routes.
