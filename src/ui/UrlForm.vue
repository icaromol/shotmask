<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, useId } from "vue";
import { useTranslation } from "../i18n";
import { ImageLoadError, type LoadedImage } from "../input/load-image";
import {
  loadFromUrl,
  URL_MAX_MB,
  type UrlErrorCode,
  UrlLoadError,
} from "../input/load-url";

const emit = defineEmits<{ start: []; load: [image: LoadedImage] }>();
const { t } = useTranslation();

const id = useId();
const address = ref("");
const loading = ref(false);
const error = ref<{
  key: Exclude<UrlErrorCode, "cancelled"> | "notImage";
  status?: number;
} | null>(null);
const field = ref<HTMLInputElement | null>(null);
const cancelButton = ref<HTMLButtonElement | null>(null);
let request: AbortController | null = null;

async function submit() {
  if (loading.value || !address.value.trim()) return;
  emit("start");
  error.value = null;
  const current = new AbortController();
  request = current;
  loading.value = true;
  try {
    const image = await loadFromUrl(address.value, current.signal);
    if (!image) return;
    address.value = "";
    emit("load", image);
  } catch (cause) {
    if (current.signal.aborted) return;
    if (cause instanceof ImageLoadError) {
      error.value = { key: "notImage" };
    } else if (cause instanceof UrlLoadError) {
      const code = cause.code;
      if (code !== "cancelled") error.value = { key: code, status: cause.status };
    } else {
      throw cause;
    }
  } finally {
    if (request === current) stop();
  }
}

// Aborts the pending load and frees the form at once; a decode already running finishes
// on its own and loadFromUrl drops its result.
function stop() {
  request?.abort();
  request = null;
  // The Cancel button is about to leave; keep the keyboard user's place.
  const refocus = document.activeElement === cancelButton.value;
  loading.value = false;
  if (refocus) void nextTick().then(() => field.value?.focus());
}

// A file, drop or paste load took over: stop a pending address load and clear its message.
function supersede() {
  stop();
  error.value = null;
}

defineExpose({ supersede });
onBeforeUnmount(stop);
</script>

<template>
  <form class="url" novalidate @submit.prevent="submit">
    <label :for="id">{{ t("input.url.label") }}</label>
    <div class="row">
      <input
        :id="id"
        ref="field"
        v-model="address"
        type="url"
        inputmode="url"
        autocomplete="off"
        spellcheck="false"
        :placeholder="t('input.url.placeholder')"
        :aria-describedby="`${id}-note`"
      />
      <button type="submit" :disabled="loading || !address.trim()">
        {{ t("input.url.load") }}
      </button>
      <button
        v-if="loading"
        ref="cancelButton"
        type="button"
        @click="stop"
      >
        {{ t("input.url.cancel") }}
      </button>
    </div>
    <p :id="`${id}-note`" class="hint">{{ t("input.url.note") }}</p>
    <p v-if="loading" class="hint" role="status">{{ t("input.url.loading") }}</p>
    <p v-if="error" class="error" role="alert">
      {{
        t(`input.url.errors.${error.key}`, {
          status: error.status ?? 0,
          max: URL_MAX_MB,
        })
      }}
    </p>
  </form>
</template>
