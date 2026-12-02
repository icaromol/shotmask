<script setup lang="ts">
import { useTranslation } from "../../i18n";

const { t } = useTranslation();

const steps = [
  { key: "load", rank: 1, available: true },
  { key: "find", rank: 2, available: false },
  { key: "cover", rank: 3, available: false },
  { key: "export", rank: 4, available: false },
] as const;
</script>

<template>
  <section class="ruled" aria-labelledby="how-it-works">
    <div class="how">
      <div class="section-head">
        <h2 id="how-it-works">{{ t("landing.how.title") }}</h2>
        <p>{{ t("landing.how.intro") }}</p>
      </div>
      <ol class="stepper">
        <li v-for="step in steps" :key="step.key">
          <span class="tally" aria-hidden="true">
            <i v-for="block in step.rank" :key="block"></i>
          </span>
          <strong>{{ t(`landing.how.${step.key}.title`) }}</strong>
          <span class="step-line">
            {{ t(`landing.how.${step.key}.summary`) }}
          </span>
          <span class="badge" :class="{ available: step.available }">
            {{
              step.available
                ? t("landing.how.available")
                : t("landing.how.development")
            }}
          </span>
          <details class="step-more">
            <summary
              :aria-label="
                t('landing.how.readMore', {
                  step: t(`landing.how.${step.key}.title`),
                })
              "
            >
              {{ t("landing.how.more") }}
            </summary>
            <p>{{ t(`landing.how.${step.key}.detail`) }}</p>
          </details>
        </li>
      </ol>
    </div>
  </section>
</template>
