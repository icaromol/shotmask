<script setup lang="ts">
import { useTranslation } from "../../i18n";

const { t } = useTranslation();
const repository = "https://github.com/icaromol/shotmask";
const sister = "https://github.com/icaromol/blur-my-image-online-and-free";
</script>

<template>
  <footer class="site-footer wrap">
    <nav aria-label="Links">
      <ul>
        <li>
          <a :href="repository" rel="noopener">
            {{ t("landing.footer.github") }}
          </a>
        </li>
        <li>
          <a :href="sister" rel="noopener">
            {{ t("landing.footer.sister") }}
          </a>
        </li>
      </ul>
    </nav>
  </footer>
</template>
