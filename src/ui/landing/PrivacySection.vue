<script setup lang="ts">
import { useTranslation } from "../../i18n";

const { t } = useTranslation();
</script>

<template>
  <section class="ruled" aria-labelledby="what-stays-on-your-device">
    <div class="device">
      <div class="main">
        <h2 id="what-stays-on-your-device">
          {{ t("landing.privacy.title") }}
        </h2>
        <p>{{ t("landing.privacy.body") }}</p>
        <h3>{{ t("landing.privacy.urlTitle") }}</h3>
        <blockquote>
          <p>{{ t("landing.privacy.urlBody") }}</p>
        </blockquote>
      </div>
      <div class="check">
        <h3>{{ t("landing.privacy.checkTitle") }}</h3>
        <ol>
          <li>
            <span>{{ t("landing.privacy.check1") }}</span>
          </li>
          <li>
            <span>{{ t("landing.privacy.check2") }}</span>
          </li>
          <li>
            <span>{{ t("landing.privacy.check3") }}</span>
          </li>
        </ol>
        <p>{{ t("landing.privacy.checkNote") }}</p>
      </div>
    </div>
  </section>
</template>
