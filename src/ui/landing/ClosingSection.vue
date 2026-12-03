<script setup lang="ts">
import logoDark from "../../assets/logo/shotmask-vertical-dark.png";
import logoLight from "../../assets/logo/shotmask-vertical-light.png";
import { useTranslation } from "../../i18n";

const { t } = useTranslation();
</script>

<template>
  <div class="closing">
    <span class="closing-mark" aria-hidden="true">
      <img class="logo-light" :src="logoLight" alt="" />
      <img class="logo-dark" :src="logoDark" alt="" />
    </span>
    <p>{{ t("landing.closing.text") }}</p>
  </div>
</template>
