# Session titles

Regenerate a session's title from its main conversation with a title model chosen separately from the session's active model.

## Use

Choose a title model from the picker beside the session composer. This personal choice can differ from the model answering in the transcript. Select **Regenerate title** beside Send, or run it from Cmd+K. The plugin makes a one-off model request and renames the session. Optional title instructions are in Your settings.

The plugin uses only providers and models offered to the session's agents. The title request does not add a message to the transcript or change the session's active model.

## Context

The title prompt includes the existing title, the project name and the person's title instructions. It selects the first user message and recent user and assistant messages, with an 8,000-character limit. It excludes tool activity and reasoning. Attachments and linked issues are not included in this first version.

## Develop

```sh
npm install --ignore-scripts
npm run format
npm run check
npm test
```
