/**
 * Prompt enhancer — Client half.
 *
 * One icon-only button in the composer's trailing control row
 * (`conversation.input.right`), rendered immediately before the model picker.
 * Pressing it rewrites the composer draft through the plugin's Host route
 * `POST /plugins/prompt-enhancer/enhance`.
 *
 * API CONTRACT — VERIFIED STATICALLY, NOT GUESSED
 * Everything below was read from the shipped bundles, not inferred:
 *  - `conversation.input.right` is a per-session `list` slot declared as a
 *    child of `conversation.composer.bar`, and the InputBar renders it as
 *    `renderSlot("conversation.input.right", {})` immediately before
 *    `renderSlot("conversation.input.model", …)` inside
 *    `div.trailing > div.standardControls`.
 *    (dsh-client-ui-conversation/lib/client.js: lines ~22107-22111 and the
 *    slot declaration at ~22982-22989.)
 *  - The standard seat for that slot is provided by ui-conversation as
 *    `ctx.uiSession.provide({ hooks: ["conversation", "input"],
 *    props: ["inputActions"] })`, so entries receive a `useInput` snapshot
 *    selector hook and an `inputActions` action face.
 *    (Same bundle, lines ~22775-22791; ui-session adds `sessionId` at
 *    dsh-client-ui-session/lib/client.js ~755-764.)
 *  - `InputState` (what `useInput(s => s)` yields) is composed as
 *    `{ draft, attachmentIds, draftRev, phase, claim?, occurrences, queue }`.
 *    (Same bundle, `SessionInputShell.compose()`, lines ~16048-16059.)
 *  - `inputActions` is `SessionInputShell.actions`, whose members are
 *    `insertQuote, captureInsertion, insertText, setDraft, persistDraft,
 *    addAttachments, removeAttachment, pruneAttachments, submit`.
 *    (Same bundle, lines ~15368-15395.) Its `setDraft(text)` JSDoc states it
 *    replaces the whole draft and lands the caret at the end.
 *
 * The verified names are tried FIRST. The extra probes behind them exist only
 * so a future rename degrades to a still-working button instead of a crash,
 * and each resolution is logged so one round against the live page is enough
 * to correct it.
 */
