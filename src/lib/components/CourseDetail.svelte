<script lang="ts">
  // The page of the course chosen in the Corsi tab, in the order a student needs it: first what is
  // used while studying (the course folder, how the last sync went, the course's links by kind),
  // then the course's settings (sync, semester, folder name), last "passed" / "ignore".
  import { untrack } from "svelte";
  import type { CourseLink, CourseRow, LinkKind, ManualState, SemesterSource } from "$lib/api";
  import { groupLinks, sectionNote } from "$lib/course-links";
  import { courseTitle } from "$lib/course-title";
  import { isActive, semesterNumber, type RowStatus } from "$lib/format";
  import { displayName, locale, t, tn, type MessageKey } from "$lib/i18n/index.svelte";
  import Icon from "./Icon.svelte";
  import InfoTip from "./InfoTip.svelte";
  import Switch from "./Switch.svelte";

  interface Props {
    course: CourseRow;
    /** Other listed courses of the same teaching (affected by passed/ignored too). */
    siblings: number;
    /** Settings are off (a sync or another action is running); links and folder stay usable. */
    disabled: boolean;
    /** A sync is running: says why the settings are off. */
    syncRunning: boolean;
    status: RowStatus | null;
    syncing: boolean;
    /** When the last sync of this session ended (Unix seconds). */
    lastSync: number | null;
    links: CourseLink[];
    ontoggle: (course: CourseRow, selected: boolean) => void;
    onrename: (course: CourseRow, folder: string) => void;
    onstate: (course: CourseRow, state: ManualState | null) => void;
    onsemester: (course: CourseRow, semester: 1 | 2 | null) => void;
    onfolder: (courseId: number) => void;
    onopenlink: (link: CourseLink) => void;
  }

  let {
    course,
    siblings,
    disabled,
    syncRunning,
    status,
    syncing,
    lastSync,
    links,
    ontoggle,
    onrename,
    onstate,
    onsemester,
    onfolder,
    onopenlink,
  }: Props = $props();

  /** File names listed before "and N more". */
  const MAX_FILES = 8;
  const SOURCES: Record<SemesterSource, MessageKey> = {
    manual: "courses.sourceShort.manual",
    studyPlan: "courses.sourceShort.studyPlan",
    fileDates: "courses.sourceShort.fileDates",
    startDate: "courses.sourceShort.startDate",
  };
  const STATE_NOTES: Partial<Record<CourseRow["state"], MessageKey>> = {
    passed: "courses.statePassed",
    ignored: "courses.stateIgnored",
    past: "courses.statePast",
  };
  const GROUP_TITLES: Record<LinkKind, MessageKey> = {
    material: "links.group.material",
    recording: "links.group.recording",
    other: "links.group.other",
  };

  let editing = $state(false);
  let draft = $state("");
  let confirming = $state(false);
  let showFiles = $state(false);
  /** "Other links" starts closed, unless the teacher just added one (the page is re-created per
   *  course, so this is decided once per course and opening a link does not close the group). */
  let otherOpen = $state(untrack(() => links.some((l) => l.kind === "other" && !l.seen)));

  const name = $derived(courseTitle(course.name));
  const active = $derived(isActive(course.state));
  const retired = $derived(course.state === "passed" || course.state === "ignored");
  const groups = $derived(groupLinks(links));
  const meta = $derived(
    [
      course.teachers.join(", "),
      course.academicYear,
      course.section,
      course.code ? t("courses.code", { code: course.code }) : null,
    ]
      .filter(Boolean)
      .join(" · "),
  );
  const semesterChoice = $derived(
    course.semester?.source === "manual"
      ? course.semester.semester === "first"
        ? "1"
        : "2"
      : "auto",
  );
  const semesterText = $derived(
    course.semester
      ? t("courses.semesterShort", {
          semester: semesterNumber(course.semester),
          source: t(SOURCES[course.semester.source]),
        })
      : t("courses.semesterUnknown"),
  );
  const SEMESTER_OPTIONS = $derived([
    { value: "auto", label: t("courses.auto") },
    { value: "1", label: t("courses.semester1Short") },
    { value: "2", label: t("courses.semester2Short") },
  ]);
  /** Short (no year: it is the last sync of this session), so the line stays one line. */
  const DATE = $derived(
    new Intl.DateTimeFormat(locale(), {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }),
  );
  /** One line under the course's name: how its last sync went. */
  const lastLine = $derived.by(() => {
    if (status?.kind !== "done") return null;
    const what =
      status.added > 0 ? t("courses.rowAdded", { count: status.added }) : t("sync.noChanges");
    return lastSync
      ? `${t("sync.last", { date: DATE.format(new Date(lastSync * 1000)) })} · ${what}`
      : what;
  });
  const emptyText = $derived(
    !active
      ? t("courses.linksNone")
      : course.selected
        ? t("courses.linksEmpty")
        : t("courses.linksNotSynced"),
  );

  function startEditing() {
    draft = course.folder;
    editing = true;
  }

  function save() {
    editing = false;
    const folder = draft.trim();
    if (folder && folder !== course.folder) onrename(course, folder);
  }

  function pickSemester(value: string) {
    onsemester(course, value === "1" ? 1 : value === "2" ? 2 : null);
  }

  function focus(node: HTMLInputElement) {
    node.focus();
    node.select();
  }

  /** The question takes the place of the button that asked it: the safe answer gets the focus. */
  function focusButton(node: HTMLButtonElement) {
    node.focus();
  }

  function host(url: string): string {
    try {
      // The whole host, so a link named "Slides" always shows where it really goes.
      return new URL(url).hostname;
    } catch {
      return "";
    }
  }
