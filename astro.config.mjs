import tailwind from "@astrojs/tailwind";
import Compress from "astro-compress";
import icon from "astro-icon";
import { defineConfig } from "astro/config";
import Color from "colorjs.io";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import rehypeKatex from "rehype-katex";
import rehypeSlug from "rehype-slug";
import remarkMath from "remark-math";
import remarkDirective from "remark-directive"; /* Handle directives */
import rehypeComponents from "rehype-components"; /* Render the custom directive content */
import { remarkReadingTime } from "./src/plugins/remark-reading-time.mjs";
import { remarkSlides } from "./src/plugins/remark-slides.mjs";
import { parseDirectiveNode } from "./src/plugins/remark-directive-rehype.js";
import { AdmonitionComponent } from "./src/plugins/rehype-component-admonition.mjs";
import { GithubCardComponent } from "./src/plugins/rehype-component-github-card.mjs";
import { SlideEmbedComponent } from "./src/plugins/rehype-component-slide-embed.mjs";
import svelte from "@astrojs/svelte";
import swup from '@swup/astro';
import sitemap from '@astrojs/sitemap';
import customToc from "astro-custom-toc";
import remarkLinkCard from 'remark-link-card';
import react from "@astrojs/react";
import mdx from "@astrojs/mdx";
import wasm from 'vite-plugin-wasm';
import {dataToEsm} from '@rollup/pluginutils'
import { readFileSync } from 'fs';



const oklchToHex = str => {
  const DEFAULT_HUE = 250;
  const regex = /-?\d+(\.\d+)?/g;
  const matches = str.string.match(regex);
  const lch = [matches[0], matches[1], DEFAULT_HUE];
  return new Color("oklch", lch).to("srgb").toString({
    format: "hex"
  });
};


// https://astro.build/config
export default defineConfig({
  site: "https://www.ryomak.jp",
  base: "/",
  trailingSlash: 'always',
  integrations: [tailwind(), swup({
    theme: false,
    // A deck is a standalone document (its own <html>, no site shell), so swup
    // must not swap it into the current page — those links get a full load.
    // The list at /slides/ itself is an ordinary page.
    linkSelector: 'a[href]:not([data-no-swup]):not([href^="/slides/"]), a[href="/slides/"]:not([data-no-swup])',
    animationClass: 'transition-',
    containers: ['main'],
    smoothScrolling: true,
    cache: true,
    preload: true,
    // Start with the page scripts: links clicked before an idle moment would
    // otherwise fall back to a full page load.
    loadOnIdle: false,
    accessibility: true,
    globalInstance: true
  }), icon({
    include: {
      "material-symbols": ["*"],
      "fa6-brands": ["*"],
      "fa6-regular": ["*"],
      "fa6-solid": ["*"]
    }
  }), Compress({
    Image: false,
    // Minified whitespace and comments break React hydration, and decks are
    // where server-rendered islands live. The list at /slides/ must be minified
    // like every other page, or swup sees its <head> tags as different and
    // reloads every stylesheet.
    Exclude: [file => /\/slides\/[^/]+\/index\.html$/.test(file)]
  }), svelte(), sitemap(), customToc(), react(), mdx()],
  markdown: {
    remarkPlugins: [remarkMath, remarkReadingTime, remarkDirective, parseDirectiveNode, remarkLinkCard, remarkSlides],
    rehypePlugins: [rehypeKatex, rehypeSlug, [rehypeComponents, {
      components: {
        github: GithubCardComponent,
        slide: SlideEmbedComponent,
        note: (x, y) => AdmonitionComponent(x, y, "note"),
        tip: (x, y) => AdmonitionComponent(x, y, "tip"),
        important: (x, y) => AdmonitionComponent(x, y, "important"),
        caution: (x, y) => AdmonitionComponent(x, y, "caution"),
        warning: (x, y) => AdmonitionComponent(x, y, "warning")
      }
    }], [rehypeAutolinkHeadings, {
      behavior: "append",
      properties: {
        className: ["anchor"]
      },
      content: {
        type: "element",
        tagName: "span",
        properties: {
          className: ["anchor-icon"],
          'data-pagefind-ignore': true
        },
        children: [{
          type: "text",
          value: "#"
        }]
      }
    }]]
  },
  vite: {
    plugins: [
      {
        name: 'vite-plugin-base64',
        async transform(source, id) {
          if (!id.endsWith('.wasm')) return
          const file = readFileSync(id);
          const base64 = file.toString('base64');
          const code = `data:application/wasm;base64,${base64}";`;
          return dataToEsm(code)
        },
      },
      wasm()
    ],
    css: {
      preprocessorOptions: {
        stylus: {
          define: {
            oklchToHex: oklchToHex
          }
        }
      }
    }
  }
});
