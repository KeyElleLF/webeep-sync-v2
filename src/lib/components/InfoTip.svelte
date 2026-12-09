<script lang="ts">
  // An "i" that shows an explanation on hover or keyboard focus. The explanation is placed in the
  // window (position: fixed) from where the "i" is, so a scrolling pane never cuts it and it never
  // leaves the window: it opens below and to the right, moves left near the right edge, and goes
  // above when there is no room below.
  import { t } from "$lib/i18n/index.svelte";

  interface Props {
    text: string;
    /** Accessible name of the icon; a generic "Information" (translated) when missing. */
    label?: string;
  }

  let { text, label }: Props = $props();
  const id = `tip-${Math.random().toString(36).slice(2, 9)}`;
  /** Distance from the window's edges and from the "i". */
  const MARGIN = 8;
  const GAP = 8;

  let icon = $state<HTMLElement>();
  let tip = $state<HTMLElement>();
  let open = $state(false);
  let left = $state(0);
  let top = $state(0);
  let above = $state(false);

  function place() {
    if (!icon || !tip) return;
    const r = icon.getBoundingClientRect();
    const width = tip.offsetWidth;
    const height = tip.offsetHeight;
    left = Math.max(MARGIN, Math.min(r.left - MARGIN, innerWidth - width - MARGIN));
    above = r.bottom + GAP + height > innerHeight - MARGIN && r.top - GAP - height >= MARGIN;
    top = above ? r.top - GAP - height : r.bottom + GAP;
  }

  function show() {
    place();
    open = true;
  }

  // While it is open, it follows the "i" when a pane scrolls or the window changes size.
  $effect(() => {
    if (!open) return;
    const options = { capture: true, passive: true };
    addEventListener("scroll", place, options);
    addEventListener("resize", place, options);
    return () => {
      removeEventListener("scroll", place, options);
      removeEventListener("resize", place, options);
    };
  });
</script>

<span
  class="wrap"
  role="presentation"
  onpointerenter={show}
  onpointerleave={() => (open = false)}
  onfocusin={show}
  onfocusout={() => (open = false)}
>
  <span
    class="icon"
    tabindex="0"
    role="button"
    aria-label={label ?? t("common.info")}
    aria-describedby={id}
    bind:this={icon}>i</span
  >
  <span
    class="tip"
    class:above
    role="tooltip"
    {id}
    bind:this={tip}
    style:left="{left}px"
    style:top="{top}px">{text}</span
  >
</span>

<style>
  .wrap {
    display: inline-flex;
  }

  .icon {
    display: inline-grid;
    place-items: center;
    width: 18px;
    height: 18px;
    border: 1px solid var(--accent);
    border-radius: 50%;
    color: var(--accent);
    font-size: var(--fs-sm);
    font-weight: 600;
    cursor: help;
    transition:
      background-color var(--t-out) var(--ease),
      color var(--t-out) var(--ease);
  }

  .icon:hover,
  .icon:focus-visible {
    background: var(--accent-strong);
    border-color: var(--accent-strong);
    color: var(--on-accent);
    transition-duration: var(--t-in);
  }

  .icon:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .tip {
    position: fixed;
    z-index: 50;
    box-sizing: border-box;
    width: 340px;
    max-width: calc(100vw - 16px);
    padding: 10px 12px;
    border: 1px solid var(--border);
    border-radius: var(--r-md);
    background: #1a1a1a;
    color: var(--text);
    font-size: var(--fs-sm);
    font-weight: 400;
    line-height: 1.5;
    text-align: left;
    white-space: normal;
    box-shadow: var(--shadow-pop);
    visibility: hidden;
    opacity: 0;
    transform: translateY(-4px);
    transition:
      opacity var(--t-out) var(--ease),
      transform var(--t-out) var(--ease),
      visibility 0s linear var(--t-out);
    pointer-events: none;
  }

  .tip.above {
    transform: translateY(4px);
  }

  /* Shown after a short pause, so passing over the "i" does not flash it. */
  .wrap:hover .tip,
  .icon:focus-visible + .tip {
    visibility: visible;
    opacity: 1;
    transform: none;
    transition:
      opacity 160ms var(--ease) 120ms,
      transform 160ms var(--ease) 120ms,
      visibility 0s linear 120ms;
  }
</style>
