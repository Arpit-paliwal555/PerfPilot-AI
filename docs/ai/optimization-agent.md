# Optimization agent

Open a supported Lighthouse finding, run the investigation, then select **Review optimization** from a cited report. Review the consent text before **Generate patch**. Generation can incur OpenAI charges. The API requires GitHub read access, AUDIT_KEY and OPENAI_API_KEY. A saved patch can be reviewed and rolled back without model access.

## Eligibility

The API opens the encrypted successful audit, checks a failing diagnostic and its lab metric, and loads the pinned regular source blobs again. The investigation must cite the exact path and line. The literal local asset must resolve to a URL in that rule's details on the audited origin. The resource must appear directly in details.items with positive wastedBytes for images or unused JavaScript, total for bootup time, or wastedMs for render blocking. Nested URLs and basename-only matches are insufficient. Neither a matching URL nor an AI explanation proves causality or deployment identity.

| Diagnostic | Eligible edit | Review before use |
| --- | --- | --- |
| image-delivery-insight | Remove the boolean unoptimized attribute from a dimensioned, imported Next Image with a local raster source on a deployed site | Confirm optimizer availability, image fidelity and layout |
| unused-javascript or bootup-time | Lower fetch priority on a single asynchronous external script | Check browser and React support and interaction timing. This hint does not reduce bundle size |
| render-blocking-insight | Add defer to a lone classic external script directly in the head of a Next layout.tsx | Inspect dependence on synchronous execution and other scripts across the app |

Only narrow single-line JSX forms in the investigation's entry files qualify. Hashed bundles without a literal match, arbitrary imports, CSS rewrites and static export image optimization are excluded. Missing evidence or an abstention produces no patch.

## Model contract

The OpenAI Agents SDK runs one tool-free turn with gpt-5.4-mini, high effort, disabled tracing, store disabled and a bounded timeout. Inputs are the observed metric and enumerated candidate changes with quoted values masked. The model chooses one edit ID or skips and provides an explanation and qualitative expected impact. Runtime checks reject unknown choices, extra fields and invalid claims. The server generates code from the selected recipe. Model text never becomes source.

AgentExecution stores the finding key, audit, model, rationale, effort, timing and status. ModelUsageLog stores available request and token counts. Cancellation before the model call creates no usage entry. Counts can be absent on failure. No improvement is verified at this stage. See [patch workflow](../architecture/patch-workflow.md).
