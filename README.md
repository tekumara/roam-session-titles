# Session titles

Regenerate a session's title from its main conversation with a title model chosen separately from the session's active model.

## Install

Install from the public GitHub repository into a running Pi Roam instance:

```sh
pi-roam plugin install https://github.com/tekumara/roam-session-titles.git
```

## Use

Choose the title model and reasoning level in **Your settings → Your preferences → Session titles**. These settings, including optional title instructions, apply to everyone using this Pi and stay separate from the model answering in the transcript. Right-click a session in the Coding rail and choose **Regenerate title**, or run it from Cmd+K while its conversation is open. The plugin makes a one-off model request and renames the session.

The plugin uses only providers and models offered to the session's agents. The title request does not add a message to the transcript or change the session's active model.

## Context

The plugin keeps the first user message, samples later user messages across the conversation, then adds recent assistant replies, up to 8,000 characters of message text. Long selected messages are clipped to retain context from both ends. Messages remain in conversation order. It skips tool activity, reasoning, and `/compact`, `/reset` and `/clear` commands. It does not load attachment contents or resolve linked issues.

## Title prompt

The prompt is defined in [`prompt.ts`](./prompt.ts): the [system instructions](./prompt.ts#L1) guide title selection, and the [user-prompt builder](./prompt.ts#L14) supplies the previous title, project name, optional title instructions, and selected conversation as reference data. The title model receives no tools or repository access.

## Credits

T3 Code informed this plugin's title-generation design, but it is not a runtime dependency. This plugin uses its own [prompt](./prompt.ts) and [context selector](./context.ts).

For comparison, T3 Code's source includes:

- [Initial-title prompt](https://github.com/pingdotgg/t3code/blob/54dde33dc86c97f65c5a4d6bcb1e860f8b52c30f/packages/provider-core/src/server/textGenerationPrompts.ts#L423-L455)
- [Regeneration prompt](https://github.com/pingdotgg/t3code/blob/54dde33dc86c97f65c5a4d6bcb1e860f8b52c30f/packages/provider-core/src/server/textGenerationPrompts.ts#L457-L496)
- [Conversation-context formatter](https://github.com/pingdotgg/t3code/blob/54dde33dc86c97f65c5a4d6bcb1e860f8b52c30f/packages/provider-core/src/server/threadTitleContext.ts#L45-L132)
- [Title-regeneration service](https://github.com/pingdotgg/t3code/blob/54dde33dc86c97f65c5a4d6bcb1e860f8b52c30f/apps/server/src/orchestration-v2/ThreadTitleRegenerationService.ts#L184-L265)

## Develop

```sh
npm install --ignore-scripts
npm run format
npm run check
npm test
```
