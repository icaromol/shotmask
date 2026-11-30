<script setup lang="ts">
import { onMounted, ref, watch } from "vue";

const props = defineProps<{ bitmap: ImageBitmap }>();
const canvas = ref<HTMLCanvasElement | null>(null);

function draw() {
  const element = canvas.value;
  if (!element) return;
  element.width = props.bitmap.width;
  element.height = props.bitmap.height;
  element.getContext("2d")?.drawImage(props.bitmap, 0, 0);
}

onMounted(draw);
watch(() => props.bitmap, draw);
</script>

<template>
  <canvas ref="canvas" class="preview"></canvas>
</template>
