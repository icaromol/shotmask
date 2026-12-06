<script setup lang="ts">
import { useTranslation } from "../../i18n";

const { t } = useTranslation();

const cases = ["token", "password", "personal", "env"] as const;
</script>

<template>
  <section class="ruled" aria-labelledby="what-people-hide">
    <div class="section-head">
      <h2 id="what-people-hide">{{ t("landing.useCases.title") }}</h2>
      <p>{{ t("landing.useCases.intro") }}</p>
    </div>
    <ul class="use-cases">
      <li v-for="item in cases" :key="item">
        <h3>{{ t(`landing.useCases.${item}.title`) }}</h3>
        <p>{{ t(`landing.useCases.${item}.body`) }}</p>
      </li>
    </ul>
    <p class="use-cases-note">{{ t("landing.useCases.manualNote") }}</p>
  </section>
</template>
