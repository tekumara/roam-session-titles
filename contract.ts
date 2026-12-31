// Public contracts shared by this plugin's facets.

import { method, nul, obj, Server, Session, SessionId, type Static, str, union } from "@earendil-works/pi-roam/v1";
import { ConversationKey, ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { sessionTitlesPlugin } from "./plugin.ts";

/** One installation-wide model and instruction set, persisted by the server. */
export const TitleSettingsSchema = obj({
	model: union([ModelChoice, nul()]),
	instructions: str({ max: 2_000 }),
});
export type TitleSettings = Static<typeof TitleSettingsSchema>;

export const DEFAULT_TITLE_SETTINGS: TitleSettings = { model: null, instructions: "" };

/** Shared settings for everyone using this Pi. */
export const GlobalTitleSettings = sessionTitlesPlugin.remote("settings", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({}),
	state: { config: TitleSettingsSchema },
	methods: {
		save: method(obj({ config: TitleSettingsSchema }), nul()),
	},
});

/** Worker-side title generation, called by the server's signed-in UI bridge. */
export const SessionTitles = sessionTitlesPlugin.remote("titles", {
	version: 1,
	params: { session: SessionId },
	hostAddress: ({ session }) => Session({ session }),
	admission: obj({}),
	methods: {
		regenerate: method(
			obj({ conversation: union([ConversationKey, nul()]), model: ModelChoice, instructions: str({ max: 2_000 }) }),
			obj({ title: str() }),
		),
	},
});

/** The page's path to request title generation; the server forwards shared settings to the session worker. */
export const SessionTitlesUi = sessionTitlesPlugin.remote("titles-ui", {
	version: 1,
	params: { session: SessionId },
	hostAddress: () => Server(),
	admission: obj({}),
	methods: {
		regenerate: method(obj({ conversation: union([ConversationKey, nul()]) }), obj({ title: str() })),
	},
});
