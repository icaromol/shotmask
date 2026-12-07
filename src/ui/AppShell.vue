<script setup lang="ts">
import { defineAsyncComponent, ref, shallowRef } from "vue";
import { useTranslation } from "../i18n";
import type { LoadedImage } from "../input/load-image";
import EditorHeader from "./EditorHeader.vue";
import LandingPage from "./landing/LandingPage.vue";

const loadEditor = () => import("./App.vue");
const Editor = defineAsyncComponent(loadEditor);

const { t } = useTranslation();
const image = shallowRef<LoadedImage | null>(null);
const waiting = shallowRef<LoadedImage | null>(null);
const loading = ref(false);
const failed = ref(false);

// The landing stays up until the editor chunk is here. A file dropped meanwhile replaces the
// waiting one, and a failed load leaves the landing usable so the file can be dropped again.
async function onLoad(loaded: LoadedImage) {
  waiting.value?.bitmap.close();
  waiting.value = loaded;
  if (loading.value) return;
  loading.value = true;
  failed.value = false;
  try {
    await loadEditor();
  } catch {
    failed.value = true;
    waiting.value.bitmap.close();
    waiting.value = null;
    return;
  } finally {
    loading.value = false;
  }
  image.value = waiting.value;
  waiting.value = null;
}
</script>

<template>
  <div class="page">
    <EditorHeader class="wrap" />
    <Editor v-if="image" :initial="image" />
    <LandingPage v-else @load="onLoad" />
    <p v-if="loading" class="chunk-notice" role="status">
      {{ t("app.loading") }}
    </p>
    <p v-else-if="failed" class="chunk-notice" role="alert">
      {{ t("app.loadError") }}
    </p>
  </div>
</template>

<style scoped>
.chunk-notice {
  position: fixed;
  inset: auto 0 var(--space-4);
  z-index: 10;
  width: fit-content;
  max-width: calc(100% - 2 * var(--gutter));
  margin-inline: auto;
  padding: var(--space-2) var(--space-3);
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--surface);
  color: var(--text);
}
</style>
