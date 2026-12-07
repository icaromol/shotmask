<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import { TOGGLES, type Toggle } from "../detect/categories";
import type { Found } from "../detect/find";
import { type MessageKey, useTranslation } from "../i18n";
import type { OcrLanguage } from "../ocr/types";
import type { Proposal } from "./proposals";
import ReviewList from "./ReviewList.vue";

const props = defineProps<{ bitmap: ImageBitmap; proposals: Proposal[] }>();

const enabled = defineModel<Toggle[]>("enabled", { required: true });

const emit = defineEmits<{
  running: [running: boolean];
  found: [found: Found[], bitmap: ImageBitmap];
  incomplete: [incomplete: boolean];
  accept: [id: number];
  dismiss: [id: number];
  acceptAll: [];
  dismissAll: [];
  highlight: [id: number | null];
}>();

type Phase =
  | "idle"
  | "loading"
  | "recognizing"
  | "done"
  | "cancelled"
  | "failed";
type Choice = "eng" | "por" | "both";

const KIND_LABELS: Record<Toggle, MessageKey> = {
  secrets: "detect.kinds.secrets",
  email: "detect.kinds.email",
  phone: "detect.kinds.phone",
  "cpf-cnpj": "detect.kinds.cpfCnpj",
  iban: "detect.kinds.iban",
  ip: "detect.kinds.ip",
};

const LANGUAGES: Record<Choice, OcrLanguage[]> = {
  eng: ["eng"],
  por: ["por"],
  both: ["eng", "por"],
};

const { t, locale } = useTranslation();
const phase = ref<Phase>("idle");
const progress = ref(0);
const foundCount = ref(0);
const resultCount = ref(0);
const chosen = ref<Choice | null>(null);
const findButton = ref<HTMLButtonElement | null>(null);
const cancelButton = ref<HTMLButtonElement | null>(null);

// Follows the interface language until the user picks one.
const language = computed<Choice>({
  get: () => chosen.value ?? (locale.value === "pt-BR" ? "por" : "eng"),
  set: (value) => {
    chosen.value = value;
  },
});

const running = computed(
  () => phase.value === "loading" || phase.value === "recognizing",
);

const status = computed(() => {
  switch (phase.value) {
    case "loading":
      return t("detect.loading");
    case "recognizing":
      return t("detect.recognizing");
    case "cancelled":
      return t("detect.cancelled");
    case "done":
      if (foundCount.value === 0) return t("detect.none");
      if (resultCount.value === 0) return t("detect.covered");
      return props.proposals.length > 0
        ? t("detect.found", { count: props.proposals.length })
        : t("detect.reviewed");
    default:
      return "";
  }
});

watch(running, (value) => emit("running", value));
watch(
  () => phase.value === "cancelled" || phase.value === "failed",
  (value) => emit("incomplete", value),
);

// The run in progress; a cancelled or superseded run no longer matches and is ignored.
let current: AbortController | null = null;

function stop() {
  current?.abort();
  current = null;
}

function restoreFocus() {
  const active = document.activeElement;
  if (!active || active === document.body) findButton.value?.focus();
}

async function run() {
  stop();
  const controller = new AbortController();
  const bitmap = props.bitmap;
  current = controller;
  phase.value = "loading";
  progress.value = 0;
  await nextTick();
  cancelButton.value?.focus();
  try {
    const { findSecrets } = await import("../detect/find");
    const found = await findSecrets(bitmap, {
      languages: LANGUAGES[language.value],
      enabled: [...enabled.value],
      signal: controller.signal,
      onProgress: (update) => {
        if (current !== controller) return;
        phase.value = update.phase;
        progress.value = update.progress;
      },
    });
    if (current !== controller) return;
    emit("found", found, bitmap);
    await nextTick();
    foundCount.value = found.length;
    resultCount.value = props.proposals.length;
    phase.value = "done";
  } catch {
    if (current !== controller) return;
    phase.value = "failed";
  } finally {
    if (current === controller) current = null;
    await nextTick();
    restoreFocus();
  }
}

function cancel() {
  stop();
  phase.value = "cancelled";
  void nextTick().then(restoreFocus);
}

// A new image makes the run and its results stale.
watch(
  () => props.bitmap,
  () => {
    stop();
    phase.value = "idle";
  },
);

onBeforeUnmount(stop);
</script>

<template>
  <fieldset class="group">
    <legend>{{ t("detect.title") }}</legend>
    <p class="hint">{{ t("detect.hint") }}</p>
    <fieldset class="kinds">
      <legend>{{ t("detect.kindsTitle") }}</legend>
      <label v-for="toggle in TOGGLES" :key="toggle">
        <input
          v-model="enabled"
          type="checkbox"
          :value="toggle"
          :disabled="running"
        />
        <span>{{ t(KIND_LABELS[toggle]) }}</span>
      </label>
      <p class="hint">{{ t("detect.kindsHint") }}</p>
    </fieldset>
    <div class="field">
      <label for="detect-language">{{ t("detect.language") }}</label>
      <select id="detect-language" v-model="language" :disabled="running">
        <option value="eng">{{ t("detect.languages.eng") }}</option>
        <option value="por">{{ t("detect.languages.por") }}</option>
        <option value="both">{{ t("detect.languages.both") }}</option>
      </select>
    </div>
    <div class="row">
      <button
        ref="findButton"
        type="button"
        class="primary grow"
        :disabled="running || enabled.length === 0"
        @click="run"
      >
        {{ t("detect.find") }}
      </button>
      <button v-if="running" ref="cancelButton" type="button" @click="cancel">
        {{ t("detect.cancel") }}
      </button>
    </div>
    <p v-if="enabled.length === 0" class="notice" role="status">
      {{ t("detect.noKind") }}
    </p>
    <progress
      v-if="running"
      :aria-label="status"
      max="100"
      :value="Math.round(progress * 100)"
    ></progress>
    <p class="notice" role="status" data-testid="detect-status">{{ status }}</p>
    <p v-if="phase === 'failed'" class="error" role="alert">
      {{ t("detect.error") }}
    </p>
    <ReviewList
      :proposals="proposals"
      @accept="emit('accept', $event)"
      @dismiss="emit('dismiss', $event)"
      @accept-all="emit('acceptAll')"
      @dismiss-all="emit('dismissAll')"
      @highlight="emit('highlight', $event)"
      @emptied="findButton?.focus()"
    />
  </fieldset>
</template>
