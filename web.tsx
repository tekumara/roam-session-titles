// The page facet: add title regeneration to session context menus and edit installation-wide settings.

import { Button, Stack, TextArea } from "@earendil-works/elanor-react";
import { defineFacet, PI_WORKSPACE, type SessionId, Translations } from "@earendil-works/pi-roam/v1";
import type { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	type Command,
	command,
	EditIcon,
	ErrorLine,
	pageHold,
	TitleIcon,
	useAction,
	useCommand,
	useHeld,
	useMessages,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import type { RailAction, RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import { CodingRailActions } from "@earendil-works/pi-roam/v1/web/coding";
import { preferenceSection } from "@earendil-works/pi-roam/v1/web/preferences";
import { ModelPicker, useSessionModels } from "@earendil-works/pi-roam/v1/web/providers";
import { useMainConversation, usePlaceActs } from "@earendil-works/pi-roam/v1/web/sessions";
import { type ComposerButtonProps, composerPart } from "@earendil-works/pi-roam/v1/web/transcript";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { GlobalTitleSettings, SessionTitlesUi, type TitleSettings } from "./contract.ts";
import { messages } from "./messages.ts";
import { sessionTitlesPlugin } from "./plugin.ts";

const RegenerateTitle: Command = {
	id: sessionTitlesPlugin.id("regenerate-title"),
	title: messages.message("regenerate"),
	icon: EditIcon,
};

/** Bridges the rail's action callback to a React-held remote; RailAction itself only receives a Chord Context. */
type PendingTitleAction = {
	readonly id: number;
	readonly session: SessionId;
	readonly resolve: (value: { readonly title: string }) => void;
	readonly reject: (reason: Error) => void;
};

let pendingTitleAction: PendingTitleAction | undefined;
let nextTitleActionId = 0;
const titleActionSubscribers = new Set<() => void>();

function subscribeTitleActions(subscriber: () => void): () => void {
	titleActionSubscribers.add(subscriber);
	return () => titleActionSubscribers.delete(subscriber);
}

function getPendingTitleAction(): PendingTitleAction | undefined {
	return pendingTitleAction;
}

function publishTitleAction(): void {
	for (const subscriber of titleActionSubscribers) subscriber();
}

function regenerateFromMenu(session: SessionId): Promise<{ readonly title: string }> {
	if (pendingTitleAction !== undefined)
		return Promise.reject(new Error("A title regeneration is already in progress."));
	return new Promise((resolve, reject) => {
		pendingTitleAction = { id: ++nextTitleActionId, session, resolve, reject };
		publishTitleAction();
	});
}

function settleTitleAction(
	id: number,
	result:
		| { readonly kind: "done"; readonly value: { readonly title: string } }
		| { readonly kind: "failed"; readonly error: string }
		| { readonly kind: "busy" },
): void {
	const request = pendingTitleAction;
	if (request === undefined || request.id !== id) return;
	pendingTitleAction = undefined;
	if (result.kind === "done") request.resolve(result.value);
	else
		request.reject(
			new Error(result.kind === "failed" ? result.error : "A title regeneration is already in progress."),
		);
	publishTitleAction();
}

const RegenerateSessionTitle: RailAction = {
	id: sessionTitlesPlugin.id("regenerate-session-title"),
	title: messages.message("regenerate"),
	icon: EditIcon,
	order: 75,
	appliesTo: (row: RailRow) => row.kind === "workspace" && row.workspaceKind === SessionWorkspace.name,
	run: (row) => {
		if (row.kind !== "workspace") return Promise.resolve();
		return regenerateFromMenu(row.workspace as SessionId).then(() => undefined);
	},
};

export default defineFacet((_host, self) => {
	command(self, RegenerateTitle);
	self.contribute(CodingRailActions, [RegenerateSessionTitle]);
	pageHold(self, TitleActionRunner);
	composerPart(self, {
		slot: "controls",
		part: sessionTitlesPlugin.id("regenerate-title-command"),
		component: TitleControls,
	});
	preferenceSection(self, {
		name: "session-titles",
		title: messages.message("settingsTitle"),
		icon: TitleIcon,
		component: GlobalTitleSettingsSection,
	});
	self.contribute(Translations, messages.translations);
});

/** Mounts the session-scoped Cmd+K handler without drawing a composer button. */
function TitleControls({ where }: ComposerButtonProps) {
	if (where.session === undefined || where.conversation === undefined) return null;
	return <SessionTitleControls conversation={where.conversation} session={where.session} />;
}

function SessionTitleControls({
	session,
	conversation,
}: {
	readonly session: SessionId;
	readonly conversation: ConversationKey;
}) {
	const settings = useHeld(GlobalTitleSettings, {}, ["config"]);
	const config = settings.kind === "ready" ? settings.held.data.config : undefined;
	const titleRemote = useHeld(SessionTitlesUi, { session }, []);
	const regenerate = useAction(titleRemote.kind === "ready" ? titleRemote.held : undefined);
	const place = usePlaceActs(session);
	const main = useMainConversation(session);
	const isMain = main.kind === "ready" && main.main === conversation;
	const canRegenerate =
		settings.kind === "ready" &&
		config?.model !== null &&
		config?.model !== undefined &&
		titleRemote.kind === "ready" &&
		place?.rename === true &&
		isMain;
	const run = () =>
		regenerate.run((ctx) =>
			titleRemote.kind === "ready"
				? titleRemote.held.plain.regenerate({ conversation }, ctx)
				: Promise.reject(new Error("Title settings are not ready.")),
		);
	useCommand(RegenerateTitle, canRegenerate ? run : undefined);

	return <ErrorLine text={regenerate.error} />;
}

function TitleActionRunner() {
	const request = useSyncExternalStore(subscribeTitleActions, getPendingTitleAction, getPendingTitleAction);
	const heldState = useHeld(SessionTitlesUi, request === undefined ? undefined : { session: request.session }, []);
	const held = heldState.kind === "ready" ? heldState.held : undefined;
	const action = useAction(held);
	const started = useRef<number | undefined>(undefined);

	useEffect(() => {
		if (request === undefined) {
			started.current = undefined;
			return;
		}
		if (started.current === request.id || heldState.kind === "loading") return;
		started.current = request.id;
		if (heldState.kind !== "ready") {
			settleTitleAction(request.id, {
				kind: "failed",
				error:
					heldState.kind === "unavailable"
						? (heldState.why ?? "You can't regenerate this session's title.")
						: heldState.error,
			});
			return;
		}
		void action
			.run((ctx) => heldState.held.plain.regenerate({ conversation: null }, ctx))
			.then((result) => {
				settleTitleAction(request.id, result);
			});
	}, [action, heldState, request]);

	return null;
}

function sameSettings(left: TitleSettings, right: TitleSettings): boolean {
	return (
		left.instructions === right.instructions &&
		left.model?.provider === right.model?.provider &&
		left.model?.model === right.model?.model &&
		left.model?.thinking === right.model?.thinking
	);
}

function GlobalTitleSettingsSection() {
	const { t } = useMessages(messages);
	const heldState = useHeld(GlobalTitleSettings, {}, ["config"]);
	const held = heldState.kind === "ready" ? heldState.held : undefined;
	const config = held?.data.config;
	const save = useAction(held);
	const root = useWorkspace(PI_WORKSPACE, ["info"]);
	const workspace = root.kind === "ready" ? root.held.data.info.workspace : undefined;
	const modelsState = useSessionModels(workspace, "new");
	const models = modelsState.kind === "ready" ? modelsState.rows : undefined;
	const [draft, setDraft] = useState<TitleSettings | undefined>();
	const savedInstructions = config?.instructions;
	const savedModel = config?.model;
	useEffect(() => {
		if (savedInstructions !== undefined) {
			setDraft({ instructions: savedInstructions, model: savedModel ? { ...savedModel } : null });
		}
	}, [savedInstructions, savedModel]);

	const saveConfig = () => {
		if (!held || !draft) return;
		void save.run((ctx) => held.plain.save({ config: draft }, ctx));
	};
	const hasChanges = config !== undefined && draft !== undefined && !sameSettings(draft, config);
	const settingsError =
		heldState.kind === "failed" ? heldState.error : heldState.kind === "unavailable" ? heldState.why : undefined;

	return (
		<Stack gap="small">
			<p>{t("sharedSettings")}</p>
			<span>{t("model")}</span>
			<ModelPicker
				addProvidersAt={workspace}
				models={models}
				value={draft?.model ?? null}
				variant="field"
				onChange={(model) => {
					if (draft) setDraft({ ...draft, model });
				}}
				onNone={() => {
					if (draft) setDraft({ ...draft, model: null });
				}}
			/>
			<span>{t("instructions")}</span>
			<p>{t("instructionsHint")}</p>
			<TextArea
				aria-label={t("instructions")}
				maxLength={2_000}
				onValueChange={(instructions) => {
					if (draft) setDraft({ ...draft, instructions });
				}}
				value={draft?.instructions ?? ""}
			/>
			<Button disabled={!hasChanges || save.pending} pending={save.pending} onClick={saveConfig}>
				{t("save")}
			</Button>
			<ErrorLine text={save.error ?? settingsError} />
		</Stack>
	);
}
