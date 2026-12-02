<script setup lang="ts">
import logoDark from "../assets/logo/shotmask-horizontal-dark.png";
import logoLight from "../assets/logo/shotmask-horizontal-light.png";
import { useTranslation } from "../i18n";
import LanguageSelect from "./LanguageSelect.vue";
import ThemeSelect from "./ThemeSelect.vue";

const { t } = useTranslation();
const repository = "https://github.com/icaromol/shotmask";
</script>

<template>
  <header class="top">
    <h1 class="logo">
      <a class="logo-link" href="/">
        <img class="logo-light" :src="logoLight" alt="" />
        <img class="logo-dark" :src="logoDark" alt="" />
        <span class="visually-hidden">{{ t("app.title") }}</span>
      </a>
    </h1>
    <ThemeSelect />
    <LanguageSelect />
    <!-- biome-ignore lint/a11y/useAnchorContent: the icon is the content; aria-label names the link. -->
    <a
      class="github"
      :href="repository"
      rel="noopener"
      :aria-label="t('app.github')"
    >
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d="M6.766 11.328c-2.063-.25-3.516-1.734-3.516-3.656 0-.781.281-1.625.75-2.188-.203-.515-.172-1.609.063-2.062.625-.078 1.468.25 1.968.703.594-.187 1.219-.281 1.985-.281.765 0 1.39.094 1.953.265.484-.437 1.344-.765 1.969-.687.218.422.25 1.515.046 2.047.5.593.766 1.39.766 2.203 0 1.922-1.453 3.375-3.547 3.64.531.344.89 1.094.89 1.954v1.625c0 .468.391.734.86.547C13.781 14.359 16 11.53 16 8.03 16 3.61 12.406 0 7.984 0 3.563 0 0 3.61 0 8.031a7.88 7.88 0 0 0 5.172 7.422c.422.156.828-.125.828-.547v-1.25c-.219.094-.5.156-.75.156-1.031 0-1.64-.562-2.078-1.609-.172-.422-.36-.672-.719-.719-.187-.015-.25-.093-.25-.187 0-.188.313-.328.625-.328.453 0 .844.281 1.25.86.313.452.64.655 1.031.655s.641-.14 1-.5c.266-.265.47-.5.657-.656" />
      </svg>
    </a>
  </header>
</template>

<style scoped>
.top {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 64px;
  padding: 0 16px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--surface);
}

.logo {
  margin: 0 auto 0 0;
  font-size: 0;
}

.logo-link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
}

.logo img {
  display: block;
  width: auto;
  height: 32px;
}

.logo-dark {
  display: none;
}

:root.dark .logo-light {
  display: none;
}

:root.dark .logo-dark {
  display: block;
}

.github {
  display: grid;
  flex: none;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: var(--radius);
  color: var(--text);
}

.github svg {
  width: 20px;
  height: 20px;
  fill: currentColor;
}

@media (hover: hover) {
  .github:hover {
    background: var(--bg);
  }
}

@media (max-width: 719px) {
  .top {
    min-height: 56px;
    gap: 4px;
    padding: 0 8px 0 16px;
  }

  .logo img {
    height: 28px;
  }

  .github {
    width: 44px;
    height: 44px;
  }
}
</style>
