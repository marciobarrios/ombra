<!--
The gallery's and the album's stroked icons, from one path. Decorative: the button around it has the
name.
-->
<script setup lang="ts">
defineProps<{ path: string }>();
</script>

<template>
  <svg viewBox="0 0 20 20" class="size-5" aria-hidden="true">
    <path
      :d="path"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
</template>
