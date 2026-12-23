# Model selection

The API uses [GPT-5.4 mini](https://developers.openai.com/api/docs/models/gpt-5.4-mini) with the [TypeScript Agents SDK](https://openai.github.io/openai-agents-js/guides/agents/) and OpenAI Responses. The previous model returned a deprecation error during generation despite a successful metadata lookup. Live output quality remains unverified.

| Input available | Reasoning effort | Rationale |
| --- | --- | --- |
| Only a measured diagnostic | low | Summarize the signal with no source attribution. |
| One or more admissible source candidates | high | Compare code patterns with the measurement and weigh competing explanations. |

The server selects the effort before making a request. Each AgentExecution stores the model, effort and rationale. Successful and failed requests have a status. Available usage is taken from SDK response metadata. Unknown token counts and cost stay null. No hidden reasoning is requested or logged.

One turn, a 4096 output token ceiling, a 55-second client timeout, a 60-second SDK abort signal and disabled client retries bound the model call. Access and context preparation add latency. The browser proxy has a separate 180-second timeout. Review [reasoning settings](https://developers.openai.com/api/docs/guides/reasoning) and run live acceptance with authorized data before changing models.
