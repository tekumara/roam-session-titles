// Public contracts shared by this plugin's facets.

import { method, nul, obj, Server, Session, SessionId, str, union } from "@earendil-works/pi-roam/v1";
import { ConversationKey, ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { sessionTitlesPlugin } from "./plugin.ts";

/** A person's preferred title model, selected from the providers available to a session. */
export const TitleModel = sessionTitlesPlugin.preference<ModelChoice | null>("model", {
	version: 1,
	schema: union([ModelChoice, nul()]),
	default: null,
});

/** Optional title-specific guidance, kept as a personal preference. */
export const TitleInstructions = sessionTitlesPlugin.preference<string>("instructions", {
	version: 1,
	schema: str({ max: 2_000 }),
	default: "",
});

/** Worker-side title generation, called by the server's signed-in UI bridge. */
export const SessionTitles = sessionTitlesPlugin.remote("titles", {
	version: 1,
	params: { session: SessionId },
	hostAddress: ({ session }) => Session({ session }),
	admission: obj({}),
	methods: {
		regenerate: method(
			obj({ conversation: ConversationKey, model: ModelChoice, instructions: str({ max: 2_000 }) }),
			obj({ title: str() }),
		),
	},
});

/** The page's path to request title generation; the server forwards it to the session worker. */
export const SessionTitlesUi = sessionTitlesPlugin.remote("titles-ui", {
	version: 1,
	params: { session: SessionId },
	hostAddress: () => Server(),
	admission: obj({}),
	methods: {
		regenerate: method(
			obj({ conversation: ConversationKey, model: ModelChoice, instructions: str({ max: 2_000 }) }),
			obj({ title: str() }),
		),
	},
});
