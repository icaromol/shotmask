<script setup lang="ts">
import { useTranslation } from "../../i18n";

const { t } = useTranslation();
const repository = "https://github.com/icaromol/shotmask";
</script>

<template>
  <section aria-labelledby="at-a-glance">
    <h2 id="at-a-glance" class="visually-hidden">
      {{ t("landing.glance.title") }}
    </h2>
    <ul class="glance">
      <li class="private">
        <span class="glyph" aria-hidden="true"></span>
        <h3>{{ t("landing.glance.private.title") }}</h3>
        <p>{{ t("landing.glance.private.body") }}</p>
      </li>
      <li class="browser">
        <span class="glyph" aria-hidden="true"></span>
        <h3>{{ t("landing.glance.browser.title") }}</h3>
        <p>{{ t("landing.glance.browser.body") }}</p>
      </li>
      <li class="formats">
        <span class="glyph" aria-hidden="true"></span>
        <h3>{{ t("landing.glance.formats.title") }}</h3>
        <p>{{ t("landing.glance.formats.body") }}</p>
      </li>
      <li class="free">
        <span class="glyph" aria-hidden="true"></span>
        <h3>{{ t("landing.glance.free.title") }}</h3>
        <p>
          {{ t("landing.glance.free.body") }}
          <a :href="repository" rel="noopener">
            {{ t("landing.glance.free.link") }}
          </a>
        </p>
      </li>
    </ul>
  </section>
</template>
