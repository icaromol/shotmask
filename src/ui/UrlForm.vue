<script setup lang="ts">
import { onBeforeUnmount, ref, useId } from "vue";
import { useTranslation } from "../i18n";
import { ImageLoadError, type LoadedImage, loadImage } from "../input/load-image";
import {
  fetchImageBlob,
  parseImageUrl,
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
let request: AbortController | null = null;

async function submit() {
  if (loading.value || !address.value.trim()) return;
  emit("start");
  error.value = null;
  const current = new AbortController();
  request = current;
  loading.value = true;
  try {
    const { blob, name } = await fetchImageBlob(parseImageUrl(address.value), {
      signal: current.signal,
    });
    const image = await loadImage(blob, name);
    address.value = "";
    emit("load", image);
  } catch (cause) {
    if (cause instanceof ImageLoadError) {
      error.value = { key: "notImage" };
    } else if (cause instanceof UrlLoadError) {
      if (cause.code !== "cancelled") {
        error.value = { key: cause.code, status: cause.status };
      }
    } else {
      throw cause;
    }
  } finally {
    loading.value = false;
    request = null;
  }
}

onBeforeUnmount(() => request?.abort());
</script>

<template>
  <form class="url" novalidate @submit.prevent="submit">
    <label :for="id">{{ t("input.url.label") }}</label>
    <div class="row">
      <input
        :id="id"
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
      <button v-if="loading" type="button" @click="request?.abort()">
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