window.__ModuleLoader__.load({
  id: 'dsh-inkwell',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const NS = 'dsh-inkwell';
    const LOG = '[dsh-inkwell]';
    const ENDPOINT = '/plugins/prompt-enhancer/enhance';
    const SETTINGS_ENDPOINT = '/plugins/prompt-enhancer/settings';
    const MODELS_ENDPOINT = '/plugins/prompt-enhancer/models';
    const CSS_ID = 'dsh-inkwell/button.css';

    // One in-flight request per session; survives a remount of the entry.
    const inFlight = new Map();

    const DICTS = {
      en: {
        'action.enhance': 'Enhance prompt',
        'action.enhancing': 'Enhancing prompt…',
        'action.empty': 'Type something first: the composer is empty',
        'action.unavailable': 'Prompt enhancer is unavailable in this composer',
        'action.revert': 'Revert to the pre-enhancement text',
        'action.reverted': 'Reverted to the pre-enhancement text',
        'error.generic': 'Prompt enhancement failed. Try again',
        'error.network': 'Cannot reach the prompt enhancement service. Check that it is running',
        'error.empty_result': 'The model returned no usable prompt. Try again',
        'settings.title': 'Prompt enhancer',
        'settings.description':
          'Set the direction the rewrite should follow. These keywords shape the tone, register, and level of detail of every enhanced prompt. Leave the box empty to keep the default behaviour.',
        'settings.keywordsLabel': 'Style keywords',
        'settings.keywordsPlaceholder': 'e.g.\nconcise\nformal tone\nbeginner friendly',
        'settings.keywordsHint':
          'Keywords affect how the prompt is written, never what it asks for: they cannot add a technology or a requirement the original text did not mention.',
        'settings.modelLabel': 'Enhancement model',
        'settings.modelDefault': "Use the agent's current model",
        'settings.modelHint':
          "The model prompt enhancement runs on. Independent of the agent's own model selection.",
        'settings.modelUnavailable': 'Model list unavailable',
        'settings.contextLabel': 'Conversation context',
        'settings.contextOff': 'Off',
        'settings.contextTurns': 'Last N turns of the conversation',
        'settings.contextUserOnly': 'User messages only',
        'settings.contextHint':
          'When this is on, the text of the recent conversation in this session is sent to the enhancement model together with your draft, so the rewrite can follow what you already said. Turn it off and only the draft is sent.',
        'settings.contextCountLabel': 'How many turns to read',
        'settings.contextCountHint':
          'Counts back from the latest turn (1–20). In the user-only mode it counts just your own messages.',
        'settings.save': 'Save',
        'settings.saving': 'Saving…',
        'settings.saved': 'Saved',
        'settings.saveFailed': 'Could not save. Try again',
        'settings.loading': 'Loading…',
        'settings.loadFailed': 'Could not read the saved keywords',
        'settings.clear': 'Clear',
        'settings.retry': 'Retry',
        'settings.noChanges': 'No unsaved changes: the box already matches what is stored',
      },
      zh: {
        'action.enhance': '增强提示词',
        'action.enhancing': '正在增强提示词…',
        'action.empty': '输入框还是空的，先写点内容再增强',
        'action.unavailable': '当前输入框无法使用提示词增强',
        'action.revert': '退回：恢复到优化前的内容',
        'action.reverted': '已退回优化前的内容',
        'error.generic': '提示词增强失败，请重试',
        'error.network': '无法连接到提示词增强服务，请确认服务正在运行',
        'error.empty_result': '模型没有返回可用的提示词，请重试',
        'settings.title': '提示词增强',
        'settings.description':
          '设置提示词优化方向的关键词。这些关键词会影响每个增强后提示词的语气、风格和详细程度。留空则保持默认行为。',
        'settings.keywordsLabel': '风格关键词',
        'settings.keywordsPlaceholder': '例如：\n简洁\n正式\n面向初学者',
        'settings.keywordsHint':
          '关键词只影响提示词的写法，不改变它的要求：不会因此引入原文未提及的技术选型，也不会新增原文未提出的需求。',
        'settings.modelLabel': '优化模型',
        'settings.modelDefault': '跟随智能体当前模型',
        'settings.modelHint': '提示词优化所使用的模型，与智能体自身的模型选择互不影响。',
        'settings.modelUnavailable': '模型列表不可用',
        'settings.contextLabel': '对话上下文',
        'settings.contextOff': '关闭',
        'settings.contextTurns': '最近 N 轮对话',
        'settings.contextUserOnly': '只读取我自己的消息',
        'settings.contextHint':
          '开启后，会把当前会话里最近的对话内容连同输入框里的草稿一起发送给优化模型，让改写能接上你前面说过的话。关闭后只发送草稿。',
        'settings.contextCountLabel': '读取轮数',
        'settings.contextCountHint':
          '从最新一轮往回数，读取多少轮对话（1–20）。只读取我自己的消息时，只数你自己发出的消息。',
        'settings.save': '保存',
        'settings.saving': '保存中…',
        'settings.saved': '已保存',
        'settings.saveFailed': '保存失败，请重试',
        'settings.loading': '加载中…',
        'settings.loadFailed': '无法读取已保存的关键词',
        'settings.clear': '清空',
        'settings.retry': '重试',
        'settings.noChanges': '没有需要保存的改动：输入框内容与已保存的关键词一致',
      },
    };

    const CSS = `
.dpe-root{position:relative;display:inline-flex;align-items:center;flex:none}
.dpe-button{
  appearance:none;-webkit-appearance:none;
  box-sizing:border-box;display:grid;place-items:center;
  width:28px;height:28px;padding:0;margin:0;flex:none;
  border:0;border-radius:999px;background:transparent;
  color:var(--dsw-alias-label-primary,CanvasText);
  cursor:pointer;transition:background-color .12s ease,opacity .12s ease;
}
@media (hover:hover){.dpe-button:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover-solid,var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14)))}}
.dpe-button:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#5686fe);outline-offset:1px}
.dpe-button:disabled{opacity:.5;cursor:default}
/* No [data-state=done]:disabled override here, deliberately.
   It used to force opacity:1 + cursor:pointer "because the draft may have been
   emptied afterwards", but the state machine already keeps done enabled in that
   case (disabled here is !canRevert, and canRevert never looks at the draft).
   So the only way to reach done+disabled is a composer with no draft writer —
   a revert that genuinely cannot run. Restoring full opacity and a pointer
   cursor there presented a dead control as live, and it also broke the rule
   that the base layer is identical across states: opacity is part of the base
   layer, so done now dims on the same terms as every sibling. */
.dpe-icon{display:block;pointer-events:none;overflow:visible}
/* ---- four-state glyph morph -------------------------------------------
   The box is ALWAYS 16x16 and the button always 28x28, so a state change can
   never move the row. Only paint animates; nothing here changes layout. */
.dpe-glyph{transform-box:fill-box;transform-origin:center}
/* star -> ring: the star's outline scales shut while the ring draws in, so the
   silhouette travels continuously instead of cross-fading. */
.dpe-star{
  transform-origin:center;
  transition:transform .34s cubic-bezier(.4,0,.2,1),opacity .22s ease;
}
.dpe-ring{
  transform-origin:center;
  transform:rotate(-90deg) scale(.35);
  opacity:0;
  transition:transform .34s cubic-bezier(.4,0,.2,1),opacity .26s ease;
}
/* ring: the spinner. A dashed ring reads as motion even mid-rotation. */
.dpe-ring-track,.dpe-ring-arc{fill:none;stroke-linecap:round}
.dpe-ring-track{stroke:currentColor;opacity:.22}
.dpe-ring-arc{stroke:currentColor;stroke-dasharray:11 40;transform-origin:center}
/* ---- revert glyph: the user's supplied artwork -------------------------
   The supplied file (revert.png) is the user's own image, byte for byte. It
   cannot be shown as an <img>: it is indexed PNG with no tRNS, so its
   #f7f7f7 page-white plate is REAL opaque pixels — on the dark theme that
   reads as a stuck white chip, which is worse than the arrow it replaces.
   It also cannot be masked directly: with no alpha channel, mask-image
   would mask with the image's own luminance, i.e. mostly-opaque everywhere.

   So the ink is lifted into an alpha mask (revert-mask.png, generated from
   revert.png by a luminance ramp — see that file's provenance in the task
   report). Geometry, stroke weight and the artwork's own 5-level
   antialiasing ramp are the user's pixels, unchanged; only the CHANNEL it
   occupies moved from colour to alpha. A plain <rect> then paints through
   that mask in currentColor, so this glyph is driven by exactly the same
   token as the star and the ring and adapts to the theme by itself — which
   is what makes the done state visually part of the same row.
   mask-size:contain keeps the artwork's intrinsic 137:131 ratio (a bare
   width/height would stretch it). */
.dpe-revert{
  transform-origin:center;
  transform:scale(.4) rotate(-35deg);
  opacity:0;
  transition:transform .34s cubic-bezier(.4,0,.2,1),opacity .26s ease;
  fill:currentColor;
  -webkit-mask-image:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAALcAAAC3CAMAAABnsD+tAAAAwFBMVEUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALOy8QAAAAQHRSTlMA/8p9OQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgVWr8QAAAhxJREFUeNrtnNFuwjAMRRPb///No1LXwQoa0nLd3emc9oEndDDGSUidMQAAAAAAAAAAAP4RUZ7ac6an9pzlqe0nvmu7iR/aXuJ32k4/zgdtH2+00UYbbbTRRhtttH+hHUQbbbTRRhtttNFGG2037feI7d6v7T6TWfXntN/4WMfL9NH+Tpal9hb1xRuJTdrLE6bRe+3+UK/4wmzpFZ/hKr5uXIuHemsU8h/H+fq8XpLbfVzbnbcxU53lwglKhrKwSGdWFbokF08JS5bk6rnsKV9cxEd6psrZ3Ee8DKvKM3GjhWZcM3IuTnJb8TJNlRim4um0D6ioKd3lMJ3EUxLwBvHQvL1cvDQB14uHohY2iNdX1QqrP8Vljzmr67jsvcURD02Cy8VTU1H04i3fpTQPYziJCxNFKl7Shg+huLZR5X5EVg1t4uVJqCphSrc4Y3h57+Khm8zG0InH8PPeJlnSxYPKe4jX9cMKvFspe++w8k577zTtXMa7twwWZbD1eUvTNEnTNCnP6u2aJmEa7vIM9zQNd5iG2/RUFadwVxDuizpByrKWOE1NalrW7vI8oKmmZbhT1O7QqU0HX2Nqh82IE6qOGHVmh18pSWXPlyyvU9g21TFlFe07r/W9dSLli9ajXJ92Hh1qdYV2KX7mHu2A7fEOVVn16GAs0ybdtLTui/fqBUJLvAWnFZT2jALd2Raex6gDAAAAAAAAAABcwgdaFBNwt02j7AAAAABJRU5ErkJggg==");
  mask-image:url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAALcAAAC3CAMAAABnsD+tAAAAwFBMVEUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALOy8QAAAAQHRSTlMA/8p9OQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgVWr8QAAAhxJREFUeNrtnNFuwjAMRRPb///No1LXwQoa0nLd3emc9oEndDDGSUidMQAAAAAAAAAAAP4RUZ7ac6an9pzlqe0nvmu7iR/aXuJ32k4/zgdtH2+00UYbbbTRRhtttH+hHUQbbbTRRhtttNFGG2037feI7d6v7T6TWfXntN/4WMfL9NH+Tpal9hb1xRuJTdrLE6bRe+3+UK/4wmzpFZ/hKr5uXIuHemsU8h/H+fq8XpLbfVzbnbcxU53lwglKhrKwSGdWFbokF08JS5bk6rnsKV9cxEd6psrZ3Ee8DKvKM3GjhWZcM3IuTnJb8TJNlRim4um0D6ioKd3lMJ3EUxLwBvHQvL1cvDQB14uHohY2iNdX1QqrP8Vljzmr67jsvcURD02Cy8VTU1H04i3fpTQPYziJCxNFKl7Shg+huLZR5X5EVg1t4uVJqCphSrc4Y3h57+Khm8zG0InH8PPeJlnSxYPKe4jX9cMKvFspe++w8k577zTtXMa7twwWZbD1eUvTNEnTNCnP6u2aJmEa7vIM9zQNd5iG2/RUFadwVxDuizpByrKWOE1NalrW7vI8oKmmZbhT1O7QqU0HX2Nqh82IE6qOGHVmh18pSWXPlyyvU9g21TFlFe07r/W9dSLli9ajXJ92Hh1qdYV2KX7mHu2A7fEOVVn16GAs0ybdtLTui/fqBUJLvAWnFZT2jALd2Raex6gDAAAAAAAAAABcwgdaFBNwt02j7AAAAABJRU5ErkJggg==");
  -webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;
  -webkit-mask-position:center;mask-position:center;
  /* contain, never 100% 100%: the artwork is 137x131, not square. */
  -webkit-mask-size:contain;mask-size:contain;
}
/* ---- state: idle (star) ---- */
.dpe-button[data-state=idle] .dpe-star{transform:scale(1);opacity:1}
/* ---- state: morphing (star collapsing, ring growing) ---- */
.dpe-button[data-state=morphing] .dpe-star{transform:scale(.2);opacity:0}
.dpe-button[data-state=morphing] .dpe-ring{transform:rotate(-90deg) scale(1);opacity:1}
/* ---- state: busy (rotating ring) ---- */
.dpe-button[data-state=busy] .dpe-star{transform:scale(.2);opacity:0}
.dpe-button[data-state=busy] .dpe-ring{transform:rotate(-90deg) scale(1);opacity:1}
.dpe-ring-arc{animation:dpe-spin 1.1s linear infinite}
@media (prefers-reduced-motion:reduce){.dpe-ring-arc{animation-duration:2.6s}}
/* ---- state: done (revert arrow) ---- */
.dpe-button[data-state=done] .dpe-star{transform:scale(.2);opacity:0}
.dpe-button[data-state=done] .dpe-ring{transform:rotate(-90deg) scale(.35);opacity:0}
.dpe-button[data-state=done] .dpe-revert{transform:scale(1) rotate(0deg);opacity:1}
/* The done state deliberately declares NO background, NO colour and NO
   border of its own. It used to paint a persistent brand tint
   (color-mix(... 12% ...) plus color:brand-primary) to mark "a revert is
   available", and that is exactly what made this control look like it
   belonged to a different group: every sibling in the composer row —
   attach, model picker, send — is transparent until hover. The state is
   already carried by the glyph and by the aria-label; the plate under it
   must stay identical to idle's. Hover/focus/disabled therefore fall
   through to the shared .dpe-button rules above, unchanged. */
@keyframes dpe-spin{to{transform:rotate(360deg)}}
.dpe-button[data-busy]{cursor:progress}
.dpe-error{
  /* Above the button, not below: this row is the composer's last line, so a
     bubble hanging below it lands outside the card and gets clipped. Placed
     upward it sits over the editor area, inside the card's bounds. */
  position:absolute;right:0;bottom:calc(100% + 6px);z-index:30;
  box-sizing:border-box;max-width:260px;padding:4px 8px;
  border-radius:var(--dsw-radius-lg,8px);
  border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.28));
  background:var(--dsw-specific-menu,Canvas);
  color:var(--dsw-alias-label-secondary,CanvasText);
  font-size:12px;line-height:18px;white-space:normal;
  pointer-events:none;
}
.dpe-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
/* ---- settings section ---- */
.dpe-section{display:flex;flex-direction:column;gap:10px;max-width:560px}
.dpe-section-head{font-size:15px;font-weight:600;color:var(--dsw-alias-label-primary,CanvasText)}
.dpe-section-desc{margin:0;font-size:13px;line-height:1.6;color:var(--dsw-alias-label-secondary,CanvasText)}
.dpe-section-label{font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary,CanvasText)}
.dpe-section-input{
  box-sizing:border-box;width:100%;padding:8px 10px;
  font:inherit;font-size:13px;line-height:1.6;
  color:var(--dsw-alias-label-primary,CanvasText);
  background:var(--dsw-alias-bg-layer-1,Canvas);
  border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3));
  border-radius:var(--dsw-radius-md,8px);
  resize:vertical;min-height:110px;
}
.dpe-section-input:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#5686fe);outline-offset:1px}
.dpe-section-input:disabled{opacity:.6}
/* A select reuses the textarea's box but must not inherit its multi-line
   geometry: no resize handle, one row tall, and room for the native arrow.

   The asymmetric padding is deliberate. The textarea sets padding:8px 10px, so
   its text starts 11px from its border box (1px border + 10px padding). The
   select used to set padding:4px 8px, which put ITS text at 9px — the two
   controls of the same field group had visibly different left text edges
   (measured 31.0px vs 29.0px). A 10px left padding restores the shared edge;
   the right side stays at 8px so the native disclosure arrow keeps its room.
   Height is 36px to match the Host's own settings inputs (its search field is
   height:36px), where this control previously stood 2px short at 34px. */
.dpe-section-select{
  appearance:auto;-webkit-appearance:auto;
  min-height:0;height:36px;padding:4px 8px 4px 10px;
  resize:none;cursor:pointer;
}
.dpe-section-select:disabled{cursor:default}
.dpe-section-hint{margin:0;font-size:12px;line-height:1.55;color:var(--dsw-alias-label-secondary,CanvasText)}
.dpe-section-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.dpe-section-save,.dpe-section-clear,.dpe-section-retry{
  appearance:none;box-sizing:border-box;
  padding:6px 14px;font:inherit;font-size:13px;font-weight:600;
  border-radius:var(--dsw-radius-sm,8px);cursor:pointer;
  border:1px solid transparent;
  transition:background-color .12s ease,color .12s ease,border-color .12s ease;
}
/* Keyboard focus must be visible on all three actions (WCAG 2.4.7).
   These buttons previously declared NO :focus-visible rule at all: the UA
   default ring was suppressed by appearance:none plus the transparent border,
   so tabbing to 保存 produced a byte-identical computed style to the resting
   state (measured: outline-style=none, box-shadow=none) — a keyboard user could
   not see where they were. The ring mirrors the composer button's rule so the
   two surfaces of this plugin agree, but is offset 2px here because these
   buttons sit in a row with 8px gaps and need the extra clearance. */
.dpe-section-save:focus-visible,.dpe-section-clear:focus-visible,.dpe-section-retry:focus-visible{
  outline:2px solid var(--dsw-alias-brand-primary,#5686fe);
  outline-offset:2px;
}
.dpe-section-retry{
  color:var(--dsw-alias-label-primary,CanvasText);
  background:transparent;
  border-color:var(--dsw-alias-border-l2,rgba(127,127,127,.3));
}
.dpe-section-retry:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover-solid,rgba(127,127,127,.12))}
/* Primary action: a SOLID inverted block.
   The label is the page background token and the fill is the label token, i.e.
   the exact ink/ground swap the design system itself uses for its primary
   button (--dsw-alias-button-primary-fill is --dsw-alias-brand-primary, which
   in the shipped themes resolves to the label ink: #0f1115 light, #f9fafb
   dark, and is paired with --dsw-alias-label-primary-foreground).
   Never hardcode #fff here: against the real dark token (#f9fafb) a white
   label is 1.05:1 and the button reads as a blank chip.
   The enabled fill carries NO border of its own (transparent), matching the
   clear button's geometry exactly — only the fill differs, so the two read as
   one pair rather than as two different button families. */
.dpe-section-save{
  color:var(--dsw-alias-bg-base,#fff);
  background:var(--dsw-alias-label-primary,#0f1115);
  border-color:transparent;
}
/* Hover nudges the brightness of the SAME token pair instead of reaching for a
   second token: every --dsw-alias-* colour this block names is on the
   Theme-provider guarantee list, and brightness scales fill and label
   together, so the measured contrast barely moves. */
.dpe-section-save:hover:not(:disabled){filter:brightness(.94)}
.dpe-section-clear{
  color:var(--dsw-alias-label-primary,CanvasText);
  background:transparent;
  border-color:var(--dsw-alias-border-l2,rgba(127,127,127,.3));
}
.dpe-section-clear:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover-solid,rgba(127,127,127,.12))}
/* Disabled: a MUTED PAIR OF COLORS, never a blanket opacity.
   Opacity fades a filled button's background and its label together, so a
   white-on-brand label collapses to grey-on-grey: the settings page used to
   open with 3.86:1 (dark) and 1.43:1 (light) on its primary action, which is
   exactly the "pale grey box with invisible text" that was reported. Fading
   also made the control look broken rather than unavailable.
   Instead: keep the box a real, bounded control (layer fill + visible border)
   and give the label the secondary ink token. Measured >= 5.7:1 in every
   shipped theme and in both synthetic probe themes.
   ALL THREE share this one declaration — they are peers in the same action
   row, so one muted treatment covers them and no member may look different. */
.dpe-section-save:disabled,.dpe-section-clear:disabled,.dpe-section-retry:disabled{
  opacity:1;cursor:default;
  color:var(--dsw-alias-label-secondary,CanvasText);
  background:var(--dsw-alias-bg-layer-1,Canvas);
  border-color:var(--dsw-alias-border-l2,rgba(127,127,127,.3));
}
/* Availability is painted by the :disabled rule above and NOTHING else.
   There used to be a second rule here keyed on [data-empty=true]. It was
   redundant with :disabled — and actively wrong once Save's data-empty was
   repointed to mean "save unavailable" while Clear's still meant "box is
   empty": a model-only change made Save pressable with a blank box, so the
   two attributes disagreed and a pressable Save could be painted muted.
   One attribute name carrying two meanings is the defect; removing the rule
   leaves :disabled as the single source of truth for how a control looks. */
/* The disabled save button shares the SAME border token as clear/retry.
   It previously overrode border-color with --dsw-alias-label-secondary, which
   in the shipped dark theme is rgb(207,211,214) — a near-white hairline around
   a dark fill, i.e. a conspicuous white ring on a control that is supposed to
   look unavailable. One border token for the whole disabled group: they are
   peers, so they must not differ in outline weight. */
.dpe-section-status{font-size:12px;color:var(--dsw-alias-label-secondary,CanvasText)}
`;

    /** Console diagnostics: one line naming the probe that won, or that none did. */
    function note(message) {
      try {
        console.log(LOG + ' ' + message);
      } catch (_ignored) {}
    }
    function warn(message, error) {
      try {
        console.warn(LOG + ' ' + message, error);
      } catch (_ignored) {}
    }

    // ---------------------------------------------------------------- styles
    // `styles.insert(css)` is the contracted seam. The module is resolved
    // defensively because a missing module-table entry must not break the
    // plugin; the fallback is the pattern shipped third-party plugins use
    // (a <style> element tagged with the owning package id, which the module
    // system claims and removes on unload).
    let stylesApi;
    try {
      const mod = require('styles');
      if (mod && typeof mod.insert === 'function') stylesApi = mod;
    } catch (error) {
      stylesApi = undefined;
    }

    function installStyles() {
      if (stylesApi !== undefined) {
        try {
          const dispose = stylesApi.insert(CSS);
          note('styles.insert(css) installed');
          return () => {
            try {
              if (typeof dispose === 'function') dispose();
            } catch (_ignored) {}
          };
        } catch (error) {
          warn('styles.insert(css) threw; falling back to a tagged <style>', error);
        }
      } else {
        note('"styles" module unavailable; using a tagged <style> element');
      }
      if (typeof document === 'undefined') return () => {};
      try {
        const tag = document.createElement('style');
        tag.dataset.plugin = 'dsh-inkwell';
        tag.dataset.pluginCss = CSS_ID;
        tag.textContent = CSS;
        document.head.appendChild(tag);
        return () => {
          try {
            tag.remove();
          } catch (_ignored) {}
        };
      } catch (error) {
        warn('style installation failed entirely', error);
        return () => {};
      }
    }

    // ------------------------------------------------------- capability probes
    /**
     * Latch the first callable hook ever handed to the entry. The renderer
     * caches the standard seat per slot declaration, so this identity is
     * stable; latching keeps the hook-call count from oscillating regardless.
     */
    function useStable(fn) {
      const ref = React.useRef(fn);
      if (typeof ref.current !== 'function' && typeof fn === 'function') ref.current = fn;
      return ref.current;
    }

    /** READ: normalize an InputState snapshot (or a bare string) into the draft. */
    function draftOf(snapshot) {
      if (typeof snapshot === 'string') return snapshot;
      if (snapshot === null || typeof snapshot !== 'object') return '';
      // `draft` is the verified field (SessionInputShell.compose()); the rest
      // are bounded fallbacks in case the shape is renamed.
      const keys = ['draft', 'text', 'value'];
      for (let i = 0; i < keys.length; i += 1) {
        const value = snapshot[keys[i]];
        if (typeof value === 'string') return value;
      }
      return '';
    }

    /** Cancel a timer held in a ref, tolerating an already-cleared one. */
    function clearTimer(ref) {
      try {
        if (ref.current !== null) clearTimeout(ref.current);
        ref.current = null;
      } catch (_ignored) {}
    }

    /**
     * The placeholder code points the composer strips out of any text it is
     * handed (`REFERENCE_PLACEHOLDER_RE` in dsh-client-ui-conversation): the
     * chip range and the object-replacement character. Read back from the
     * composer, a prompt that contained one of these is shorter than what the
     * enhancement returned, which must NOT be mistaken for a user edit.
     */
    const COMPOSER_PLACEHOLDER_RE = /[\uE100-\uE11D\uFFFC]/gu;

    /** What the composer will actually hold after being handed `text`. */
    function composerReadback(text) {
      return typeof text === 'string' ? text.replace(COMPOSER_PLACEHOLDER_RE, '') : '';
    }

    /**
     * Whether `value` has the shape of the composer's own semantic draft
     * (`DraftSnapshot`): text plus the reference chips anchored in it. Quotes
     * and the leading command token are optional members of that shape.
     */
    function isDraftDocument(value) {
      return (
        value !== null &&
        typeof value === 'object' &&
        typeof value.text === 'string' &&
        Array.isArray(value.references)
      );
    }

    /**
     * The semantic draft behind an InputState: the visible text plus the
     * reference chips (`occurrences`). InputState carries no quotes, so this is
     * only the fallback for when the host facade cannot be read.
     */
    function draftDocumentFromState(state, text) {
      const snapshot = state !== null && typeof state === 'object' ? state : {};
      const list = Array.isArray(snapshot.occurrences) ? snapshot.occurrences : [];
      const references = [];
      for (let i = 0; i < list.length; i += 1) {
        const occurrence = list[i];
        if (occurrence === null || typeof occurrence !== 'object') continue;
        if (typeof occurrence.clipboardText !== 'string') continue;
        references.push({
          source: occurrence.source,
          ref: occurrence.ref,
          offset: occurrence.offset,
          length: occurrence.length,
          label: occurrence.label,
          clipboardText: occurrence.clipboardText,
          ...(occurrence.appearance === undefined ? {} : { appearance: occurrence.appearance }),
          ...(occurrence.invalid === undefined ? {} : { invalid: occurrence.invalid }),
        });
      }
      return { text: typeof text === 'string' ? text : draftOf(state), references };
    }

    /**
     * Does this draft hold inline atoms — reference chips, quotes, a claimed
     * command — that a plain-string write would remove?
     *
     * `setDraft(string)` is verified to clear the whole editor root and rebuild
     * only text paragraphs, which is exactly why handing it the enhanced text
     * used to drop every file chip and quote. A draft WITH atoms must therefore
     * be written as a structured document; without any, the plain string write
     * is kept byte for byte as before.
     */
    function hasInlineAtoms(document) {
      return (
        (Array.isArray(document.references) && document.references.length > 0) ||
        (Array.isArray(document.quotes) && document.quotes.length > 0) ||
        (document.command !== undefined && document.command !== null)
      );
    }

    /**
     * The argument handed to `setDraft`: a structured document only when it
     * carries atoms (the host restores those with `restoreDraft`); otherwise
     * its plain text, which leaves the no-atom behaviour unchanged.
     */
    function draftWriteArgument(document) {
      if (document === null || typeof document !== 'object') return document;
      if (hasInlineAtoms(document)) return document;
      return typeof document.text === 'string' ? document.text : document;
    }

    /**
     * WRITE: replace the whole draft, using the first callable writer.
     * `setDraft` is the verified member; it lands the caret at the end, which
     * is exactly the restored caret position we want.
     *
     * A structured document is only ever handed to `setDraft`: the remaining
     * candidate writers take plain text and would drop the atoms again, so
     * they are skipped for it (the caller keeps its snapshot and reports an
     * error rather than damaging the draft).
     */
    function writeDraft(actions, target) {
      if (actions === null || typeof actions !== 'object') return null;
      const argument = draftWriteArgument(target);
      const structured = argument !== null && typeof argument === 'object';
      const candidates = ['setDraft', 'replaceText', 'setText', 'updateText', 'setValue'];
      for (let i = 0; i < candidates.length; i += 1) {
        const name = candidates[i];
        if (structured && name !== 'setDraft') continue;
        const writer = actions[name];
        if (typeof writer !== 'function') continue;
        try {
          writer.call(actions, argument);
          return name;
        } catch (error) {
          warn('draft writer "' + name + '" threw', error);
        }
      }
      if (structured) return null;
      const ins = actions.insertText;
      const capture = actions.captureInsertion;
      if (typeof ins === 'function' && typeof capture === 'function') {
        try {
          const span = capture.call(actions);
          ins.call(actions, argument, span);
          return 'insertText';
        } catch (error) {
          warn('draft writer "insertText" threw', error);
        }
      }
      return null;
    }

    /**
     * Build the structured draft that replaces `origin` with `prompt` while
     * keeping every inline atom the composer held.
     *
     * A setDraft(string) write rebuilds text paragraphs only and deletes the
     * chips; the host restores structured documents with `restoreDraft` from
     * `{ text, references, quotes, command }`. So the enhanced text must be
     * expressed in that shape, with each atom re-anchored inside it:
     *
     *  - An atom the rewriter kept (its exact clipboard spelling — the
     *    `@"path"` mention or the quoted block — still appears in the text) is
     *    placed at the first unused occurrence of that spelling, in the
     *    original atom order.
     *  - An atom the rewriter dropped is appended at the end: a reference
     *    after a space, a quote on a new line. It is never omitted.
     *  - A claimed command is rebuilt only while the text still opens with its
     *    token, so the token is kept at the head when the rewriter dropped it.
     *
     * Returns `{ document, baseline }`: the payload for `setDraft`, and the
     * text the composer will hold after the write (compared against the live
     * draft to decide whether a revert is still truthful).
     */
    function composeEnhancedDraft(origin, prompt) {
      const raw = typeof prompt === 'string' ? prompt : '';
      let text = composerReadback(raw);
      let command;
      if (
        origin.command !== null &&
        typeof origin.command === 'object' &&
        typeof origin.command.token === 'string' &&
        origin.command.token !== ''
      ) {
        const token = origin.command.token;
        const spelling = token.trimEnd();
        if (spelling !== '' && !text.startsWith(token)) {
          // Keep the chip's token AND its argument separator at the head, so
          // the restored chip reads exactly as it did before.
          text = token + (text.startsWith(spelling) ? text.slice(spelling.length) : text);
        }
        command = { token };
      }
      const entries = [];
      const references = Array.isArray(origin.references) ? origin.references : [];
      for (let i = 0; i < references.length; i += 1) {
        const reference = references[i];
        if (reference === null || typeof reference !== 'object') continue;
        const snippet = origin.text.slice(reference.offset, reference.offset + reference.length);
        if (snippet === '') continue;
        entries.push({ kind: 'reference', data: reference, offset: reference.offset, snippet });
      }
      const quotes = Array.isArray(origin.quotes) ? origin.quotes : [];
      for (let i = 0; i < quotes.length; i += 1) {
        const quote = quotes[i];
        if (quote === null || typeof quote !== 'object' || typeof quote.text !== 'string') continue;
        const snippet = origin.text.slice(quote.offset, quote.offset + quote.length);
        if (snippet === '') continue;
        entries.push({ kind: 'quote', data: quote, offset: quote.offset, snippet });
      }
      entries.sort((a, b) => a.offset - b.offset);
      const placed = [];
      const dropped = [];
      let from = 0;
      for (let i = 0; i < entries.length; i += 1) {
        const entry = entries[i];
        const at = text.indexOf(entry.snippet, from);
        if (at === -1) {
          dropped.push(entry);
          continue;
        }
        placed.push({ kind: entry.kind, data: entry.data, offset: at, length: entry.snippet.length });
        from = at + entry.snippet.length;
      }
      for (let i = 0; i < dropped.length; i += 1) {
        const entry = dropped[i];
        let separator = '';
        if (text.length > 0) {
          if (entry.kind === 'quote') separator = text.endsWith('\n') ? '' : '\n';
          else separator = /\s$/.test(text) ? '' : ' ';
        }
        const offset = text.length + separator.length;
        text += separator + entry.snippet;
        placed.push({ kind: entry.kind, data: entry.data, offset, length: entry.snippet.length });
      }
      placed.sort((a, b) => a.offset - b.offset);
      const nextReferences = [];
      const nextQuotes = [];
      for (let i = 0; i < placed.length; i += 1) {
        const item = placed[i];
        if (item.kind === 'quote') {
          nextQuotes.push({
            offset: item.offset,
            length: item.length,
            text: item.data.text,
            ...(item.data.summary === undefined ? {} : { summary: item.data.summary }),
          });
          continue;
        }
        const reference = item.data;
        nextReferences.push({
          source: reference.source,
          ref: reference.ref,
          offset: item.offset,
          length: item.length,
          label: reference.label,
          clipboardText: reference.clipboardText,
          ...(reference.appearance === undefined ? {} : { appearance: reference.appearance }),
          ...(reference.invalid === undefined ? {} : { invalid: reference.invalid }),
        });
      }
      const document = {
        text,
        references: nextReferences,
        ...(nextQuotes.length === 0 ? {} : { quotes: nextQuotes }),
        ...(command === undefined ? {} : { command }),
      };
      return { document, baseline: text };
    }

    /** A plain, owned copy of a semantic draft (no host-cached object is kept). */
    function cloneDraftDocument(document) {
      const source = document !== null && typeof document === 'object' ? document : {};
      const references = [];
      const list = Array.isArray(source.references) ? source.references : [];
      for (let i = 0; i < list.length; i += 1) {
        const reference = list[i];
        if (reference === null || typeof reference !== 'object') continue;
        references.push({
          source: reference.source,
          ref: reference.ref,
          offset: reference.offset,
          length: reference.length,
          label: reference.label,
          clipboardText: reference.clipboardText,
          ...(reference.appearance === undefined ? {} : { appearance: reference.appearance }),
          ...(reference.invalid === undefined ? {} : { invalid: reference.invalid }),
        });
      }
      const copy = { text: typeof source.text === 'string' ? source.text : '', references };
      if (Array.isArray(source.quotes) && source.quotes.length > 0) {
        copy.quotes = source.quotes
          .filter((quote) => quote !== null && typeof quote === 'object')
          .map((quote) => ({ ...quote }));
      }
      if (
        source.command !== null &&
        typeof source.command === 'object' &&
        typeof source.command.token === 'string'
      ) {
        copy.command = { token: source.command.token };
      }
      return copy;
    }

    /**
     * GET one JSON endpoint. Returns the parsed object, or null for any
     * failure — a transport error, a non-2xx answer, or a body that is not a
     * JSON object. Callers then decide what a missing answer means for them,
     * which is why this reports nothing rather than throwing.
     */
    async function readJson(url) {
      try {
        const response = await fetch(url, { method: 'GET' });
        const body = await response.json().catch(() => null);
        return response.ok === true && body !== null && typeof body === 'object' ? body : null;
      } catch (error) {
        warn('read failed: ' + url, error);
        return null;
      }
    }

    /** Resolve the current active locale tag for the request body. */
    function activeLocale(fallback) {
      try {
        if (typeof document !== 'undefined') {
          const tag = document.documentElement?.lang;
          if (typeof tag === 'string' && tag !== '') return tag;
        }
      } catch (_ignored) {}
      return fallback;
    }

    // -------------------------------------------------------------- component
    /**
     * The four-state glyph.
     *
     * One 16x16 SVG holds all three shapes at once and the STATE decides which
     * of them is painted. That is what keeps the morph continuous and the row
     * still: the DOM box never changes size, no node is added or removed, and
     * the transitions only touch transform/opacity — properties that cannot
     * reflow the toolbar.
     *
     *   idle     star          the affordance
     *   morphing star -> ring  a brief, deliberate transition window
     *   busy     ring, spinning
     *   done     revert arrow  click restores the pre-enhancement draft
     */
    function StateGlyph(props) {
      const state = props.state;
      return h(
        'svg',
        {
          className: 'dpe-icon',
          viewBox: '0 0 16 16',
          width: 16,
          height: 16,
          fill: 'none',
          'aria-hidden': true,
          focusable: false,
        },
        // Star: the idle affordance.
        h('path', {
          className: 'dpe-glyph dpe-star',
          d: 'M8 1.6l1.15 2.9a3.2 3.2 0 0 0 1.85 1.85l2.9 1.15-2.9 1.15a3.2 3.2 0 0 0-1.85 1.85L8 13.4l-1.15-2.9a3.2 3.2 0 0 0-1.85-1.85L2.1 7.5l2.9-1.15a3.2 3.2 0 0 0 1.85-1.85L8 1.6z',
          stroke: 'currentColor',
          strokeWidth: 1.2,
          strokeLinejoin: 'round',
        }),
        // Ring: the busy indicator. Track + arc, never a filled disc, so the
        // silhouette of the star's outline is preserved through the morph.
        h(
          'g',
          { className: 'dpe-glyph dpe-ring' },
          h('circle', { className: 'dpe-ring-track', cx: 8, cy: 8, r: 5.2, strokeWidth: 1.3 }),
          h('circle', { className: 'dpe-ring-arc', cx: 8, cy: 8, r: 5.2, strokeWidth: 1.6 })
        ),
        // Revert: the user's own artwork, not a drawn glyph.
        // A full-box rect painted in currentColor THROUGH the artwork's alpha
        // mask (see .dpe-revert). Nothing is drawn by hand here: no path, no
        // stroke, no invented geometry — just a canvas for the supplied image.
        h('rect', {
          className: 'dpe-glyph dpe-revert',
          x: 0,
          y: 0,
          width: 16,
          height: 16,
        })
      );
    }

    /** How long the star -> ring morph is allowed to run before the spin owns it. */
    const MORPH_MS = 340;
    /**
     * Window after a revert in which a further press is treated as the tail of
     * the same gesture. Kept under a typical double-click interval (500ms) so a
     * deliberate enhance is never blocked, but long enough to absorb the second
     * click of a double-press on the revert arrow.
     */
    const REVERT_GUARD_MS = 400;
    /**
     * Last-resort watchdog on one enhancement request.
     *
     * Every ordinary outcome settles the promise chain: a 2xx, a 4xx/5xx, a
     * transport error, or our own abort. A HUNG request has none of those — a
     * stalled socket, a proxy that never answers, or a body stream that stops
     * mid-flight leaves `fetch`/`response.json()` pending forever, so `finish()`
     * never runs and the glyph stays `busy` with the button disabled for the
     * life of the page. That is a stuck control with no way out, and it is
     * reachable: the Host's own budget (index.js: DEFAULT_TIMEOUT_MS = 90s)
     * only fires if the Host PROCESS is alive to answer.
     *
     * Set well ABOVE the Host's budget, so a slow-but-healthy call still gets
     * the Host's own 504 (with its better message) instead of this generic
     * one. The watchdog therefore never changes a normal call's behaviour; it
     * only ends a request that would otherwise never end.
     */
    const REQUEST_WATCHDOG_MS = 120000;

    function PromptEnhancerButton(props) {
      const safe = props !== null && typeof props === 'object' ? props : {};
      const t =
        typeof safe.t === 'function'
          ? safe.t
          : (key) => {
              const table = DICTS.en;
              return typeof table[key] === 'string' ? table[key] : key;
            };

      const useInput = useStable(safe.useInput);
      // Verified seat: SnapshotSelectorHook<InputState>. Called unconditionally
      // for a given entry; a missing hook yields no draft, never a throw.
      let snapshot;
      try {
        snapshot = typeof useInput === 'function' ? useInput((state) => state) : undefined;
      } catch (error) {
        warn('useInput selector threw; treating the draft as unreadable', error);
        snapshot = undefined;
      }

      const draft = draftOf(snapshot);
      /** The same snapshot, readable from event handlers that must not close over a render. */
      const snapshotRef = React.useRef(undefined);
      snapshotRef.current = snapshot;
      const readCapable = typeof useInput === 'function';
      const actions = safe.inputActions;
      const writeCapable =
        actions !== null &&
        typeof actions === 'object' &&
        ['setDraft', 'replaceText', 'setText', 'updateText', 'setValue'].some(
          (name) => typeof actions[name] === 'function'
        );
      /**
       * Reads the host's own semantic draft for this session — including the
       * quotes InputState does not carry. Supplied by `apply` from the public
       * conversation service; absent in stand-ins that have no such service,
       * where the InputState-derived document (references only) is used.
       */
      const readHostDraft = typeof safe.readHostDraft === 'function' ? safe.readHostDraft : null;

      const sessionId = typeof safe.sessionId === 'string' ? safe.sessionId : '';
      const [busy, setBusy] = React.useState(false);
      const [error, setError] = React.useState(null);
      const [reverted, setReverted] = React.useState(false);
      const [morphing, setMorphing] = React.useState(false);
      /**
       * The pending revert target: the draft the user had immediately before the
       * last successful enhancement, or null when nothing is pending.
       *
       * It is held in BOTH a ref and state, and every mutation goes through
       * `armSnapshot` / `clearSnapshot` below, so the two CANNOT drift:
       *  - `pendingRevertRef` is the synchronous truth the click handler reads,
       *    because a press can land in the same tick as the write; and
       *  - `pendingRevert` is the truth the glyph paints from (`data-state`).
       * An earlier version kept the snapshot in a ref ALONE, so consuming it did
       * not re-render: the revert arrow stayed on screen while pressing it did
       * nothing. One value, two views, one writer — that is what makes paint and
       * behaviour share a single source of truth.
       *
       * `revertBaselineRef` is the text the enhancement actually WROTE into the
       * composer. Undo is only valid while the composer still holds exactly
       * that text: any manual edit (add, delete or change a character) makes
       * the arrow stale — see the effect below that clears it.
       */
      const [pendingRevert, setPendingRevert] = React.useState(null);
      const pendingRevertRef = React.useRef(null);
      /**
       * The semantic draft captured when an enhancement was pressed: its text
       * plus every inline atom (reference chips, quotes, claimed command). The
       * revert restores this document, so the chips come back with the text.
       */
      const captureOriginDraft = React.useCallback(() => {
        let hostDocument = null;
        if (readHostDraft !== null) {
          try {
            hostDocument = readHostDraft(sessionId);
          } catch (error) {
            warn('could not read the host draft snapshot', error);
            hostDocument = null;
          }
        }
        // Only trust the host snapshot when it describes the very text this
        // press will send (and later compare the result against): a snapshot
        // of some other revision would mix atoms from one draft into another.
        if (!isDraftDocument(hostDocument) || hostDocument.text !== draftRef.current) {
          hostDocument = draftDocumentFromState(snapshotRef.current, draftRef.current);
        }
        return cloneDraftDocument(hostDocument);
      }, [readHostDraft, sessionId]);
      /**
       * The text the enhancement actually WROTE into the composer, and the
       * matching painted state. Undo is valid only while the composer still
       * holds exactly this text: any manual edit (add, delete or change one
       * character) makes the snapshot stale immediately.
       */
      const [revertBaseline, setRevertBaseline] = React.useState(null);
      const revertBaselineRef = React.useRef(null);
      /** True once the composer has been observed holding the baseline text. */
      const revertBaselineSeenRef = React.useRef(false);
      /** The newest draft, readable from callbacks that must not close over it. */
      const draftRef = React.useRef('');
      draftRef.current = draft;
      const morphTimerRef = React.useRef(null);
      const abortRef = React.useRef(null);
      const timerRef = React.useRef(null);
      const revertedTimerRef = React.useRef(null);
      /** Ends a request that would otherwise stay pending forever (see REQUEST_WATCHDOG_MS). */
      const watchdogRef = React.useRef(null);
      /**
       * Synchronous single-flight guard for the enhance path.
       *
       * The module-level `inFlight` map cannot carry this on its own: it is
       * keyed by `sessionId` and is skipped entirely when the entry is handed
       * no `sessionId` (`sessionId === ''`), and even when it is keyed, it is
       * only read after the press has already been admitted. `busy` is React
       * state, so several clicks dispatched in ONE tick all observe the same
       * pre-render `busy === false`. The result is N identical POSTs and N
       * `setDraft` writes from a "single" press — the exact class of bug the
       * 400ms revert guard exists to prevent on the revert side. A ref is the
       * only value that is already updated by the time the next click runs.
       */
      const requestingRef = React.useRef(false);
      /** Monotonic per-mount request token; see `isCurrent` in the click handler. */
      const requestSeqRef = React.useRef(0);
      /** The draft + attachment count captured when a submit started; null while none is. */
      const submitDraftRef = React.useRef(null);
      /**
       * The last revert: when it landed and the text it restored. A press that
       * arrives inside `REVERT_GUARD_MS` with that same text still in the box is
       * the tail of the same "undo" gesture (a double-press on the arrow), and
       * re-enhancing the text the user just restored is the opposite of what
       * they asked for, so it is swallowed. Any edit in between clears the
       * match, so a deliberate enhance is never blocked.
       */
      const lastRevertRef = React.useRef({ at: 0, text: null });
      const mountedRef = React.useRef(true);

      // Report which probes resolved, once per entry mount.
      const reportedRef = React.useRef(false);
      if (!reportedRef.current) {
        reportedRef.current = true;
        note(
          'probe read=' +
            (readCapable ? 'useInput -> InputState.draft' : 'NONE') +
            ' write=' +
            (writeCapable ? 'inputActions.setDraft' : 'NONE') +
            (readCapable && writeCapable ? '' : ' (button stays disabled)')
        );
      }

      /**
       * The ONLY two places the snapshot changes. Both update the ref and the
       * state together on purpose: a clear that misses the state re-render is
       * exactly the "arrow is still showing but the revert is gone" bug.
       *
       * `baseline` is the text the enhancement actually wrote into the
       * composer. It is kept for the whole lifetime of the pending snapshot so
       * the render below can compare the live draft against it.
       */
      const armSnapshot = React.useCallback((value, baseline) => {
        pendingRevertRef.current = value;
        revertBaselineRef.current = typeof baseline === 'string' ? baseline : null;
        revertBaselineSeenRef.current = false;
        setRevertBaseline(typeof baseline === 'string' ? baseline : null);
        setPendingRevert(value);
      }, []);
      const clearSnapshot = React.useCallback(() => {
        pendingRevertRef.current = null;
        revertBaselineRef.current = null;
        revertBaselineSeenRef.current = false;
        setRevertBaseline(null);
        setPendingRevert(null);
      }, []);

      React.useEffect(() => {
        mountedRef.current = true;
        return () => {
          mountedRef.current = false;
          try {
            abortRef.current?.abort();
          } catch (_ignored) {}
          clearTimer(morphTimerRef);
          clearTimer(timerRef);
          clearTimer(revertedTimerRef);
          clearTimer(watchdogRef);
          // Release the synchronous single-flight latch too: the whole point of
          // dropping the entry is to leave no state that would refuse a press
          // if this component is ever remounted.
          requestingRef.current = false;
          if (sessionId !== '') inFlight.delete(sessionId);
        };
      }, [sessionId]);

      // A session switch invalidates the snapshot: restoring another session's
      // pre-enhancement text into this composer would be data corruption. The
      // clear goes through `clearSnapshot`, so the glyph flips back with it.
      React.useEffect(() => {
        clearSnapshot();
        setReverted(false);
        setMorphing(false);
      }, [sessionId, clearSnapshot]);

      /**
       * Cancel a pending revert when the draft is SUBMITTED.
       *
       * The distinguishing signal is `InputState.phase`, not the draft text.
       * Verified against the shipped composer (dsh-client-ui-conversation:
       * SessionInputShell.compose() publishes `phase: core.phase` from the
       * SubmitMachine): phase is 'plain' | 'claimed' | 'adjudicating' |
       * 'submitting' | 'sending', and ONLY a submit moves it off 'plain'
       * (`submit()` dispatches 'enter', which either adjudicates, submits a
       * claim, or sends). Typing, pasting, hand-clearing the box, and our own
       * `setDraft` all publish 'plain' unchanged. So "phase left plain" is a
       * composer-only fact, while "draft became empty" is ambiguous — a user who
       * simply clears the box must NOT lose the revert.
       *
       * The send is confirmed at SETTLEMENT rather than at its start: an attempt
       * the Host refuses returns to 'plain' with the draft untouched, and the
       * user may still want the enhancement undone. A successful submit clears
       * the committed text (the composer's own commit-draft effect retains only
       * what was typed during the flight), so a changed draft — or released
       * attachments — at settlement means the content left the composer.
       */
      const inputPhase =
        snapshot !== null && typeof snapshot === 'object' && typeof snapshot.phase === 'string'
          ? snapshot.phase
          : '';
      const submitInFlight =
        inputPhase === 'adjudicating' || inputPhase === 'submitting' || inputPhase === 'sending';
      const attachmentCount =
        snapshot !== null && typeof snapshot === 'object' && Array.isArray(snapshot.attachmentIds)
          ? snapshot.attachmentIds.length
          : 0;
      React.useEffect(() => {
        if (submitInFlight) {
          // Freeze what the composer held when the send started.
          if (submitDraftRef.current === null) {
            submitDraftRef.current = { draft, attachmentCount };
          }
          return;
        }
        const submitted = submitDraftRef.current;
        if (submitted === null) return;
        submitDraftRef.current = null;
        if (pendingRevertRef.current === null) return;
        // Two independent proofs that the content actually left the composer:
        // the text was committed away, or the sent attachments were released.
        // A refused/failed send returns to 'plain' with BOTH untouched, and the
        // user may still want the enhancement undone, so keep the snapshot.
        const draftLeft = draft !== submitted.draft;
        const attachmentsReleased = attachmentCount < submitted.attachmentCount;
        if (!draftLeft && !attachmentsReleased) return;
        clearSnapshot();
        setReverted(false);
        note('pending revert cancelled: the draft was submitted');
      }, [submitInFlight, draft, attachmentCount, clearSnapshot]);

      /**
       * Editing the enhanced prompt makes its undo stale.
       *
       * The snapshot was armed right after the enhancement wrote `baseline`
       * into the composer. While the composer still holds that exact text the
       * undo is valid; the moment a human edits it (adds, deletes or changes
       * any character) the arrow no longer describes an undo of anything the
       * composer contains, so the snapshot is dropped and the button returns to
       * idle.
       *
       * The FIRST observation of the baseline is recorded in a ref without
       * touching state: a composer that has not yet re-rendered the write must
       * not be mistaken for a user edit. Only a later mismatch — the draft was
       * seen holding the baseline and then moved away from it — clears.
       *
       * A submit in flight is left to the submit effect below, which owns that
       * transition and also notices released attachments.
       */
      React.useEffect(() => {
        if (pendingRevertRef.current === null) return;
        const baseline = revertBaselineRef.current;
        if (typeof baseline !== 'string') return;
        if (submitInFlight) return;
        if (draft === baseline) {
          revertBaselineSeenRef.current = true;
          return;
        }
        if (!revertBaselineSeenRef.current) return;
        clearSnapshot();
        setReverted(false);
        note('pending revert cancelled: the enhanced prompt was edited');
      }, [draft, submitInFlight, clearSnapshot]);

      const showError = React.useCallback((message) => {
        setError(message);
        clearTimer(timerRef);
        timerRef.current = setTimeout(() => {
          if (mountedRef.current) setError(null);
        }, 5000);
      }, []);

      const trimmed = typeof draft === 'string' ? draft.trim() : '';
      /**
       * Resolve the single visual state from the flags, in precedence order.
       *
       * `busy` wins over everything because an in-flight request owns the
       * glyph; `morphing` is the short window at the head of `busy` where the
       * star is still collapsing. `done` is a persistent, actionable state that
       * survives until the user reverts or enhances again — it must not depend
       * on the draft being non-empty, or emptying the box would silently strand
       * the user with no way back.
       */
      const hasSnapshot = pendingRevert !== null;
      /**
       * Whether the enhanced prompt is still exactly what the enhancement
       * wrote. While it is, the snapshot is a truthful undo; the moment the
       * draft differs from the baseline the arrow must not be offered and a
       * press must restore nothing.
       *
       * `revertBaseline === null` means the snapshot was armed without a
       * baseline (defensive: a writer that did not report its text), in which
       * case the old behaviour is kept rather than inventing a stale state.
       */
      const revertIsLive =
        pendingRevert !== null &&
        (revertBaseline === null || typeof draft !== 'string' || draft === revertBaseline);
      const state = busy ? (morphing ? 'morphing' : 'busy') : hasSnapshot && revertIsLive ? 'done' : 'idle';

      /**
       * A `done` button is actionable, and a `done` button is never inert.
       *
       * `state === 'done'` is only reachable while a snapshot is armed, and a
       * snapshot is only ever armed AFTER a writer accepted the enhanced prompt
       * (see the arm site below), so "arrow painted" already implies "a writer
       * existed". Gating the press on a second, independent `writeCapable`
       * re-check is what produced the reported "the arrow is there but clicking
       * it does nothing": the two conditions could disagree.
       *
       * So the only thing that may disable the revert affordance is an in-flight
       * enhancement (which already paints the busy glyph instead of the arrow).
       * If a write still fails at press time, `onRevert` surfaces an error
       * notice — a visible reaction, never a silent no-op.
       */
      const canRevert = hasSnapshot && revertIsLive && !busy;
      const disabled = hasSnapshot && revertIsLive
        ? !canRevert
        : !readCapable || !writeCapable || busy || trimmed === '';

      const idleLabel = !readCapable || !writeCapable ? t('action.unavailable') : trimmed === '' ? t('action.empty') : t('action.enhance');
      const label =
        state === 'done'
          ? t('action.revert')
          : state === 'busy' || state === 'morphing'
            ? t('action.enhancing')
            : idleLabel;

      /** Restore the pre-enhancement draft. Idempotent and never destructive. */
      const onRevert = React.useCallback(() => {
        const target = pendingRevertRef.current;
        if (target === null) return;
        // An edited enhanced prompt cannot be undone: the snapshot only
        // describes a draft that no longer exists in the composer. Drop it and
        // restore NOTHING.
        const baseline = revertBaselineRef.current;
        if (typeof baseline === 'string' && draftRef.current !== baseline) {
          clearSnapshot();
          setReverted(false);
          return;
        }
        // `target` is the whole semantic draft captured before the enhancement
        // (text + reference chips + quotes + command), so the write is a
        // structured one and the host rebuilds the chips with the text.
        const used = writeDraft(actions, target);
        if (used === null) {
          // Keep the snapshot: the user can try again once a writer exists.
          warn('no draft writer accepted the revert');
          showError(t('error.generic'));
          return;
        }
        // Consume through the single writer, so the painted state and the
        // handler's truth change in the same step and cannot disagree.
        clearSnapshot();
        lastRevertRef.current = { at: Date.now(), text: typeof target.text === 'string' ? target.text : '' };
        setReverted(true);
        note('draft reverted via "' + used + '"');
        clearTimer(revertedTimerRef);
        revertedTimerRef.current = setTimeout(() => {
          if (mountedRef.current) setReverted(false);
        }, 2200);
      }, [actions, clearSnapshot, showError, t]);

      const onClick = React.useCallback(
        (event) => {
          try {
            event?.preventDefault?.();
            event?.stopPropagation?.();
          } catch (_ignored) {}
          // The revert button is the same button in a different state. Read the
          // REF here, never a render-time value: a press can land in the same
          // tick as the write, and the ref is the only synchronous truth.
          if (pendingRevertRef.current !== null && !busy) {
            // The snapshot is only a truthful undo while the composer still
            // holds exactly the enhanced text. If a manual edit slipped in
            // before React's effect could observe it, the arrow is stale:
            // drop the snapshot and fall through — the button is an idle
            // "enhance" again, and a press on it starts a fresh enhancement.
            const baseline = revertBaselineRef.current;
            if (typeof baseline === 'string' && draftRef.current !== baseline) {
              clearSnapshot();
              setReverted(false);
            } else {
              onRevert();
              return;
            }
          }
          // A second press inside the guard window with the restored text still
          // untouched belongs to the same "undo" gesture: the revert was already
          // consumed, so the safest thing this press can do is nothing. Without
          // this it fell through to the enhance branch and re-enhanced the text
          // the user had just restored.
          const lastRevert = lastRevertRef.current;
          if (Date.now() - lastRevert.at < REVERT_GUARD_MS && draft === lastRevert.text) return;
          if (busy || trimmed === '') return;
          if (sessionId !== '' && inFlight.has(sessionId)) return;
          // Synchronous single-flight: `busy` is React state and still reads
          // false for every click dispatched in the same tick, and the map
          // above is bypassed when this entry has no sessionId. The ref is
          // already true by the time the next click runs.
          if (requestingRef.current) return;
          requestingRef.current = true;

          // Capture the complete semantic draft at the moment the press is
          // admitted. This is the revert target AND the source of the inline
          // atoms (reference chips, quotes, claimed command) that the enhanced
          // write must carry over: both are read from here so a chip can never
          // vanish between the request and the write.
          const originDraft = captureOriginDraft();

          const controller = typeof AbortController === 'function' ? new AbortController() : null;
          abortRef.current = controller;
          if (sessionId !== '') inFlight.set(sessionId, controller);
          // Enter the morph window first, then hand the glyph to the spinner.
          setMorphing(true);
          setBusy(true);
          setError(null);
          clearTimer(morphTimerRef);
          morphTimerRef.current = setTimeout(() => {
            if (mountedRef.current) setMorphing(false);
          }, MORPH_MS);

          /**
           * Settle THIS request and only this one.
           *
           * The sequence token matters because a watchdog-timed-out request
           * can still settle later (a transport that ignores `abort`, or a
           * body stream that finally errors). Without the token, that stale
           * settlement would clear `busy` and the single-flight latch while a
           * NEWER request is in flight, re-enabling the button under a live
           * spinner and permitting a second concurrent POST. Comparing the
           * token makes every late callback a no-op.
           */
          const token = (requestSeqRef.current += 1);
          const isCurrent = () => requestSeqRef.current === token;
          const finish = () => {
            if (!isCurrent()) return;
            requestingRef.current = false;
            if (sessionId !== '') inFlight.delete(sessionId);
            clearTimer(morphTimerRef);
            clearTimer(watchdogRef);
            if (mountedRef.current) {
              setMorphing(false);
              setBusy(false);
            }
          };
          // Watchdog: a request that never settles has no `.then`, no `.catch`
          // and no abort, so without this the busy state is permanent. It
          // settles the UI through `finish()` itself rather than relying on
          // the abort being honoured — a transport that ignores `signal` would
          // otherwise leave the glyph spinning even after the notice appeared.
          clearTimer(watchdogRef);
          watchdogRef.current = setTimeout(() => {
            watchdogRef.current = null;
            if (!isCurrent()) return;
            try {
              controller?.abort();
            } catch (_ignored) {}
            finish();
            if (!mountedRef.current) return;
            showError(t('error.network'));
          }, REQUEST_WATCHDOG_MS);

          let pending;
          try {
            pending = fetch(ENDPOINT, {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              // `sessionId` is sent ALWAYS, never conditionally: the slot hands
              // '' when it has none and the Host reads empty as "no context",
              // so a conditional could only add a branch that disagrees with
              // the composer this button is actually sitting in.
              body: JSON.stringify({ text: draft, locale: activeLocale(NS), sessionId }),
              signal: controller?.signal,
            });
          } catch (error) {
            warn('fetch failed to start', error);
            showError(t('error.network'));
            finish();
            return;
          }

          Promise.resolve(pending)
            .then((response) =>
              Promise.resolve(response.json()).then(
                (body) => ({ response, body }),
                () => ({ response, body: null })
              )
            )
            .then(({ response, body }) => {
              // A superseded request must not touch the composer: writing its
              // prompt would overwrite text the user is editing now, and arming
              // its snapshot would offer a revert to a draft nobody saw.
              if (!mountedRef.current || !isCurrent()) return;
              const ok = body !== null && typeof body === 'object' && body.ok === true;
              if (response.ok === true && ok && typeof body.prompt === 'string' && body.prompt.trim() !== '') {
                // What the composer held when this enhancement was pressed,
                // as a semantic draft: text plus every inline atom. `previous`
                // is kept for the notice only; the revert is armed with the
                // whole document so chips and quotes return with the text.
                const previous = originDraft;
                const composed = composeEnhancedDraft(previous, body.prompt);
                const used = writeDraft(actions, composed.document);
                if (used === null) {
                  warn('no draft writer accepted the enhanced prompt');
                  showError(t('error.generic'));
                } else {
                  // Keep the pre-enhancement text as the revert target: `previous`
                  // is the draft captured when THIS enhancement was pressed.
                  // Stored only after the write succeeded, so a failed write
                  // cannot arm a revert that would paste back text nobody saw.
                  // The BASELINE is what the composer will actually HOLD after
                  // the write — the composer strips reference placeholders, so
                  // comparing against the raw prompt would report an untouched
                  // draft as edited. Undo stays valid only while the composer
                  // still holds exactly this text.
                  armSnapshot(previous, composed.baseline);
                  note('draft replaced via "' + used + '"');
                }
                return;
              }
              if (response.ok === true && ok) {
                showError(t('error.empty_result'));
                return;
              }
              const detail =
                body !== null && typeof body === 'object' && typeof body.error === 'string' ? body.error : '';
              if (detail !== '') warn('host rejected the request: ' + detail);
              showError(t('error.generic'));
            })
            .catch((failure) => {
              if (failure?.name === 'AbortError') return;
              if (!mountedRef.current || !isCurrent()) return;
              warn('request failed', failure);
              showError(t('error.network'));
            })
            .then(finish, finish);
        },
        [actions, armSnapshot, busy, captureOriginDraft, draft, onRevert, sessionId, showError, t, trimmed]
      );

      return h(
        'span',
        { className: 'dpe-root' },
        h(
          'button',
          {
            type: 'button',
            className: 'dpe-button',
            'aria-label': label,
            'aria-busy': busy ? 'true' : undefined,
            title: error !== null ? label + ' — ' + error : label,
            disabled,
            'data-state': state,
            'data-busy': busy ? '' : undefined,
            'data-dsh-inkwell': '',
            onClick,
          },
          h(StateGlyph, { state })
        ),
        error !== null
          ? h('span', { className: 'dpe-error', role: 'alert' }, error)
          : null,
        h(
          'span',
          { className: 'dpe-sr', 'aria-live': 'polite' },
          error !== null ? error : reverted ? t('action.reverted') : state === 'done' ? t('action.revert') : busy ? t('action.enhancing') : ''
        )
      );
    }

    /**
     * The slot entry never blanks: a render or hook failure inside the button
     * degrades to nothing rendered for this entry, not the whole row.
     */
    class Guard extends React.Component {
      constructor(props) {
        super(props);
        this.state = { failed: false };
      }
      static getDerivedStateFromError() {
        return { failed: true };
      }
      componentDidCatch(error) {
        warn('button render failed; entry suppressed', error);
      }
      render() {
        // Optional-chained: a renderer that hands a boundary null props (or a
        // shim that does) must not turn this guard into the crash it exists to
        // prevent.
        try {
          if (this.state !== null && typeof this.state === 'object' && this.state.failed === true) return null;
          const children = this.props !== null && this.props !== undefined ? this.props.children : null;
          return children === undefined ? null : children;
        } catch (error) {
          warn('guard render failed; entry suppressed', error);
          return null;
        }
      }
    }

    /**
     * The three conversation-context modes the Host accepts, in the order the
     * picker lists them.
     */
    const CONTEXT_MODES = ['off', 'turns', 'userOnly'];
    /** The turn counts the picker offers; the Host accepts 1..20 and nothing else. */
    const CONTEXT_TURN_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];

    /** A stored context mode, or null when the value is not one of the three. */
    function parseContextMode(value) {
      return CONTEXT_MODES.indexOf(value) >= 0 ? value : null;
    }

    /**
     * A stored turn count, or null when the value is not an integer in 1..20.
     *
     * A numeric string is accepted on READ only, so a Host that serialises the
     * field as text still displays what it stored. Every value this module
     * WRITES is a number: the count can only come from the picker or from this
     * function.
     */
    function parseContextTurns(value) {
      const numeric = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
      return Number.isInteger(numeric) && numeric >= 1 && numeric <= 20 ? numeric : null;
    }

    /**
     * The plugin's own settings page (`settings.section`).
     *
     * Four fields: the style keywords the rewrite should follow, the model that
     * runs it, and the conversation-context mode with its turn count. The page
     * reads on mount (so it always shows what is actually stored), edits a
     * local draft, and saves explicitly — an autosave would fire a write on
     * every keystroke of a text the user is still composing.
     */
    function SettingsSection(props) {
      const safe = props !== null && typeof props === 'object' ? props : {};
      const t =
        typeof safe.t === 'function'
          ? safe.t
          : (key) => (typeof DICTS.en[key] === 'string' ? DICTS.en[key] : key);

      const [text, setText] = React.useState('');
      const [saved, setSaved] = React.useState('');
      /**
       * The other three settings, each as its own (value, saved) pair so an edit
       * to one never marks another dirty and Save can tell which changed.
       *
       * `model`: '' means "follow the agent's current model".
       * `contextMode` / `contextTurns`: the defaults are the product decision
       * that context reading is ON — `turns` + 3 — so a stored document that
       * predates these fields reads as "on", never as "off".
       *
       * `adopt` writes ALL THREE at once from one payload; it is the only way
       * they are ever replaced, so a load and a save echo cannot drift apart.
       * Each field falls back to its own stored/edited value when the payload
       * omits it (a Host that predates the field).
       */
      const [fields, setFields] = React.useState({ model: '', contextMode: 'turns', contextTurns: 3 });
      const [fieldsSaved, setFieldsSaved] = React.useState({ model: '', contextMode: 'turns', contextTurns: 3 });
      const adopt = React.useCallback((body, previous) => {
        const base = previous || { model: '', contextMode: 'turns', contextTurns: 3 };
        const next = {
          model: typeof body.model === 'string' ? body.model : base.model,
          contextMode: parseContextMode(body.contextMode) ?? base.contextMode,
          contextTurns: parseContextTurns(body.contextTurns) ?? base.contextTurns,
        };
        setFields(next);
        setFieldsSaved(next);
      }, []);
      /** The account's catalog, read live. Never cached to disk. */
      const [modelGroups, setModelGroups] = React.useState([]);
      const [modelsState, setModelsState] = React.useState('loading');
      const [status, setStatus] = React.useState('loading');
      // The server's own reason for a rejected save, shown next to the badge so
      // a refusal names its cause instead of reading as a broken button.
      const [saveFailDetail, setSaveFailDetail] = React.useState('');
      const [busy, setBusy] = React.useState(false);
      const mountedRef = React.useRef(true);
      /**
       * `loadedRef` records whether the stored list was ever read successfully.
       * It gates SAVING, not just rendering: while the load has failed we do not
       * know what is on disk, so accepting an edit would silently overwrite the
       * user's saved keywords with whatever this page currently shows. That was
       * a real data-loss path — a transient GET failure left an empty box, and
       * typing plus Save replaced the stored list.
       */
      const loadedRef = React.useRef(false);
      /** One write at a time; a fast second click must not POST twice. */
      const inFlightRef = React.useRef(false);
      const savedTimerRef = React.useRef(null);
      const [attempt, setAttempt] = React.useState(0);

      React.useEffect(() => {
        mountedRef.current = true;
        return () => {
          mountedRef.current = false;
          clearTimer(savedTimerRef);
        };
      }, []);

      // Load what is stored, so reopening the page echoes the saved value, and
      // the account's live model catalog beside it. Read on every mount: this
      // plugin never keeps its own copy of either.
      React.useEffect(() => {
        let cancelled = false;
        const alive = () => !cancelled && mountedRef.current;
        loadedRef.current = false;
        setStatus('loading');
        (async () => {
          const stored = await readJson(SETTINGS_ENDPOINT);
          if (!alive()) return;
          if (stored === null || !Array.isArray(stored.keywords)) {
            warn('settings load failed', stored);
            setStatus('load-failed');
            return;
          }
          const joined = stored.keywords.join('\n');
          loadedRef.current = true;
          setText(joined);
          setSaved(joined);
          // A document written before a field existed reads as that field's
          // default; an out-of-range or unknown value cannot be shown honestly
          // by the 1..20 picker, so it reads as the default too.
          adopt(stored);
          setStatus('ready');
        })();
        (async () => {
          const catalog = await readJson(MODELS_ENDPOINT);
          if (!alive()) return;
          if (catalog === null || !Array.isArray(catalog.groups)) {
            setModelsState('unavailable');
            return;
          }
          setModelGroups(catalog.groups);
          setModelsState('ready');
        })();
        return () => {
          cancelled = true;
        };
      }, [attempt, adopt]);

      const parse = (value) =>
        String(value)
          .split('\n')
          .map((line) => line.trim())
          .filter((line) => line !== '');

      /** The value the server will store, as a comparable string. */
      const canonical = (value) => parse(value).join('\n');

      // Compare NORMALISED text, not raw text: "  a  \n\n b " and "a\nb" are
      // the same stored list, so a whitespace-only edit must not arm the button
      // (and the loaded text already came back normalised, which would
      // otherwise mark a freshly opened page as dirty).
      // Both settings contribute to "is there something to save", and each is
      // compared against its own saved value: editing one never marks the
      // other changed.
      const keywordsDirty = canonical(text) !== canonical(saved);
      const settingsDirty =
        fields.model !== fieldsSaved.model ||
        fields.contextMode !== fieldsSaved.contextMode ||
        fields.contextTurns !== fieldsSaved.contextTurns;
      const dirty = keywordsDirty || settingsDirty;

      const onSave = React.useCallback(() => {
        // Guard on a ref, not on `busy`: three clicks in one tick all read the
        // same stale `busy===false` and each fire their own POST.
        if (inFlightRef.current) return;
        if (!loadedRef.current) {
          setStatus('load-failed');
          return;
        }
        inFlightRef.current = true;
        setBusy(true);
        // A new attempt drops the previous attempt's reason.
        setSaveFailDetail('');
        setStatus('saving');
        (async () => {
          try {
            const response = await fetch(SETTINGS_ENDPOINT, {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              // EVERY setting travels on every save, not only the changed one.
              // The page holds all four values, so this is what makes a save
              // unable to leave a sibling field behind whatever the user last
              // touched; the echoed response is what re-syncs the controls.
              body: JSON.stringify({ keywords: parse(text), ...fields }),
            });
            const body = await response.json().catch(() => null);
            if (!mountedRef.current) return;
            if (response.ok === true && body !== null && body.ok === true && Array.isArray(body.keywords)) {
              // Echo the SERVER's normalised list: trimming and de-duplication
              // happen there, so this is what the next enhancement will read.
              const joined = body.keywords.join('\n');
              setText(joined);
              setSaved(joined);
              // Echo the SERVER's stored values: trimming and de-duplication
              // happen there, so adopting them keeps every control showing
              // exactly what the next enhancement will use.
              adopt(body, fields);
              setStatus('saved');
              // Clear the badge after a moment; a permanent "Saved" label reads
              // as a stuck state the next time the page is looked at.
              clearTimer(savedTimerRef);
              savedTimerRef.current = setTimeout(() => {
                if (mountedRef.current) setStatus((current) => (current === 'saved' ? 'ready' : current));
              }, 2000);
            } else {
              // Carry the server's own reason into the badge instead of a flat
              // "save failed": a rejected save told the user nothing about WHY,
              // so a refusal caused by a now-removed limit looked like a broken
              // button. `saveFailDetail` is cleared on the next attempt.
              const reason =
                body !== null && typeof body === 'object' && typeof body.error === 'string' ? body.error.trim() : '';
              setSaveFailDetail(reason);
              setStatus('save-failed');
            }
          } catch (error) {
            warn('settings save failed', error);
            if (mountedRef.current) {
              setSaveFailDetail('');
              setStatus('save-failed');
            }
          } finally {
            inFlightRef.current = false;
            if (mountedRef.current) setBusy(false);
          }
        })();
        // `model` MUST be in the dependency list: the POST body is built from
        // this closure, so omitting it froze the request at the model value the
        // component had when Save was first created — a model-only change was
        // then sent as whatever was selected at mount time (usually "").
        // The context pair is in it for exactly the same reason.
      }, [text, fields, adopt]);

      const onClear = React.useCallback(() => {
        setText('');
        setStatus('ready');
      }, []);

      const onRetry = React.useCallback(() => {
        setAttempt((n) => n + 1);
      }, []);

      const loadFailed = status === 'load-failed';
      const message =
        status === 'saved'
          ? t('settings.saved')
          : status === 'save-failed'
            ? // Prefer the server's explanation; fall back to the generic copy
              // only when the failure had no reason attached (a network error).
              saveFailDetail !== ''
              ? t('settings.saveFailed') + ': ' + saveFailDetail
              : t('settings.saveFailed')
            : loadFailed
              ? t('settings.loadFailed')
              : status === 'saving'
                ? t('settings.saving')
                : status === 'loading'
                  ? t('settings.loading')
                  : '';

      // Whether the keyword box currently holds anything. This single fact
      // drives BOTH actions' availability, so save and clear can never
      // disagree with each other or with what the box shows.
      const boxEmpty = text.trim() === '';

      // Why the primary action cannot be pressed right now. The disabled STATE
      // is load-bearing (an unchanged document must not send a no-op write, and
      // a failed load must not overwrite settings that were never read), so the
      // reason is surfaced instead of the gate being loosened.
      const saveBlockedReason = loadFailed
        ? t('settings.loadFailed')
        : status === 'loading'
          ? t('settings.loading')
          : busy
            ? t('settings.saving')
            : !dirty
              ? t('settings.noChanges')
              : '';
      // Save answers "did ANY setting change", not "is the keyword box full".
      // It used to require a non-empty box, which made a model-only change
      // unsaveable whenever the keywords happened to be blank — the same
      // `boxEmpty` flag that legitimately gates Clear was gating Save too.
      // Clear is the one that must follow the box: with nothing typed there is
      // nothing to clear.
      const saveDisabled = busy || loadFailed || status === 'loading' || !dirty;
      const clearDisabled = busy || status === 'loading' || loadFailed || boxEmpty;

      /**
       * A stored model that the live catalog does not list still has to be
       * SHOWN. `<select value>` with no matching `<option>` silently falls back
       * to the first option, so a saved `provider::model` whose provider is
       * temporarily unlisted (adapter not loaded, model retired, sign-in
       * changed) painted the control as "follow the agent" while the stored
       * value still held the real choice. The UI then disagreed with
       * what is stored, and the first edit to either setting persisted the
       * WRONG model — the displayed default instead of the saved choice.
       *
       * The fix is one extra option that exists only in that mismatch, so the
       * control keeps showing the truth without pretending the entry is
       * selectable from the catalog.
       */
      let modelInCatalog = fields.model === '';
      for (let gi = 0; gi < modelGroups.length && !modelInCatalog; gi += 1) {
        const group = modelGroups[gi];
        const entries = group !== null && typeof group === 'object' && Array.isArray(group.models) ? group.models : [];
        for (let mi = 0; mi < entries.length; mi += 1) {
          if (String(group.provider) + '::' + String(entries[mi].id) === fields.model) {
            modelInCatalog = true;
            break;
          }
        }
      }
      const showRetainedModel = fields.model !== '' && !modelInCatalog;

      return h(
        'div',
        { className: 'dpe-section' },
        h('div', { className: 'dpe-section-head' }, t('settings.title')),
        h('p', { className: 'dpe-section-desc' }, t('settings.description')),
        h('label', { className: 'dpe-section-label', htmlFor: 'dpe-keywords' }, t('settings.keywordsLabel')),
        h('textarea', {
          id: 'dpe-keywords',
          className: 'dpe-section-input',
          rows: 6,
          spellCheck: false,
          placeholder: t('settings.keywordsPlaceholder'),
          value: text,
          // Editing is refused while the stored value is unknown: anything
          // typed then saved would replace keywords the user cannot see.
          disabled: busy || status === 'loading' || loadFailed,
          onChange: (event) => {
            setText(event.target.value);
            if (status === 'saved' || status === 'save-failed') setStatus('ready');
          },
        }),
        h('p', { className: 'dpe-section-hint' }, t('settings.keywordsHint')),
        // The enhancement-model picker: its own row, its own value, its own
        // hint. Options come from the account's live catalog; '' is the
        // explicit "follow the agent" default and is always present.
        h('label', { className: 'dpe-section-label', htmlFor: 'dpe-model' }, t('settings.modelLabel')),
        h(
          'select',
          {
            id: 'dpe-model',
            className: 'dpe-section-input dpe-section-select',
            value: fields.model,
            disabled: busy || status === 'loading' || loadFailed || modelsState === 'loading',
            onChange: (event) => {
              const value = event.target.value;
              setFields((current) => ({ ...current, model: value }));
              if (status === 'saved' || status === 'save-failed') setStatus('ready');
            },
          },
          h('option', { value: '' }, t('settings.modelDefault')),
          showRetainedModel
            ? h('option', { value: fields.model }, fields.model + ' · ' + t('settings.modelUnavailable'))
            : null,
          modelGroups.flatMap((group) =>
            group.models.map((entry) =>
              h(
                'option',
                { key: group.provider + '::' + entry.id, value: group.provider + '::' + entry.id },
                group.name + ' · ' + entry.name
              )
            )
          )
        ),
        h(
          'p',
          { className: 'dpe-section-hint' },
          modelsState === 'unavailable' ? t('settings.modelUnavailable') + ' — ' + t('settings.modelHint') : t('settings.modelHint')
        ),
        // The conversation-context picker: the same row shape as the model
        // picker above it (label, control, hint), so the two read as one field
        // group. Its own value, its own saved twin, its own hint.
        h('label', { className: 'dpe-section-label', htmlFor: 'dpe-context-mode' }, t('settings.contextLabel')),
        h(
          'select',
          {
            id: 'dpe-context-mode',
            className: 'dpe-section-input dpe-section-select',
            value: fields.contextMode,
            disabled: busy || status === 'loading' || loadFailed,
            onChange: (event) => {
              const value = event.target.value;
              setFields((current) => ({ ...current, contextMode: value }));
              if (status === 'saved' || status === 'save-failed') setStatus('ready');
            },
          },
          h('option', { value: 'off' }, t('settings.contextOff')),
          h('option', { value: 'turns' }, t('settings.contextTurns')),
          h('option', { value: 'userOnly' }, t('settings.contextUserOnly'))
        ),
        h('p', { className: 'dpe-section-hint' }, t('settings.contextHint')),
        h('label', { className: 'dpe-section-label', htmlFor: 'dpe-context-turns' }, t('settings.contextCountLabel')),
        h(
          'select',
          {
            id: 'dpe-context-turns',
            className: 'dpe-section-input dpe-section-select',
            value: fields.contextTurns,
            // `off` is the ONLY thing that disables the count, and it does so
            // through the real attribute: the muted look then comes from
            // .dpe-section-input:disabled and cannot drift from the behaviour.
            disabled: busy || status === 'loading' || loadFailed || fields.contextMode === 'off',
            onChange: (event) => {
              const value = Number(event.target.value);
              setFields((current) => ({ ...current, contextTurns: value }));
              if (status === 'saved' || status === 'save-failed') setStatus('ready');
            },
          },
          CONTEXT_TURN_OPTIONS.map((count) => h('option', { key: count, value: count }, String(count)))
        ),
        h('p', { className: 'dpe-section-hint' }, t('settings.contextCountHint')),
        h(
          'div',
          { className: 'dpe-section-actions' },
          h(
            'button',
            {
              type: 'button',
              className: 'dpe-section-save',
              onClick: onSave,
              disabled: saveDisabled,
              // Paint and behaviour read the same flag, so the muted look can
              // never appear on a button that still works (or vice versa).
              // For Save that flag is "is save unavailable", NOT "is the box
              // empty": a pending model change is saveable with a blank box.
              'data-empty': saveDisabled ? 'true' : 'false',
              // A greyed control with no explanation reads as broken. Keyboard
              // and screen-reader users get the same reason through
              // aria-disabled + the title; pointer users get it on hover.
              'aria-disabled': saveDisabled ? 'true' : 'false',
              title: saveDisabled && saveBlockedReason !== '' ? saveBlockedReason : undefined,
            },
            busy ? t('settings.saving') : t('settings.save')
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'dpe-section-clear',
              onClick: onClear,
              // Clearing only edits the local draft, which still has to be
              // Saved. It is unavailable exactly while the box is empty —
              // there is nothing to clear, so it joins save in the muted look
              // rather than sitting there looking pressable.
              disabled: clearDisabled,
              'data-empty': boxEmpty ? 'true' : 'false',
              'aria-disabled': clearDisabled ? 'true' : 'false',
              title:
                clearDisabled && !busy && loadFailed === false && status !== 'loading'
                  ? t('settings.keywordsHint')
                  : undefined,
            },
            t('settings.clear')
          ),
          loadFailed
            ? h(
                'button',
                { type: 'button', className: 'dpe-section-retry', onClick: onRetry, disabled: busy },
                t('settings.retry')
              )
            : null,
          message !== ''
            ? h('span', { className: 'dpe-section-status', role: 'status' }, message)
            : null
        )
      );
    }

    return {
      name: 'dsh-inkwell', // = fiber.name → entry.registrant (client-runner:555)
      inject: ['slots', 'locale'],
      apply(ctx) {
        // Dictionaries first: the slot's `t` must resolve on its first render.
        // The service throws when a namespace already holds a locale, which
        // happens on a re-apply before the previous effect's cleanup settles;
        // that is not fatal (the old dictionary is still installed), so the
        // failure is contained rather than allowed to abort `apply`.
        ctx.effect(() => {
          try {
            return ctx.locale.register(NS, {
              en: DICTS.en,
              zh: DICTS.zh,
            });
          } catch (error) {
            warn('locale registration skipped', error);
            return () => {};
          }
        }, 'dsh-inkwell: copy');
        const t = ctx.locale.bind(NS);

        ctx.effect(installStyles, 'dsh-inkwell: styles');

        /**
         * Read the host's semantic draft (`{ text, references, quotes, command }`)
         * for one session through the public `conversation.input` service.
         *
         * `InputState` exposes only the visible text and `occurrences`; quotes
         * live on `SessionInput.draftSnapshot` alone, which is why this read
         * exists. It returns null whenever the service or the session binding
         * is unavailable, and the button then falls back to the
         * InputState-derived document (references only).
         */
        let readHostDraft = null;
        try {
          if (typeof ctx.get === 'function') {
            readHostDraft = (sessionId) => {
              try {
                const sessions = ctx.get('sessions');
                const conversation = ctx.get('conversation');
                if (
                  !sessions ||
                  !conversation ||
                  !conversation.input ||
                  typeof conversation.input.for !== 'function' ||
                  typeof sessions.binding !== 'function'
                ) {
                  return null;
                }
                const id = typeof sessionId === 'string' ? sessionId : '';
                if (id === '') return null;
                const binding = sessions.binding(id);
                if (!binding || !binding.ctx) return null;
                const input = conversation.input.for(binding.ctx);
                const value = input ? input.draftSnapshot : undefined;
                return value !== null &&
                  typeof value === 'object' &&
                  typeof value.text === 'string' &&
                  Array.isArray(value.references)
                  ? value
                  : null;
              } catch (error) {
                warn('host draft snapshot unavailable', error);
                return null;
              }
            };
          }
        } catch (error) {
          warn('conversation services unavailable; draft atoms come from InputState only', error);
        }

        ctx.slots.inject('conversation.input.right', () =>
          ctx.slots.register(
            {
              name: 'conversation.input.right',
              id: 'dsh-inkwell',
              // Negative order sorts this entry ahead of the row's other
              // occupants (the WorkBuddy credit readout registers at 4) while
              // the whole row still renders before `conversation.input.model`.
              order: -20,
              inject: () => ({ t, readHostDraft }),
            },
            (props) => h(Guard, null, h(PromptEnhancerButton, props))
          )
        );

        // The plugin's own page in Settings, positioned just after the shipped
        // `plugins` section (order 15) so it sits with the other plugin pages.
        ctx.slots.inject('settings.section', () => {
          const disposeSection = ctx.slots.register(
            {
              name: 'settings.section',
              id: 'dsh-inkwell',
              order: 16,
              locale: NS,
              label: () => t('settings.title'),
              inject: () => ({ t }),
            },
            (props) => h(Guard, null, h(SettingsSection, props))
          );
          const disposeIcon = ctx.slots.inject('settings.section.icon', () =>
            ctx.slots.register({ name: 'settings.section.icon', id: 'dsh-inkwell', locale: NS }, () =>
              h(
                'svg',
                {
                  viewBox: '0 0 16 16',
                  width: 16,
                  height: 16,
                  fill: 'none',
                  'aria-hidden': true,
                  focusable: false,
                },
                h('path', {
                  d: 'M8 1.6l1.15 2.9a3.2 3.2 0 0 0 1.85 1.85l2.9 1.15-2.9 1.15a3.2 3.2 0 0 0-1.85 1.85L8 13.4l-1.15-2.9a3.2 3.2 0 0 0-1.85-1.85L2.1 7.5l2.9-1.15a3.2 3.2 0 0 0 1.85-1.85L8 1.6z',
                  stroke: 'currentColor',
                  strokeWidth: 1.2,
                  strokeLinejoin: 'round',
                })
              )
            )
          );
          return () => {
            try {
              disposeIcon();
            } catch (_ignored) {}
            try {
              disposeSection();
            } catch (_ignored) {}
          };
        });
      },
    };
  },
});
