<script setup lang="ts">
import { useTranslation } from "../../i18n";
import type { LoadedImage } from "../../input/load-image";
import ImageInput from "../ImageInput.vue";
import AtGlance from "./AtGlance.vue";
import ClosingSection from "./ClosingSection.vue";
import CoversSection from "./CoversSection.vue";
import FaqSection from "./FaqSection.vue";
import HowItWorks from "./HowItWorks.vue";
import PrivacySection from "./PrivacySection.vue";
import RedactionBand from "./RedactionBand.vue";
import SiteFooter from "./SiteFooter.vue";
import UseCases from "./UseCases.vue";

defineEmits<{ load: [image: LoadedImage] }>();

const { t } = useTranslation();
</script>

<template>
  <main>
    <div class="hero-grid wrap">
      <header class="hero">
        <h2 class="hero-title">{{ t("landing.hero.title") }}</h2>
        <p class="lede">{{ t("landing.hero.lede") }}</p>
        <p class="status-line">{{ t("landing.hero.status") }}</p>
      </header>
      <div class="app">
        <ImageInput @load="$emit('load', $event)" />
      </div>
    </div>

    <div class="copy wrap">
      <AtGlance />
      <HowItWorks />
      <UseCases />
      <CoversSection />
      <PrivacySection />
      <RedactionBand />
      <FaqSection />
      <ClosingSection />
    </div>
  </main>

  <SiteFooter />
</template>
