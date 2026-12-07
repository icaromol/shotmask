<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import type { Found } from "../detect/find";
import { useTranslation } from "../i18n";
import type { LoadedImage } from "../input/load-image";
import CoverPanel from "./CoverPanel.vue";
import DetectPanel from "./DetectPanel.vue";
import EditorHeader from "./EditorHeader.vue";
import ExportPanel from "./ExportPanel.vue";
import ImageInput from "./ImageInput.vue";
import ImagePreview from "./ImagePreview.vue";
import LandingPage from "./landing/LandingPage.vue";
import {
  addOperation,
  applyNudge,
  canRedo,
  canUndo,
  createOperationsState,
  DEFAULT_COVER,
  deleteOperation,
  type Handle,
  MIN_REGION_SIZE,
  moveOperation,
  type Nudge,
  type OperationsState,
  type Point,
  type Region,
  redo,
  resizeOperation,
  setAllCovers,
  setCover,
  solidCover,
  undo,
} from "./operations";
import { addOperations, isCovered, type Proposal } from "./proposals";

const { t } = useTranslation();
const image = ref<LoadedImage | null>(null);
const operations = ref<OperationsState>(createOperationsState());
const selectedId = ref<number | null>(null);
const coverColor = ref(DEFAULT_COVER.color);
const proposals = ref<Proposal[]>([]);
const activeProposalId = ref<number | null>(null);
const detecting = ref(false);
const dragging = ref(false);
const preview = ref<InstanceType<typeof ImagePreview> | null>(null);

const canUndoState = computed(() => canUndo(operations.value));
const canRedoState = computed(() => canRedo(operations.value));
const selectedIndex = computed(() =>
  operations.value.operations.findIndex(
    (operation) => operation.id === selectedId.value,
  ),
);

// The panel shows the colour of the selected region, so choosing it again can change that region.
const selectedColor = computed(
  () =>
    operations.value.operations.find(
      (operation) => operation.id === selectedId.value,
    )?.cover.color,
);
watch(selectedColor, (color) => {
  if (color) coverColor.value = color;
});

let lastNudge: Nudge | null = null;
let nextProposalId = 1;

function onLoad(loaded: LoadedImage) {
  image.value?.bitmap.close();
  image.value = loaded;
  operations.value = createOperationsState();
  selectedId.value = null;
  proposals.value = [];
  activeProposalId.value = null;
  detecting.value = false;
  lastNudge = null;
}

function onAdd(region: Region) {
  operations.value = addOperation(
    operations.value,
    region,
    solidCover(coverColor.value),
  );
  selectedId.value = operations.value.operations.at(-1)?.id ?? null;
  lastNudge = null;
}

function onFound(found: Found[]) {
  const covers = operations.value.operations.map((item) => item.region);
  proposals.value = found
    .filter((item) => !isCovered(item.box, covers))
    .map((item) => ({
      id: nextProposalId++,
      category: item.category,
      region: item.box,
    }));
  activeProposalId.value = null;
}

function acceptProposal(id: number) {
  const proposal = proposals.value.find((item) => item.id === id);
  if (!proposal) return;
  operations.value = addOperation(
    operations.value,
    proposal.region,
    solidCover(coverColor.value),
  );
  proposals.value = proposals.value.filter((item) => item.id !== id);
  lastNudge = null;
}

function dismissProposal(id: number) {
  proposals.value = proposals.value.filter((item) => item.id !== id);
}

function acceptAllProposals() {
  operations.value = addOperations(
    operations.value,
    proposals.value.map((item) => item.region),
    solidCover(coverColor.value),
  );
  proposals.value = [];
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

function edit(
  id: number,
  nudge: boolean,
  change: (state: OperationsState, bounds: ImageBitmap) => OperationsState,
) {
  if (!image.value) return;
  const before = operations.value;
  const after = change(before, image.value.bitmap);
  if (nudge) {
    const result = applyNudge(before, after, id, lastNudge, performance.now());
    operations.value = result.state;
    lastNudge = result.nudge;
    return;
  }
  operations.value = after;
  if (after !== before) lastNudge = null;
}

function onMove(id: number, dx: number, dy: number, nudge = false) {
  edit(id, nudge, (state, bounds) => moveOperation(state, id, dx, dy, bounds));
}

function onResize(id: number, handle: Handle, point: Point, nudge = false) {
  edit(id, nudge, (state, bounds) =>
    resizeOperation(state, id, handle, point, bounds),
  );
}

function chooseColor(color: string) {
  coverColor.value = color;
  if (selectedId.value !== null) {
    operations.value = setCover(
      operations.value,
      selectedId.value,
      solidCover(color),
    );
    lastNudge = null;
  }
}

function applyColorToAll() {
  operations.value = setAllCovers(
    operations.value,
    solidCover(coverColor.value),
  );
  lastNudge = null;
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

const NON_TEXT_INPUTS = new Set(["radio", "checkbox", "color"]);

function isEditable(target: EventTarget | null, narrow = false): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (
    narrow &&
    target instanceof HTMLInputElement &&
    NON_TEXT_INPUTS.has(target.type)
  ) {
    return false;
  }
  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  );
}

function onKeydown(event: KeyboardEvent) {
  if (!image.value) return;
  const modifier = event.ctrlKey || event.metaKey;
  if (modifier && event.key.toLowerCase() === "z") {
    if (isEditable(event.target, true)) return;
    event.preventDefault();
    if (event.shiftKey) doRedo();
    else doUndo();
    return;
  }
  if (
    !modifier &&
    (event.key === "Delete" || event.key === "Backspace") &&
    selectedId.value !== null &&
    !isEditable(event.target)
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
        <DetectPanel
          :bitmap="image.bitmap"
          :proposals="proposals"
          @running="detecting = $event"
          @found="onFound"
          @accept="acceptProposal"
          @dismiss="dismissProposal"
          @accept-all="acceptAllProposals"
          @dismiss-all="proposals = []"
          @highlight="activeProposalId = $event"
        />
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
        <CoverPanel
          :color="coverColor"
          :region-count="operations.operations.length"
          @choose="chooseColor"
          @apply-all="applyColorToAll"
        />
        <ExportPanel
          :bitmap="image.bitmap"
          :name="image.name"
          :operations="operations.operations"
          :pending="proposals.length"
          :detecting="detecting"
        />
      </aside>
      <main class="stage">
        <figure>
          <ImagePreview
            ref="preview"
            :bitmap="image.bitmap"
            :operations="operations.operations"
            :selected-id="selectedId"
            :proposals="proposals"
            :active-proposal-id="activeProposalId"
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
