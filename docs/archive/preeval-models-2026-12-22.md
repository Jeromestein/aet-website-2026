# Pre-evaluation model comparison, December 22, 2026

The local pre-evaluation client submitted the same two redacted PDFs used in
[Preview acceptance](preeval-preview-2026-12-22.md) to the Responses API.
The file hashes matched the original test inputs. Each model processed each file
twice with `preeval-direct-pages-v3`, low reasoning effort, high PDF detail and
no tools. The first batch alternated GPT-6.1 Sol and GPT-6.3 Astra. A separate
batch ran GPT-6.2 Sol through the same client. Within each batch the request
body hash excluding the model matched for each sample. The reference reports
were excluded. No payments, emails or new orders were needed.

## Measurements

Seconds cover page preparation, the API round trip and result validation.
Write and read counts are subsets of input tokens. Estimated USD uses the
reported token breakdown, including 30-minute writes and cache hits, at the
standard short-context rates for [6.1 Sol](https://developers.openai.com/api/docs/models/gpt-6.1-sol),
[6.2 Sol](https://developers.openai.com/api/docs/models/gpt-6.2-sol)
and [6.3 Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra).
Provider invoices and other application costs are outside this estimate.

| Run | Sample | Model | Seconds | Input | Write | Read | Output | Est. USD |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 28-1 | 6.3 Astra | 12.965 | 9708 | 9177 | 0 | 680 | 0.12322 |
| 2 | 28-1 | 6.1 Sol | 14.778 | 9708 | 9705 | 0 | 650 | 0.03077 |
| 3 | 28-2 | 6.1 Sol | 12.039 | 12655 | 12652 | 0 | 653 | 0.03817 |
| 4 | 28-2 | 6.3 Astra | 15.219 | 12655 | 12124 | 0 | 766 | 0.15613 |
| 5 | 28-1 | 6.1 Sol | 11.015 | 9708 | 0 | 9705 | 589 | 0.00687 |
| 6 | 28-1 | 6.3 Astra | 10.338 | 9708 | 0 | 9177 | 603 | 0.03204 |
| 7 | 28-2 | 6.3 Astra | 13.799 | 12655 | 0 | 12124 | 774 | 0.04006 |
| 8 | 28-2 | 6.1 Sol | 13.376 | 12655 | 0 | 12652 | 664 | 0.00791 |
| 9 | 28-1 | 6.2 Sol | 10.842 | 9899 | 9368 | 0 | 712 | 0.03160 |
| 10 | 28-2 | 6.2 Sol | 8.898 | 12846 | 12315 | 0 | 608 | 0.03793 |
| 11 | 28-1 | 6.2 Sol | 12.048 | 9899 | 0 | 9368 | 700 | 0.00900 |
| 12 | 28-2 | 6.2 Sol | 8.785 | 12846 | 0 | 12315 | 610 | 0.00839 |

Each model's first request per file had zero cache hits. The following means
separate these requests from the repeat calls that reused cached inputs.

| Model | First pass | Est. USD per first pass | Repeat | Est. USD per repeat | Identical titles across runs |
| --- | ---: | ---: | ---: | ---: | ---: |
| 6.1 Sol | 13.41 s | 0.0345 | 12.20 s | 0.0074 | 2/2 |
| 6.2 Sol | 9.87 s | 0.0348 | 10.42 s | 0.0087 | 2/2 |
| 6.3 Astra | 14.09 s | 0.1397 | 12.07 s | 0.0360 | 0/2 |

## Observed output

All twelve calls returned the requested model, passed validation and identified
the bachelor's level and primary field.

- **28-1.** All three models identified Accounting and the Management minor.
  The minor appeared in both 6.1 Sol titles, one Astra title and neither 6.2
  Sol title. Both 6.2 Sol explanations included the minor and exact award date,
  while the completion field recorded only the month.
- **28-2.** The AET reference uses Bachelor of Education in Elementary Education.
  Both 6.1 Sol titles used that degree and added four concentrations. Both
  6.2 Sol titles used “Bachelor's degree in Elementary Education”. Astra changed
  from Bachelor of Education to Bachelor of Science between runs.

Two qualifications from one institution and separate test batches limit
conclusions about accuracy and latency on other orders.
