<script setup lang="ts">
import {
  defineAsyncComponent,
  defineComponent,
  h,
  onBeforeUnmount,
  onMounted,
  ref,
} from "vue";
import { useTranslation } from "../i18n";
import {
  firstFile,
  firstImageFile,
  ImageLoadError,
  type LoadedImage,
  loadImage,
} from "../input/load-image";

defineProps<{ compact?: boolean }>();
const emit = defineEmits<{ load: [image: LoadedImage]; dragging: [value: boolean] }>();
const { t } = useTranslation();

// The address field loads on demand so its code stays out of the first-load bundle.
const UrlFormUnavailable = defineComponent({
  setup: () => () => h("p", { class: "error", role: "alert" }, t("input.url.unavailable")),
});
const UrlForm = defineAsyncComponent({
  loader: () => import("./UrlForm.vue"),
  errorComponent: UrlFormUnavailable,
});
const urlForm = ref<{ supersede: () => void } | null>(null);

const picker = ref<HTMLInputElement | null>(null);
const failed = ref(false);
const warning = ref<{ width: number; height: number; max: number } | null>(null);
const dragging = ref(false);
let dragDepth = 0;

function openPicker() {
  picker.value?.click();
}

function show(image: LoadedImage) {
  warning.value = image.tooLarge
    ? {
        width: image.bitmap.width,
        height: image.bitmap.height,
        max: image.maxTextureSize,
      }
    : null;
  emit("load", image);
}

function clearNotices() {
  failed.value = false;
  warning.value = null;
}

async function loadFile(file: File) {
  urlForm.value?.supersede();
  clearNotices();
  try {
    show(await loadImage(file, file.name));
  } catch (cause) {
    if (!(cause instanceof ImageLoadError)) throw cause;
    failed.value = true;
  }
}

function onChange(event: Event) {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  target.value = "";
  if (file) void loadFile(file);
}

function onPaste(event: ClipboardEvent) {
  const file = firstImageFile(event.clipboardData);
  if (!file) return;
  event.preventDefault();
  void loadFile(file);
}

function setDragging(value: boolean) {
  dragging.value = value;
  emit("dragging", value);
}

function onDragEnter() {
  dragDepth += 1;
  setDragging(true);
}

function onDragLeave() {
  dragDepth -= 1;
  if (dragDepth <= 0) {
    dragDepth = 0;
    setDragging(false);
  }
}

function onDragOver(event: DragEvent) {
  if (event.dataTransfer) event.preventDefault();
}

function onDrop(event: DragEvent) {
  event.preventDefault();
  dragDepth = 0;
  setDragging(false);
  const file = firstFile(event.dataTransfer);
  if (file) void loadFile(file);
}

onMounted(() => {
  window.addEventListener("paste", onPaste);
  window.addEventListener("dragenter", onDragEnter);
  window.addEventListener("dragleave", onDragLeave);
  window.addEventListener("dragover", onDragOver);
  window.addEventListener("drop", onDrop);
});

onBeforeUnmount(() => {
  window.removeEventListener("paste", onPaste);
  window.removeEventListener("dragenter", onDragEnter);
  window.removeEventListener("dragleave", onDragLeave);
  window.removeEventListener("dragover", onDragOver);
  window.removeEventListener("drop", onDrop);
});
</script>

<template>
  <section class="input" :class="{ dragging, compact }">
    <button v-if="compact" type="button" @click="openPicker">
      {{ t("input.chooseAnother") }}
    </button>
    <button v-else type="button" class="drop-zone" @click="openPicker">
      {{ t("input.dropZone") }}
    </button>
    <p v-if="!compact" class="hint">{{ t("input.pasteHint") }}</p>
    <input
      ref="picker"
      type="file"
      accept="image/*"
      hidden
      @change="onChange"
    />
    <UrlForm ref="urlForm" @start="clearNotices" @load="show" />
    <p v-if="failed" class="error" role="alert">{{ t("input.error") }}</p>
    <p v-if="warning" class="warning" role="status">
      {{
        t("input.tooLarge", {
          width: warning.width,
          height: warning.height,
          max: warning.max,
        })
      }}
    </p>
  </section>
</template>
