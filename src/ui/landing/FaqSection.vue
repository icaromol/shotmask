<script setup lang="ts">
import { useTranslation } from "../../i18n";

const { t } = useTranslation();

const questions = [
  "upload",
  "ready",
  "recover",
  "formats",
  "load",
  "open",
  "cost",
] as const;
</script>

<template>
  <section aria-labelledby="questions">
    <div class="faq">
      <h2 id="questions">{{ t("landing.faq.title") }}</h2>
      <div class="faq-list">
        <details v-for="(question, index) in questions" :key="question" :open="index === 0">
          <summary>
            <h3>{{ t(`landing.faq.${question}.q`) }}</h3>
          </summary>
          <p>{{ t(`landing.faq.${question}.a`) }}</p>
        </details>
      </div>
    </div>
  </section>
</template>
