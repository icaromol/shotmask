<script setup lang="ts">
import { ref } from "vue";
import { useTranslation } from "../i18n";
import type { LoadedImage } from "../input/load-image";
import ImageInput from "./ImageInput.vue";
import ImagePreview from "./ImagePreview.vue";
import LanguageSelect from "./LanguageSelect.vue";

const { t } = useTranslation();
const image = ref<LoadedImage | null>(null);

function onLoad(loaded: LoadedImage) {
  image.value?.bitmap.close();
  image.value = loaded;
}
</script>

<template>
  <header class="topbar">
    <h1>{{ t("app.title") }}</h1>
    <LanguageSelect />
  </header>
  <main>
    <ImageInput @load="onLoad" />
    <figure v-if="image">
      <ImagePreview :bitmap="image.bitmap" />
      <figcaption>{{ image.name }}</figcaption>
    </figure>
  </main>
</template>
