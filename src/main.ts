import { createApp } from "vue";
import { i18n, savedLocale, setLocale } from "./i18n";
import { resolveLocale } from "./i18n/locales";
import AppShell from "./ui/AppShell.vue";
import "./ui/landing.css";
import "./ui/style.css";

await setLocale(resolveLocale(savedLocale(), navigator.languages));
createApp(AppShell).use(i18n).mount("#app");
