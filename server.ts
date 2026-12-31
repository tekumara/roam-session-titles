// Persist installation-wide settings and bridge authorized title requests to their session worker.

import {
	type Admission,
	type AdmitSelf,
	allow,
	constant,
	defineFacet,
	deny,
	method,
	nul,
	obj,
	type PiRoamPrincipal,
	type SessionId,
	type Watchable,
	Workspace,
} from "@earendil-works/pi-roam/v1";
import { callerOfPrincipal, givesTo, ServerRuntime } from "@earendil-works/pi-roam/v1/server";
import {
	DEFAULT_TITLE_SETTINGS,
	GlobalTitleSettings,
	SessionTitles,
	SessionTitlesUi,
	TitleSettingsSchema,
} from "./contract.ts";
import { sessionTitlesPlugin } from "./plugin.ts";

const PRESENT: Admission<Record<string, never>> = allow({});
const NOT_HERE: Admission<never> = deny("session-titles: not present in this session");
const SETTINGS_DENIED: Admission<never> = deny("session-titles: installation settings require a person or server");

/** A caller must be present in the named session. Rename permission is checked again by Workspace.setName. */
function admitPresent(
	{ session }: { readonly session: SessionId },
	principal: PiRoamPrincipal,
	self: AdmitSelf,
): Watchable<Admission<Record<string, never>>> {
	const answers = givesTo(self, session, callerOfPrincipal(principal));
	return self.derive([answers], ([given]) => (Object.hasOwn(given, session) ? PRESENT : NOT_HERE));
}

const GlobalTitleConfig = sessionTitlesPlugin.document("global-settings", {
	schema: TitleSettingsSchema,
	version: 1,
	persist: true,
	checkpointWhen: () => true,
	initial: () => ({ ...DEFAULT_TITLE_SETTINGS }),
});

const GlobalTitleConfigStore = sessionTitlesPlugin.local("global-settings-store", {
	version: 1,
	params: {},
	members: {
		config: TitleSettingsSchema,
		save: method(obj({ config: TitleSettingsSchema }), nul()),
	},
});

export default defineFacet((host) => {
	host.serve(GlobalTitleConfigStore, (_params, self) => {
		const stored = self.document(GlobalTitleConfig);
		return {
			config: self.derive([stored], ([value]) => value),
			save: async ({ config }, ctx) => {
				await stored.change((draft) => Object.assign(draft, config), ctx);
				return null;
			},
		};
	});

	host.serve(
		GlobalTitleSettings,
		(_params, _principal, _admitted, self) => {
			const store = self.get(GlobalTitleConfigStore, {});
			return {
				config: store.config,
				save: async (args, ctx) => {
					if (ctx.principal?.kind !== "person") {
						throw new Error("Only a person can change installation-wide title settings.");
					}
					return store.save(args, ctx);
				},
			};
		},
		{
			admit: (_params, principal) =>
				constant(principal.kind === "person" || principal.kind === "server" ? PRESENT : SETTINGS_DENIED),
		},
	);

	host.serve(
		SessionTitlesUi,
		({ session }, _principal, _admitted, object) => {
			const runtime = object.registry(ServerRuntime);
			const settings = object.get(GlobalTitleSettings, {});
			return {
				regenerate: async ({ conversation }, ctx) => {
					const workspace = await ctx.get(Workspace, { workspace: session });
					try {
						if (workspace.setName === undefined) {
							throw new Error("You need permission to rename this session to regenerate its title.");
						}
					} finally {
						workspace.release();
					}
					const config = settings.config.value;
					const model = config.model;
					if (model === null) {
						throw new Error("Choose a title model in the installation-wide Session titles settings.");
					}
					return runtime.value.host.root(async (root) => {
						const worker = await root.get(SessionTitles, { session });
						try {
							return await worker.regenerate({ conversation, model, instructions: config.instructions }, root);
						} finally {
							worker.release();
						}
					}, ctx);
				},
			};
		},
		{ admit: admitPresent },
	);
});