</script>

<article class="detail" aria-labelledby="course-detail-title">
  <header class="top">
    <div class="who">
      <h2 id="course-detail-title" title={course.fullname}>{name}</h2>
      <p class="meta">{meta}</p>
      {#if syncing}
        <p class="last">{t("status.syncing")}</p>
      {:else if status?.kind === "error"}
        <p class="last error">
          <Icon name="alert" size={14} />{t("courses.lastSyncFailed", { message: status.message })}
        </p>
      {:else if lastLine && status?.kind === "done"}
        <p class="last">
          <span>{lastLine}</span>
          {#if status.files.length > 0}
            <button
              class="link"
              aria-expanded={showFiles}
              aria-controls="course-sync-files"
              onclick={() => (showFiles = !showFiles)}
              >{showFiles ? t("sync.hideDetails") : t("sync.details")}</button
            >
          {/if}
        </p>
        {#if showFiles && status.files.length > 0}
          <ul class="files" id="course-sync-files">
            {#each status.files.slice(0, MAX_FILES) as file (file)}
              <li><Icon name="file" size={14} /><span class="ellipsis" title={file}>{file}</span></li>
            {/each}
            {#if status.files.length > MAX_FILES}
              <li class="more">
                {t("courses.moreFiles", { count: status.files.length - MAX_FILES })}
              </li>
            {/if}
          </ul>
        {/if}
      {/if}
    </div>
    {#if course.selected}
      <!-- Opening the folder does not touch the sync: usable while it runs. -->
      <button class="folder" onclick={() => onfolder(course.id)}>
        <Icon name="folder" size={14} />{t("links.openFolder")}
      </button>
    {/if}
  </header>

  <section class="use" aria-labelledby="course-links-title">
    <div class="shead">
      <h3 id="course-links-title">{t("courses.links")}</h3>
      <InfoTip text={t("links.hint")} label={t("links.infoLabel")} />
    </div>

    {#each groups as group (group.kind)}
      <div class="kind">
        {#if group.kind === "other"}
          <button
            class="disclosure"
            aria-expanded={otherOpen}
            aria-controls="course-links-other"
            onclick={() => (otherOpen = !otherOpen)}
          >
            <Icon name="chevron" size={14} class="chevron" />
            {t(GROUP_TITLES[group.kind])}
            {#if !otherOpen}<span class="count">{group.links.length}</span>{/if}
          </button>
          {#if otherOpen}
            <ul id="course-links-other">
              {#each group.links as link (link.id)}
                {@render row(link)}
              {/each}
            </ul>
          {/if}
        {:else}
          <h4>{t(GROUP_TITLES[group.kind])} <span class="count">{group.links.length}</span></h4>
          <ul>
            {#each group.links as link (link.id)}
              {@render row(link)}
            {/each}
          </ul>
        {/if}
      </div>
    {:else}
      <p class="empty"><Icon name="links" size={16} />{emptyText}</p>
    {/each}
  </section>

  <section class="settings" aria-labelledby="course-settings-title">
    <div class="shead">
      <h3 id="course-settings-title">{t("courses.settings")}</h3>
      {#if syncRunning}
        <span class="locked">{t("courses.settingsLocked")}</span>
      {/if}
    </div>

    <div class="box">
      <div class="srow">
        <div class="lab">
          <span id="course-sync-label">{t("courses.syncThis")}</span>
          <span class="d">{t("courses.syncThisHint")}</span>
        </div>
        <div class="ctl">
          <Switch
            checked={course.selected}
            {disabled}
            labelledby="course-sync-label"
            onchange={(selected) => ontoggle(course, selected)}
          />
        </div>
      </div>

      {#if course.current && active}
        <div class="srow">
          <div class="lab">
            <span>{t("courses.col.semester")}</span>
            <span class="d" class:unknown={!course.semester}>{semesterText}</span>
          </div>
          <div class="segm" role="group" aria-label={t("courses.semesterOf", { name })}>
            {#each SEMESTER_OPTIONS as option (option.value)}
              <button
                aria-pressed={semesterChoice === option.value}
                {disabled}
                onclick={() => pickSemester(option.value)}>{option.label}</button
              >
            {/each}
          </div>
        </div>
      {/if}

      {#if course.selected}
        <div class="srow">
          <div class="lab">
            <span id="course-folder-label">{t("courses.col.folder")}</span>
            {#if editing}
              <input
                type="text"
                bind:value={draft}
                aria-labelledby="course-folder-label"
                use:focus
                onkeydown={(e) => {
                  if (e.key === "Enter") save();
                  if (e.key === "Escape") editing = false;
                }}
              />
            {:else}
              <span class="d path" title={course.folder}>
                <Icon name="folder" size={14} /><span class="ellipsis">{course.folder}</span>
              </span>
            {/if}
          </div>
          <div class="ctl">
            {#if editing}
              <button onclick={save} {disabled}>{t("common.save")}</button>
              <button onclick={() => (editing = false)}>{t("common.cancel")}</button>
            {:else}
              <button
                {disabled}
                aria-label={t("courses.renameOf", { name })}
                onclick={startEditing}>{t("courses.rename")}</button
              >
            {/if}
          </div>
        </div>
      {/if}
    </div>

    {#if STATE_NOTES[course.state]}
      <p class="state">{t(STATE_NOTES[course.state] as MessageKey)}</p>
    {/if}

    {#if confirming}
      <div class="confirm" role="group" aria-label={t("courses.markPassed")}>
        <p>
          {t("courses.confirmPassed.before")}
          <strong>{name}</strong>
          {t("courses.confirmPassed.after")}{siblings > 0
            ? ` ${tn("courses.confirmSiblings", siblings)}`
            : ""}?
        </p>
        <button
          class="primary"
          {disabled}
          onclick={() => {
            confirming = false;
            onstate(course, "passed");
          }}>{t("common.yes")}</button
        >
        <button use:focusButton onclick={() => (confirming = false)}>{t("common.no")}</button>
      </div>
    {:else}
      <div class="actions">
        {#if retired}
          <button {disabled} onclick={() => onstate(course, null)}>{t("courses.restore")}</button>
        {:else}
          <button {disabled} onclick={() => (confirming = true)}>{t("courses.markPassed")}</button>
          {#if active}
            <button {disabled} onclick={() => onstate(course, "ignored")}
              >{t("courses.ignore")}</button
            >
          {/if}
        {/if}
      </div>
      <p class="note">{t("courses.stateNote")}</p>
    {/if}
  </section>
</article>

{#snippet row(link: CourseLink)}
  {@const note = sectionNote(link)}
  <li>
    <!-- Never disabled: links open in the browser, also while a sync runs. -->
    <button class="open" title={link.url} onclick={() => onopenlink(link)}>
      <span class="slot">
        {#if !link.seen}
          <span class="new-dot" aria-hidden="true"></span>
          <span class="sr-only">{t("links.new")}</span>
        {/if}
      </span>
      <span class="text">
        <span class="name ellipsis">{displayName(link.name)}</span>
        <span class="where ellipsis"
          >{host(link.url)}{note ? ` · ${displayName(note)}` : ""}</span
        >
      </span>
      <Icon name="external" size={14} class="arrow" />
    </button>
  </li>
{/snippet}

<style>
  .detail {
    min-width: 0;
    max-width: 760px;
  }

  /* ---- Header: name, details, last sync, the course folder ---- */

  .top {
    display: flex;
    align-items: flex-start;
    gap: 16px;
  }

  .who {
    flex: 1;
    min-width: 0;
  }

  h2 {
    margin: 0;
    font-size: var(--fs-xl);
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  .meta {
    margin: 6px 0 0;
    color: var(--muted);
    font-size: var(--fs-sm);
  }

  .last {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px 10px;
    margin: 4px 0 0;
    color: var(--muted);
    font-size: var(--fs-sm);
  }

  .last .link {
    font-size: var(--fs-sm);
  }

  .last.error {
    align-items: flex-start;
    gap: 6px;
    color: var(--text);
  }

  .last.error :global(.icon) {
    margin-top: 2px;
    color: var(--danger);
  }

  .folder {
    flex: none;
    gap: 6px;
  }

  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .files {
    margin-top: 6px;
  }

  .files li {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 26px;
    min-width: 0;
    font-size: var(--fs-sm);
  }

  .files li :global(.icon) {
    color: var(--muted);
  }

  .files .more {
    color: var(--muted);
  }

  /* ---- What is used while studying: open lists on the page, no box ---- */

  .use {
    margin-top: 24px;
  }

  .shead {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 28px;
  }

  h3 {
    margin: 0;
    font-size: var(--fs-lg);
    font-weight: 600;
  }

  .kind {
    margin-top: 12px;
  }

  h4,
  .disclosure {
    margin: 0;
    color: var(--muted);
    font-size: var(--fs-sm);
    font-weight: 600;
  }

  h4 {
    padding: 0 12px 4px;
  }

  .count {
    margin-left: 2px;
    font-weight: 400;
    font-variant-numeric: tabular-nums;
  }

  .disclosure {
    justify-content: flex-start;
    gap: 6px;
    min-height: 32px;
    padding: 0 12px;
    border: none;
    border-radius: var(--r-md);
    background: none;
  }

  .disclosure:hover:not(:disabled) {
    background: var(--hover);
    color: var(--text);
  }

  .disclosure :global(.chevron) {
    transition: transform var(--t-panel) var(--ease);
  }

  .disclosure[aria-expanded="true"] :global(.chevron) {
    transform: rotate(90deg);
  }

  .open {
    display: grid;
    grid-template-columns: 8px minmax(0, 1fr) auto;
    align-items: center;
    column-gap: 10px;
    width: 100%;
    min-height: 48px;
    padding: 6px 12px;
    border: none;
    border-radius: var(--r-md);
    background: none;
    color: var(--text);
    text-align: left;
    transition: background-color var(--t-out) var(--ease);
  }

  .open:hover:not(:disabled) {
    background: var(--hover);
    transition-duration: var(--t-in);
  }

  .open:active:not(:disabled) {
    transform: none;
  }

  .slot {
    display: flex;
  }

  .text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .name {
    font-weight: 500;
    transition: color var(--t-out) var(--ease);
  }

  .where {
    color: var(--muted);
    font-size: var(--fs-sm);
  }

  .open :global(.arrow) {
    color: var(--muted);
    transition: color var(--t-out) var(--ease);
  }

  /* Colour marks the link under the pointer, not every title. */
  .open:hover .name,
  .open:focus-visible .name,
  .open:hover :global(.arrow),
  .open:focus-visible :global(.arrow) {
    color: var(--accent);
    transition-duration: var(--t-in);
  }

  .empty {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    max-width: 60ch;
    margin: 12px 0 0;
    padding: 0 12px;
    color: var(--muted);
  }

  .empty :global(.icon) {
    flex: none;
    margin-top: 2px;
  }

  /* ---- The course's settings: the boxed rows used across the app ---- */

  .settings {
    margin-top: 36px;
  }

  .settings .shead {
    margin-bottom: 10px;
  }

  .locked {
    margin-left: auto;
    color: var(--muted);
    font-size: var(--fs-sm);
  }

  .box {
    border: 1px solid var(--border);
    border-radius: var(--r-lg);
    background: var(--card);
  }

  .srow {
    display: flex;
    align-items: center;
    gap: 16px;
    min-height: 60px;
    padding: 11px 16px;
    box-sizing: border-box;
  }

  .srow + .srow {
    border-top: 1px solid var(--border);
  }

  .lab {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .d {
    color: var(--muted);
    font-size: var(--fs-sm);
  }

  .d.unknown {
    color: var(--warn);
  }

  .path {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }

  .lab input {
    margin-top: 4px;
    max-width: 420px;
  }

  .ctl {
    flex: none;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  /* Auto · 1° · 2°: one choice of three, side by side. */
  .segm {
    flex: none;
    display: inline-flex;
    gap: 2px;
    padding: 2px;
    border: 1px solid var(--border-strong);
    border-radius: var(--r-md);
    background: var(--bg);
  }

  .segm button {
    min-width: 44px;
    padding: 4px 12px;
    border: none;
    border-radius: var(--r-sm);
    background: none;
    color: var(--muted);
    font-size: var(--fs-sm);
  }

  .segm button:hover:not(:disabled) {
    background: var(--hover);
    color: var(--text);
  }

  .segm button[aria-pressed="true"] {
    background: var(--raised);
    color: var(--text);
  }

  .state {
    margin: 16px 0 0;
    color: var(--muted);
  }

  .actions {
    display: flex;
    gap: 8px;
    margin-top: 16px;
  }

  .note {
    margin: 8px 0 0;
    color: var(--muted);
    font-size: var(--fs-sm);
  }

  .confirm {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-top: 16px;
    padding: 12px 14px;
    border: 1px solid var(--border-strong);
    border-radius: var(--r-md);
    background: var(--card);
  }

  .confirm p {
    flex: 1 1 260px;
    margin: 0;
  }
</style>
