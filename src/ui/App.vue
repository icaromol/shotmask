<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useTranslation } from "../i18n";
import type { LoadedImage } from "../input/load-image";
import EditorHeader from "./EditorHeader.vue";
import ExportPanel from "./ExportPanel.vue";
import ImageInput from "./ImageInput.vue";
import ImagePreview from "./ImagePreview.vue";
import LandingPage from "./landing/LandingPage.vue";
import {
  addOperation,
  canRedo,
  canUndo,
  createOperationsState,
  deleteOperation,
  type Handle,
  MIN_REGION_SIZE,
  mergeHistory,
  moveOperation,
  type OperationsState,
  type Point,
  type Region,
  redo,
  resizeOperation,
  undo,
} from "./operations";

const { t } = useTranslation();
const image = ref<LoadedImage | null>(null);
const operations = ref<OperationsState>(createOperationsState());
const selectedId = ref<number | null>(null);
const dragging = ref(false);
const preview = ref<InstanceType<typeof ImagePreview> | null>(null);

const canUndoState = computed(() => canUndo(operations.value));
const canRedoState = computed(() => canRedo(operations.value));
const selectedIndex = computed(() =>
  operations.value.operations.findIndex(
    (operation) => operation.id === selectedId.value,
  ),
);

const NUDGE_WINDOW_MS = 500;
let lastNudge: { id: number; at: number } | null = null;

function onLoad(loaded: LoadedImage) {
  image.value?.bitmap.close();
  image.value = loaded;
  operations.value = createOperationsState();
  selectedId.value = null;
  lastNudge = null;
}

function onAdd(region: Region) {
  operations.value = addOperation(operations.value, region);
  selectedId.value = operations.value.operations.at(-1)?.id ?? null;
  lastNudge = null;
}

function addCentered() {
  if (!image.value) return;
  const { width, height } = image.value.bitmap;
  const w = Math.min(width, Math.max(MIN_REGION_SIZE, Math.round(width / 5)));
  const h = Math.min(height, Math.max(MIN_REGION_SIZE, Math.round(height / 5)));
  if (w < MIN_REGION_SIZE || h < MIN_REGION_SIZE) return;
  onAdd({
    x: Math.round((width - w) / 2),
    y: Math.round((height - h) / 2),
    width: w,
    height: h,
  });
  preview.value?.focus();
}

// Key presses on the same region inside the window share one undo entry.
function edit(
  id: number,
  nudge: boolean,
  change: (state: OperationsState, bounds: ImageBitmap) => OperationsState,
) {
  if (!image.value) return;
  const before = operations.value;
  const after = change(before, image.value.bitmap);
  const now = performance.now();
  const merge =
    nudge && lastNudge?.id === id && now - lastNudge.at < NUDGE_WINDOW_MS;
  operations.value = merge ? mergeHistory(before, after) : after;
  lastNudge = nudge ? { id, at: now } : null;
}

function onMove(id: number, dx: number, dy: number, nudge = false) {
  edit(id, nudge, (state, bounds) => moveOperation(state, id, dx, dy, bounds));
}

function onResize(id: number, handle: Handle, point: Point, nudge = false) {
  edit(id, nudge, (state, bounds) =>
    resizeOperation(state, id, handle, point, bounds),
  );
}

function doUndo() {
  restoreSelection(undo(operations.value));
}

function doRedo() {
  restoreSelection(redo(operations.value));
}

// Select the region an undo or redo brought back; drop the selection if its region is gone.
function restoreSelection(next: OperationsState) {
  const known = new Set(operations.value.operations.map((item) => item.id));
  const restored = next.operations.find((item) => !known.has(item.id));
  operations.value = next;
  lastNudge = null;
  if (restored) selectedId.value = restored.id;
  else if (!next.operations.some((item) => item.id === selectedId.value)) {
    selectedId.value = null;
  }
}

function deleteSelected() {
  const id = selectedId.value;
  if (id === null) return;
  operations.value = deleteOperation(operations.value, id);
  selectedId.value = null;
  lastNudge = null;
}

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  );
}

function onKeydown(event: KeyboardEvent) {
  if (!image.value || isEditable(event.target)) return;
  const modifier = event.ctrlKey || event.metaKey;
  if (modifier && event.key.toLowerCase() === "z") {
    event.preventDefault();
    if (event.shiftKey) doRedo();
    else doUndo();
    return;
  }
  if (
    !modifier &&
    (event.key === "Delete" || event.key === "Backspace") &&
    selectedId.value !== null
  ) {
    event.preventDefault();
    deleteSelected();
  }
}

onMounted(() => window.addEventListener("keydown", onKeydown));
onBeforeUnmount(() => window.removeEventListener("keydown", onKeydown));
</script>

<template>
  <div class="page">
    <EditorHeader class="wrap" />
    <LandingPage v-if="!image" @load="onLoad" />
    <div v-else class="layout editing wrap">
      <aside class="controls">
        <fieldset class="group">
          <legend>{{ t("editor.image") }}</legend>
          <ImageInput compact @load="onLoad" @dragging="dragging = $event" />
        </fieldset>
        <fieldset class="group">
          <legend>{{ t("editor.regions") }}</legend>
          <button type="button" @click="addCentered">
            {{ t("operations.add") }}
          </button>
          <div class="row">
            <button type="button" :disabled="!canUndoState" @click="doUndo">
              {{ t("operations.undo") }}
            </button>
            <button type="button" :disabled="!canRedoState" @click="doRedo">
              {{ t("operations.redo") }}
            </button>
          </div>
          <button
            type="button"
            :disabled="selectedId === null"
            @click="deleteSelected"
          >
            {{ t("operations.delete") }}
          </button>
          <p class="count">
            {{ t("operations.count", { count: operations.operations.length }) }}
          </p>
          <p id="region-hint" class="hint">{{ t("operations.hint") }}</p>
          <p class="visually-hidden" role="status" data-testid="selection">
            {{
              selectedIndex >= 0
                ? t("operations.selected", {
                    index: selectedIndex + 1,
                    total: operations.operations.length,
                  })
                : ""
            }}
          </p>
        </fieldset>
        <fieldset class="group">
          <legend>{{ t("editor.cover") }}</legend>
          <p class="cover-line">{{ t("editor.solidCover") }}</p>
          <p class="hint">{{ t("editor.coverHint") }}</p>
        </fieldset>
        <ExportPanel
          :bitmap="image.bitmap"
          :name="image.name"
          :operations="operations.operations"
        />
      </aside>
      <main class="stage">
        <figure>
          <ImagePreview
            ref="preview"
            :bitmap="image.bitmap"
            :operations="operations.operations"
            :selected-id="selectedId"
            @add="onAdd"
            @select="selectedId = $event"
            @move="onMove"
            @resize="onResize"
          />
          <figcaption>{{ image.name }}</figcaption>
        </figure>
      </main>
    </div>
    <div v-if="dragging" class="drop-overlay" aria-hidden="true">
      {{ t("input.dropOverlay") }}
    </div>
  </div>
</template>
