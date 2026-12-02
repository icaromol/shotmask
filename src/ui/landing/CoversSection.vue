<script setup lang="ts">
import { useTranslation } from "../../i18n";

const { t } = useTranslation();

const covers = [
  "solid",
  "label",
  "replacement",
  "stripes",
  "blur",
] as const;
</script>

<template>
  <section class="ruled" aria-labelledby="covers">
    <div class="section-head">
      <h2 id="covers">{{ t("landing.covers.title") }}</h2>
      <p>{{ t("landing.covers.intro") }}</p>
    </div>
    <ul class="covers">
      <li v-for="cover in covers" :key="cover">
        <h3>{{ t(`landing.covers.${cover}.title`) }}</h3>
        <p>{{ t(`landing.covers.${cover}.body`) }}</p>
        <span class="badge">{{ t("landing.covers.status") }}</span>
      </li>
    </ul>
  </section>
</template>
