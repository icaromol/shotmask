<script setup lang="ts">
import { useTranslation } from "../../i18n";

const { t } = useTranslation();

const covers = [
  { key: "solid", available: true },
  { key: "label", available: false },
  { key: "replacement", available: false },
  { key: "stripes", available: false },
  { key: "blur", available: false },
] as const;
</script>

<template>
  <section class="ruled" aria-labelledby="covers">
    <div class="section-head">
      <h2 id="covers">{{ t("landing.covers.title") }}</h2>
      <p>{{ t("landing.covers.intro") }}</p>
    </div>
    <ul class="covers">
      <li v-for="cover in covers" :key="cover.key">
        <h3>{{ t(`landing.covers.${cover.key}.title`) }}</h3>
        <p>{{ t(`landing.covers.${cover.key}.body`) }}</p>
        <span class="badge" :class="{ available: cover.available }">
          {{
            cover.available
              ? t("landing.covers.available")
              : t("landing.covers.planned")
          }}
        </span>
      </li>
    </ul>
  </section>
</template>
