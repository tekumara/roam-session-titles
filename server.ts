// Register preferences and bridge a person's authorized request to the session worker.

import {
	type Admission,
	type AdmitSelf,
	allow,
	defineFacet,
	deny,
	type PiRoamPrincipal,
	type SessionId,
	type Watchable,
	Workspace,
} from "@earendil-works/pi-roam/v1";
import { callerOfPrincipal, givesTo, ServerRuntime } from "@earendil-works/pi-roam/v1/server";
import { Preferences } from "@earendil-works/pi-roam/v1/server/preferences";
import { SessionTitles, SessionTitlesUi, TitleInstructions, TitleModel } from "./contract.ts";

const PRESENT: Admission<Record<string, never>> = allow({});
const NOT_HERE: Admission<never> = deny("session-titles: not present in this session");

/** A caller must be present in the named session. Rename permission is checked again by Workspace.setName. */
function admitPresent(
	{ session }: { readonly session: SessionId },
	principal: PiRoamPrincipal,
	self: AdmitSelf,
): Watchable<Admission<Record<string, never>>> {
	const answers = givesTo(self, session, callerOfPrincipal(principal));
	return self.derive([answers], ([given]) => (Object.hasOwn(given, session) ? PRESENT : NOT_HERE));
}

export default defineFacet((host, self) => {
	self.contribute(Preferences, [TitleModel, TitleInstructions]);

	host.serve(
		SessionTitlesUi,
		({ session }, _principal, _admitted, object) => {
			const runtime = object.registry(ServerRuntime);
			return {
				regenerate: async (args, ctx) => {
					const workspace = await ctx.get(Workspace, { workspace: session });
					try {
						if (workspace.setName === undefined) {
							throw new Error("You need permission to rename this session to regenerate its title.");
						}
					} finally {
						workspace.release();
					}
					return runtime.value.host.root(async (root) => {
						const worker = await root.get(SessionTitles, { session });
						try {
							return await worker.regenerate(args, root);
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
