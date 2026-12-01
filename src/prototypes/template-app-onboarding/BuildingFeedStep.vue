<script setup lang="ts">
/**
 * "Let's build your feed..." — closing illustration: a phone with three
 * article cards floating around it.
 */
import flower from './assets/feed-flower.jpg'
import grainOverlay from './assets/feed-grain-overlay.png'
import grainSoft from './assets/feed-grain-soft.png'
import phoneInner from './assets/feed-phone-inner.svg'
import phoneOuter from './assets/feed-phone-outer.svg'
import shadow from './assets/feed-shadow.svg'
import thumbPurple from './assets/feed-thumb-purple.png'
import thumbRed from './assets/feed-thumb-red.png'
import thumbYellow from './assets/feed-thumb-yellow.png'

/** b = black square, r = red square — the "text lines" on each card. */
const LINE_1 = 'bbbrrrrbrbb'.split('')
const LINE_2 = 'rrrbbbbrb'.split('')

const CARDS = [
  { name: 'red', top: 39.65, left: 5.13, thumb: thumbRed, thumbClass: 'thumb--red' },
  { name: 'purple', top: 97.97, left: 5.18, thumb: thumbPurple, thumbClass: 'thumb--purple' },
  { name: 'yellow', top: 42.7, left: 170.61, thumb: thumbYellow, thumbClass: 'thumb--yellow' },
]
</script>

<template>
  <div class="feed-step">
    <h1 class="onb-headline feed-step__title">
      Let's build your feed...
    </h1>

    <div
      class="feed-art"
      aria-hidden="true"
    >
      <img
        class="feed-art__flower"
        :src="flower"
        alt=""
      >
      <img
        class="feed-art__shadow"
        :src="shadow"
        alt=""
      >
      <img
        class="feed-art__phone-outer"
        :src="phoneOuter"
        alt=""
      >
      <img
        class="feed-art__phone-inner"
        :src="phoneInner"
        alt=""
      >

      <div
        v-for="(card, i) in CARDS"
        :key="card.name"
        class="feed-card"
        :style="{ top: `${card.top}px`, left: `${card.left}px`, animationDelay: `${i * 0.4}s` }"
      >
        <div
          class="feed-card__thumb"
          :class="card.thumbClass"
          :style="{
            '--thumb': `url(${card.thumb})`,
            '--grain': `url(${card.name === 'yellow' ? grainOverlay : grainSoft})`,
          }"
        />
        <div class="feed-card__lines">
          <div class="feed-card__line">
            <span
              v-for="(c, j) in LINE_1"
              :key="j"
              :class="`px px--${c}`"
            />
          </div>
          <div class="feed-card__line">
            <span
              v-for="(c, j) in LINE_2"
              :key="j"
              :class="`px px--${c}`"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.feed-step {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: center;
  gap: 16px;
  padding: 80px 24px 91px;
  color: var(--color-base);
}

.feed-art {
  position: relative;
  align-self: center;
  width: 240px;
  height: 183.1px;
}

/* The flower is part of the source illustration but sits behind the phone. */
.feed-art__flower {
  position: absolute;
  top: 56.4px;
  left: 76.15px;
  width: 70.3px;
  height: 70.3px;
  object-fit: cover;
}

.feed-art__shadow {
  position: absolute;
  top: 154.65px;
  left: 65.77px;
  width: 111.57px;
  height: 18.35px;
}

.feed-art__phone-outer {
  position: absolute;
  top: 16.68px;
  left: 75.86px;
  width: 89.19px;
  height: 150.44px;
}

.feed-art__phone-inner {
  position: absolute;
  top: 35.12px;
  left: 82.65px;
  width: 73.96px;
  height: 124.48px;
}

.feed-card {
  position: absolute;
  display: flex;
  align-items: center;
  gap: 2.93px;
  width: 65.17px;
  box-sizing: border-box;
  padding: 5.86px 2.93px;
  border: 0.586px solid #000;
  border-radius: 5.86px;
  background-color: #e9e7c4;
  animation: feed-card-float 2.4s ease-in-out infinite;
}

@keyframes feed-card-float {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-4px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .feed-card {
    animation: none;
  }
}

.feed-card__thumb {
  position: relative;
  flex-shrink: 0;
  width: 17.57px;
  height: 17.57px;
  box-sizing: border-box;
  overflow: hidden;
  border: 0.586px solid #000;
  border-radius: 2.93px;
  background-color: #fff;
  background-image: var(--thumb);
  background-size: cover;
}

.thumb--purple {
  background-position: 0 0;
  background-size: 121.66% 216.32%;
}

.thumb--yellow {
  background-position: 74% 50%;
  background-size: 204.22% 177.42%;
}

.feed-card__thumb::after {
  content: '';
  position: absolute;
  inset: 0;
  background-image: var(--grain);
  background-size: 366px 366px;
  mix-blend-mode: soft-light;
}

.thumb--yellow::after {
  mix-blend-mode: overlay;
}

.feed-card__lines {
  display: flex;
  flex-direction: column;
  gap: 2.93px;
}

.feed-card__line {
  display: flex;
}

.px {
  width: 3.07px;
  height: 3.07px;
}

.px--b {
  background-color: #000;
}

.px--r {
  background-color: #fd7865;
}
</style>
