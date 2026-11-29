<script setup lang="ts">
import { useTranslation } from "../i18n";
import LanguageSelect from "./LanguageSelect.vue";

const { t } = useTranslation();
</script>

<template>
  <main>
    <LanguageSelect />
    <h1>{{ t("app.title") }}</h1>
  </main>
</template>
