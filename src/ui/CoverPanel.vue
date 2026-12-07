<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useTranslation } from "../i18n";
import { BLACK, WHITE } from "./operations";

const props = defineProps<{
  color: string;
  regionCount: number;
}>();

const emit = defineEmits<{
  choose: [color: string];
  applyAll: [];
}>();

const { t } = useTranslation();
const custom = ref("#2563eb");

const COLORS = { black: BLACK, white: WHITE } as const;
const presets = ["black", "white"] as const;

const choice = computed(
  () => presets.find((preset) => COLORS[preset] === props.color) ?? "custom",
);

watch(
  () => props.color,
  (color) => {
    if (choice.value === "custom") custom.value = color;
  },
);

function pickCustom(event: Event) {
  custom.value = (event.target as HTMLInputElement).value;
  emit("choose", custom.value);
}
</script>

<template>
  <fieldset class="group">
    <legend>{{ t("editor.cover") }}</legend>
    <p class="cover-line">{{ t("cover.solid") }}</p>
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
          @change="emit('choose', COLORS[preset])"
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
            @change="emit('choose', custom)"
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
