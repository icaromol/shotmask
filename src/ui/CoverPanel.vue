<script setup lang="ts">
import { ref, watch } from "vue";
import { useTranslation } from "../i18n";
import { BLACK, type CoverType, WHITE } from "./operations";

const props = defineProps<{
  type: CoverType;
  color: string;
  label: string;
  labelDropped: boolean;
  regionCount: number;
}>();

const emit = defineEmits<{
  chooseType: [type: CoverType];
  choose: [color: string];
  changeLabel: [text: string];
  applyAll: [];
}>();

const { t } = useTranslation();
const custom = ref("#2563eb");

const types = ["solid", "label", "hatch"] as const;

const COLORS = { black: BLACK, white: WHITE } as const;
const presets = ["black", "white"] as const;

type Choice = (typeof presets)[number] | "custom";

function choiceOf(color: string): Choice {
  return presets.find((preset) => COLORS[preset] === color) ?? "custom";
}

// Explicit, because a custom colour can equal black or white and must still show as Custom.
const choice = ref<Choice>(choiceOf(props.color));

watch(
  () => props.color,
  (color) => {
    if (choice.value === "custom" && color === custom.value) return;
    choice.value = choiceOf(color);
    if (choice.value === "custom") custom.value = color;
  },
);

function choosePreset(preset: (typeof presets)[number]) {
  choice.value = preset;
  emit("choose", COLORS[preset]);
}

function chooseCustom() {
  choice.value = "custom";
  emit("choose", custom.value);
}

function pickCustom(event: Event) {
  custom.value = (event.target as HTMLInputElement).value;
  chooseCustom();
}
</script>

<template>
  <fieldset class="group">
    <legend>{{ t("editor.cover") }}</legend>
    <div class="segmented wrap-items" role="radiogroup" :aria-label="t('cover.type')">
      <label v-for="kind in types" :key="kind" :class="{ selected: type === kind }">
        <input
          type="radio"
          name="cover-type"
          :checked="type === kind"
          @change="emit('chooseType', kind)"
        />
        {{ t(`cover.${kind}`) }}
      </label>
    </div>
    <label v-if="type === 'label'" class="field">
      {{ t("cover.labelText") }}
      <input
        type="text"
        maxlength="64"
        :value="label"
        @input="emit('changeLabel', ($event.target as HTMLInputElement).value)"
      />
    </label>
    <div class="segmented wrap-items" role="radiogroup" :aria-label="t('cover.color')">
      <label
        v-for="preset in presets"
        :key="preset"
        :class="{ selected: choice === preset }"
      >
        <input
          type="radio"
          name="cover-color"
          :checked="choice === preset"
          @change="choosePreset(preset)"
        />
        <span class="swatch" :style="{ background: COLORS[preset] }" aria-hidden="true"></span>
        {{ t(`cover.${preset}`) }}
      </label>
      <div :class="{ selected: choice === 'custom' }">
        <label>
          <input
            type="radio"
            name="cover-color"
            :checked="choice === 'custom'"
            @change="chooseCustom"
          />
          {{ t("cover.custom") }}
        </label>
        <input
          type="color"
          :value="custom"
          :aria-label="t('cover.customColor')"
          @change="pickCustom"
        />
      </div>
    </div>
    <p v-if="type === 'label' && labelDropped" class="hint" role="status">
      {{ t("cover.labelDropped") }}
    </p>
    <button
      type="button"
      :disabled="regionCount === 0"
      @click="emit('applyAll')"
    >
      {{ t("cover.applyAll") }}
    </button>
    <p class="hint">{{ t("cover.hint") }}</p>
  </fieldset>
</template>
