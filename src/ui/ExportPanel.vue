<script setup lang="ts">
import { computed, ref, watch } from "vue";
import {
  downloadBlob,
  type ExportFormat,
  exportImage,
} from "../export/export";
import { useTranslation } from "../i18n";
import type { Operation } from "./operations";

const props = defineProps<{
  bitmap: ImageBitmap;
  name: string;
  operations: Operation[];
}>();

const { t } = useTranslation();
const format = ref<ExportFormat>("png");
const confirmed = ref(false);
const exporting = ref(false);
const failed = ref(false);

const formats: ExportFormat[] = ["png", "jpeg", "webp"];
const formatLabels: Record<ExportFormat, "export.formats.png" | "export.formats.jpeg" | "export.formats.webp"> = {
  png: "export.formats.png",
  jpeg: "export.formats.jpeg",
  webp: "export.formats.webp",
};

const needsConfirmation = computed(() => props.operations.length > 0);
const canExport = computed(
  () => !exporting.value && (!needsConfirmation.value || confirmed.value),
);

watch(
  () => [props.bitmap, props.operations] as const,
  () => {
    confirmed.value = false;
    failed.value = false;
  },
);

async function runExport() {
  if (!canExport.value) return;
  exporting.value = true;
  failed.value = false;
  try {
    const { blob, fileName } = await exportImage(
      props.bitmap,
      props.name,
      props.operations,
      format.value,
    );
    downloadBlob(blob, fileName);
  } catch {
    failed.value = true;
  } finally {
    exporting.value = false;
  }
}
</script>

<template>
  <section class="export">
    <h2>{{ t("export.title") }}</h2>
    <label class="field">
      <span>{{ t("export.format") }}</span>
      <select v-model="format">
        <option v-for="value in formats" :key="value" :value="value">
          {{ t(formatLabels[value]) }}
        </option>
      </select>
    </label>
    <label v-if="needsConfirmation" class="confirm">
      <input v-model="confirmed" type="checkbox" />
      <span>{{ t("export.confirm") }}</span>
    </label>
    <p v-else class="notice" role="status">{{ t("export.nothingCovered") }}</p>
    <button type="button" :disabled="!canExport" @click="runExport">
      {{ exporting ? t("export.working") : t("export.button") }}
    </button>
    <p v-if="failed" class="error" role="alert">{{ t("export.error") }}</p>
  </section>
</template>
