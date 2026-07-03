export const shell =
  "mx-auto w-[min(1180px,calc(100%_-_32px))] max-[620px]:w-[min(calc(100%_-_20px),1180px)]";

export const brand =
  "inline-flex items-center gap-2 font-mono text-[15px] font-black text-table before:h-3 before:w-3 before:rounded-full before:bg-rubber before:shadow-[0_0_0_4px_rgba(199,57,46,0.12)]";
export const eyebrow =
  "m-0 font-mono text-xs font-extrabold uppercase tracking-normal text-rubber";
export const muted = "text-ink-soft";
export const formError = "m-0 font-extrabold text-rubber";

const buttonBase =
  "inline-flex min-h-11 cursor-pointer items-center justify-center rounded-md border border-transparent px-4 font-extrabold transition duration-150 ease-out hover:-translate-y-px disabled:cursor-not-allowed disabled:opacity-65";

export const buttonPrimary = `${buttonBase} bg-rubber bg-[linear-gradient(180deg,#d94739,var(--rubber))] text-white shadow-lg shadow-rubber/20`;
export const buttonGhost = `${buttonBase} border-line bg-surface/85 text-foreground shadow-sm shadow-foreground/5`;
export const buttonPrimarySmall = `${buttonPrimary} min-h-9 px-3 text-[13px]`;
export const buttonGhostSmall = `${buttonGhost} min-h-9 px-3 text-[13px]`;

export const topbar =
  "flex items-center justify-between gap-4 border-b border-line-strong/15 py-5";
export const topbarActions = "flex flex-wrap items-center gap-2.5";

export const panel =
  "rounded-lg border border-line-strong/15 bg-surface/95 shadow-[0_18px_40px_rgba(17,23,21,0.08)]";
export const panelPadded = `${panel} p-4 max-[620px]:p-3.5`;
export const authPanel = `${panel} grid w-[min(520px,100%)] gap-5 p-7`;
export const controlSurface = `${panel} grid w-full gap-5 p-7 max-[620px]:p-3.5`;

export const pageTitle =
  "m-0 max-w-[760px] text-[clamp(36px,5vw,64px)] font-black leading-[0.98] tracking-normal text-night [word-break:keep-all]";
export const heroTitle =
  "m-0 max-w-[720px] text-[clamp(42px,7vw,82px)] font-black leading-[0.94] tracking-normal text-night [word-break:keep-all] max-[620px]:text-[clamp(34px,12vw,52px)]";
export const roomTitle =
  "m-0 max-w-[760px] text-[clamp(34px,5vw,68px)] font-black leading-[0.96] tracking-normal text-night [word-break:keep-all]";

export const surfaceHeading = "grid gap-1";
export const formGrid = "grid grid-cols-2 gap-4 max-[620px]:grid-cols-1";
export const settingsForm = "grid grid-cols-2 gap-3 max-[620px]:grid-cols-1";
export const span2 = "col-span-2 max-[620px]:col-span-1";
export const checkRow =
  "flex items-center gap-2.5 [&>input]:h-[18px] [&>input]:w-[18px]";

export const noticeBand = `${panel} grid gap-4 border-score/45 bg-score/15 p-4 font-extrabold`;
export const statusPill =
  "rounded-full border border-line-strong/15 bg-[#fffdf5] px-3 py-2 text-xs font-extrabold text-ink-soft shadow-sm shadow-foreground/5";

export const roomHeader = `${panel} grid items-end gap-6 border-t-4 border-t-table bg-[linear-gradient(90deg,rgba(11,118,83,0.16),transparent_50%),linear-gradient(180deg,rgba(255,253,245,0.96),rgba(255,253,245,0.88))] p-5 grid-cols-[minmax(0,1fr)_auto] max-[860px]:grid-cols-1 max-[860px]:items-start`;
export const shareUrl =
  "m-0 max-w-full overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[13px] text-ink-soft";
export const roomStatus = "flex flex-wrap gap-2";
export const operationTabs =
  "flex flex-wrap gap-2 border-b border-line-strong/15 pb-2.5";

export const joinBand = `${panel} grid items-end gap-4 p-4 grid-cols-[repeat(3,minmax(0,1fr))_auto] max-[860px]:grid-cols-1`;
export const dashboardGrid =
  "grid gap-3.5 grid-cols-[minmax(0,1.55fr)_minmax(260px,0.95fr)_minmax(180px,0.58fr)] max-[860px]:grid-cols-1";
export const contentGrid =
  "grid items-start gap-3.5 grid-cols-[minmax(0,1fr)_minmax(340px,430px)] max-[860px]:grid-cols-1";
export const v1Grid =
  "grid items-start gap-3.5 grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)] max-[860px]:grid-cols-1";

export const focusPanel = `${panelPadded} relative overflow-hidden border-t-4 border-t-rubber bg-surface-strong bg-[linear-gradient(135deg,rgba(11,118,83,0.2),transparent_52%)] after:absolute after:right-4 after:bottom-3 after:font-mono after:text-[54px] after:font-black after:leading-none after:text-table/15 after:content-['NEXT']`;
export const largeNumber =
  "block font-mono text-6xl font-black leading-none text-table-dark";
export const deskNote = "relative z-10 font-extrabold text-ink-soft";

export const compactList = "grid list-none gap-3 p-0 m-0";
export const compactListItem =
  "flex items-center justify-between gap-3 border-t border-line pt-2.5";
export const groupGrid =
  "grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(240px,1fr))]";
export const miniPanel = "grid gap-3 border-t-4 border-table pt-3";
export const seedList = "grid list-none gap-2 p-0 m-0";
export const seedListItem =
  "grid gap-2.5 border-t border-line pt-2.5 grid-cols-[auto_minmax(0,1fr)_auto]";

export const titleRow = "mb-3.5 flex items-center justify-between gap-3";
export const titleRowMeta = "font-mono text-xs font-extrabold text-ink-soft";

export const matchList =
  "grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(300px,1fr))]";
export const matchCard = `${panelPadded} border-t-4 border-table bg-[linear-gradient(180deg,#fffdf5,rgba(255,253,245,0.86))]`;
export const matchMeta = "flex flex-wrap gap-2";
export const matchTitle =
  "m-0 grid items-center gap-2.5 text-xl grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] max-[620px]:grid-cols-1";
export const playerName = "min-w-0 break-words [overflow-wrap:anywhere]";
export const versus = "font-mono text-xs font-black text-rubber";
export const scoreLine = "m-0 font-mono font-black text-table";
export const resultForm = "grid gap-3";
export const submissionRow =
  "flex items-center justify-between gap-3 border-t border-line pt-2.5";

export const pendingList = "grid list-none gap-3 p-0 m-0";
export const pendingForm =
  "flex items-center justify-between gap-3 border-t border-line pt-2.5";
