// The page facet: choose a title model, regenerate beside Send, and edit title instructions in personal settings.

import { Button, Stack, TextArea } from "@earendil-works/elanor-react";
import { defineFacet, type SessionId, Translations } from "@earendil-works/pi-roam/v1";
import type { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { MyPreferences, readPreferenceValue } from "@earendil-works/pi-roam/v1/preferences";
import {
	type Command,
	command,
	EditIcon,
	ErrorLine,
	useAction,
	useCommand,
	useHeld,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { type PreferenceControlProps, preferenceView } from "@earendil-works/pi-roam/v1/web/preferences";
import { ModelPicker, useSessionModels } from "@earendil-works/pi-roam/v1/web/providers";
import { useMainConversation, usePlaceActs } from "@earendil-works/pi-roam/v1/web/sessions";
import { type ComposerButtonProps, composerPart } from "@earendil-works/pi-roam/v1/web/transcript";
import { useEffect, useState } from "react";
import { SessionTitlesUi, TitleInstructions, TitleModel } from "./contract.ts";
import { messages } from "./messages.ts";
import { sessionTitlesPlugin } from "./plugin.ts";

const RegenerateTitle: Command = {
	id: sessionTitlesPlugin.id("regenerate-title"),
	title: messages.message("regenerate"),
	icon: EditIcon,
};

export default defineFacet((_host, self) => {
	command(self, RegenerateTitle);
	composerPart(self, {
		slot: "controls",
		part: sessionTitlesPlugin.id("regenerate-title-button"),
		component: TitleControls,
	});
	preferenceView(self, {
		preference: TitleInstructions,
		title: messages.message("instructions"),
		group: messages.message("group"),
		component: InstructionsEditor,
	});
	self.contribute(Translations, messages.translations);
});

/** A button beside Send; it also mounts the session-scoped Cmd+K handler. */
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
	const { t } = useMessages(messages);
	const modelsState = useSessionModels(session, "own");
	const models = modelsState.kind === "ready" ? modelsState.rows : undefined;
	const preference = useHeld(MyPreferences, { key: TitleModel.name }, ["current"]);
	const choice = preference.kind === "ready" ? readPreferenceValue(TitleModel, preference.held.data.current) : null;
	const saveChoice = useAction(preference.kind === "ready" ? preference.held : undefined);
	const instructionsHold = useHeld(MyPreferences, { key: TitleInstructions.name }, ["current"]);
	const instructions =
		instructionsHold.kind === "ready"
			? readPreferenceValue(TitleInstructions, instructionsHold.held.data.current)
			: "";
	const titleRemote = useHeld(SessionTitlesUi, { session }, []);
	const regenerate = useAction(titleRemote.kind === "ready" ? titleRemote.held : undefined);
	const place = usePlaceActs(session);
	const main = useMainConversation(session);
	const isMain = main.kind === "ready" && main.main === conversation;
	const selected =
		choice !== null &&
		models?.some(
			(provider) =>
				provider.provider === choice.provider && provider.models.some((model) => model.model === choice.model),
		);
	const canRegenerate =
		preference.kind === "ready" &&
		instructionsHold.kind === "ready" &&
		titleRemote.kind === "ready" &&
		place?.rename === true &&
		isMain &&
		selected === true;
	const run = () =>
		regenerate.run((ctx) =>
			titleRemote.kind === "ready" && choice !== null
				? titleRemote.held.plain.regenerate({ conversation, model: choice, instructions }, ctx)
				: Promise.reject(new Error("Choose a title model first.")),
		);
	useCommand(RegenerateTitle, canRegenerate ? run : undefined);

	return (
		<Stack gap="small">
			<ModelPicker
				addProvidersAt={session}
				models={models}
				value={choice}
				variant="ghost"
				onChange={(next) => {
					if (preference.kind !== "ready") return;
					void saveChoice.run((ctx) =>
						preference.held.plain.set({ version: TitleModel.version, value: next }, ctx),
					);
				}}
				onNone={() => {
					if (preference.kind === "ready") {
						void saveChoice.run((ctx) =>
							preference.held.plain.set({ version: TitleModel.version, value: null }, ctx),
						);
					}
				}}
			/>
			<Button
				data-session-title-regenerate
				disabled={!canRegenerate || regenerate.pending}
				pending={regenerate.pending}
				onClick={() => {
					if (canRegenerate) void run();
				}}
			>
				{t("regenerate")}
			</Button>
			<ErrorLine text={saveChoice.error ?? regenerate.error} />
		</Stack>
	);
}

function InstructionsEditor({ label }: PreferenceControlProps) {
	const preference = useHeld(MyPreferences, { key: TitleInstructions.name }, ["current"]);
	const current =
		preference.kind === "ready" ? readPreferenceValue(TitleInstructions, preference.held.data.current) : "";
	const [draft, setDraft] = useState(current);
	const save = useAction(preference.kind === "ready" ? preference.held : undefined);
	const { t } = useMessages(messages);
	useEffect(() => setDraft(current), [current]);

	return (
		<Stack gap="small">
			<TextArea aria-label={label} maxLength={2_000} onValueChange={setDraft} value={draft} />
			<Button
				disabled={preference.kind !== "ready" || draft === current}
				pending={save.pending}
				onClick={() => {
					if (preference.kind === "ready") {
						void save.run((ctx) =>
							preference.held.plain.set({ version: TitleInstructions.version, value: draft }, ctx),
						);
					}
				}}
			>
				{t("save")}
			</Button>
			<ErrorLine text={save.error} />
		</Stack>
	);
}
