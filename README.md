# dsh-inkwell

English | [中文](#中文)

A DeepSeek Harness plugin that adds a one-click prompt-enhance button to the composer toolbar. It rewrites the draft prompt into a clearer, fuller, directly executable version — keeping the original intent and language — and lets you revert to exactly what you had before.

The button sits in the composer's trailing control row, immediately before the model picker.

---

## Features

- **One-click enhancement.** Click the ✦ button and the draft is replaced by an enhanced version, produced through the Harness LLM route.
- **Four-state glyph.** The icon morphs from a star, to a spinner ring while the request runs, to a revert arrow once a result lands. All four states share the same transparent button base as their neighbours, so the toolbar row never shifts or changes shape.
- **Revert, while the result is untouched.** After a successful enhancement the glyph becomes a revert arrow; clicking it restores the exact pre-enhancement draft. Editing the enhanced text withdraws the arrow immediately, and pressing the button then starts a fresh enhancement of what you now have — it never restores the old text.
- **Style keywords.** A settings page holds free-form style keywords that shape how the rewrite is written — tone, register, level of detail.
- **Independent enhancement model.** Choose which model the rewrite runs on, in the same settings page. This choice is independent of the agent's own model selection and never changes it. When left unset, the agent's current model is used.
- **Conversation context.** Optionally send the last N turns of the current session along with your draft, so the rewrite can follow what you already said. Three modes — off, last N turns, or your own messages only — with the turn count selectable from 1 to 20.
- **Bilingual UI.** English and Chinese, following the harness locale.

## Installation

### From the Harness UI

Open **Settings → Plugins → Add plugin**, enter the repository URL, and install:

```
https://github.com/2750599332-art/dsh-inkwell
```

### Using the `dsh` CLI

```sh
dsh plugin add https://github.com/2750599332-art/dsh-inkwell
```

### From a local checkout

Point the Harness at the checkout directory, or add it as a bundle in your profile. The package declares `dsh.bundle`, which is what makes it installable.

## Usage

1. Type or paste a prompt in the composer.
2. Click the ✦ button in the tool row.
3. The draft is replaced with the enhanced prompt once the model responds.
4. Click the revert arrow to go back to your original text — or just start editing the result and keep going. The arrow is only a truthful undo while the box still holds exactly what the enhancement wrote, so your first edit retires it.

Files attached to the same draft keep their reference chips (and any quoted block keeps its quote) through both steps. When the enhanced text repeats the chip's `@"path"` mention the chip stays there; when the rewritten text does not carry the mention, the chip is appended after the enhanced prompt. A revert puts the original text, chips and quotes back where they were.

The button is disabled while the composer is empty, and while an enhancement is already in flight. Every enhancement snapshots the draft as it stood immediately before *that* enhancement, so a revert after an edit-then-enhance cycle returns to the text the second enhancement replaced, not to the original.

## Settings

**Settings → Plugins → Prompt enhancer** (or the settings section named by the plugin's locale entry).

### Style keywords

One keyword per line, for example:

```
concise
formal tone
beginner friendly
```

These affect *how* the prompt is written — its register, tone, and level of detail. They cannot make the rewrite add a technology or a requirement the original text did not mention; that boundary is enforced in the instruction and in a post-generation check. Leaving the box empty keeps the default behaviour.

Saved immediately to `<DSH_HOME>/prompt-enhancer/keywords.json`. Saving keywords and saving the model are independent: one never overwrites the other.

### Enhancement model

A dropdown listing the models the signed-in account currently offers, read live from the Harness LLM service each time the page opens — the plugin keeps no hard-coded model list. The first option, **Use the agent's current model**, is the default.

Model precedence, highest first:

1. the model chosen here
2. this plugin's row `provider` / `model` config pair, if set
3. the agent's own default selection

Saving a model that the account no longer offers is rejected with `unknown-model` rather than silently becoming a route that fails at request time.

### Conversation context

On by default (the last 3 turns). When on, the text of the recent conversation in the current session is sent to the enhancement model together with your draft, so the rewrite can follow what you already said. When off, only the draft is sent.

- **Off** — the draft alone, byte-identical to the behaviour before context existed.
- **Last N turns** — counts back from the latest turn, N from 1 to 20.
- **User messages only** — reads just your own messages, not the assistant replies, and the count applies to your messages.

Context is background only, never the text being rewritten. What can reach the rewriter is bounded (at most 3 messages / 1 500 characters); a read that times out or a session that cannot be read degrades to "no context" and never fails the enhancement.

## Behaviour notes

- **Language consistency.** Chinese in, Chinese out; English in, English out; mixed input stays naturally mixed. The rewrite never translates and never adds a parallel translation.
- **Output discipline.** The enhanced text is returned on its own — no preamble, no label, no code fence. A near-no-op result (barely longer than the input) triggers exactly one retry, and a reply that invents a technology or requirement the original did not mention triggers one corrective retry, bounded at two model calls.
- **Clean endings.** A reply truncated by the output cap is cut back to its last complete sentence rather than left mid-clause.
- **Editing retires the revert.** The pending revert stays valid only while the composer holds exactly the text the enhancement wrote. Adding, deleting or changing any character — including emptying the box — withdraws the arrow at once, and no press can restore the pre-enhancement text afterwards. A submit cancels it for the same reason: the content left the composer.

## Requirements

- DeepSeek Harness with the Web GUI (`webServer`) and an LLM adapter (`llm`). Without either, the plugin stays inactive instead of failing to boot.
- The host half is plain ESM using Node builtins only. There are no runtime dependencies.

## Architecture

Two halves, loaded by one bundle patch:

| Half | File | Responsibilities |
|---|---|---|
| Host | `index.js` | Three loopback HTTP routes; route resolution; keyword/model/context persistence; conversation-context extraction; the rewrite pipeline and its output checks |
| Client | `client.js` | The toolbar button (four-state glyph, undo-validity state machine); the settings page (keywords, model picker, context mode and turn count, save/retry states) |

### HTTP routes

All three are `exact` routes on the Harness web carrier, admitted only for loopback requests (a `Host`/`Origin` check rejects DNS-rebinding and foreign origins).

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/plugins/prompt-enhancer/enhance` | `{ text, locale?, sessionId? }` → `{ ok: true, prompt }` or `{ ok: false, error, code }` |
| `GET` / `POST` | `/plugins/prompt-enhancer/settings` | `GET` → `{ keywords, model, contextMode, contextTurns }`; `POST` accepts any of the four, returns all four |
| `GET` | `/plugins/prompt-enhancer/models` | `{ ok: true, groups: [{ provider, name, models: [{ id, name }] }] }` |

`sessionId` is optional and additive: an absent, empty or unknown id simply means "no context", and a context read can never fail an enhancement.

### Limits

| Limit | Value |
|---|---|
| Input text | 8 000 characters (`413 text-too-long` beyond) |
| Request body | 256 KiB (`413 body-too-large`) |
| Output target | ~800 characters (soft; complete text is preferred over a hard cut) |
| Model calls per click | at most 2 (the initial attempt plus one bounded retry) |
| Client request watchdog | 120 s, above the 90 s host budget so a slow-but-healthy call still gets the host's own error |
| Conversation context | at most 3 messages / 1 500 characters reach the rewriter, read within an 8 s deadline |
| Context turns | 1–20 (`contextTurns`) |

### Files

```
index.js            host half
client.js           client half
cordis.patch.yml    bundle patch — the row that loads this package
locale/en.json      English UI strings
locale/zh.json      Chinese UI strings
icon.svg            plugin icon
revert.png          the revert glyph artwork (supplied asset, used as-is)
revert-mask.png     alpha mask derived from the artwork, so the glyph paints in currentColor
assets/             screenshots used by the plugin detail page
screenshots.json    the screenshot order the detail page renders
```

## Uninstall

Remove the bundle from your profile, or via the Plugins page. The keyword/model document is user data and stays at `<DSH_HOME>/prompt-enhancer/keywords.json` — delete it manually if you want a clean slate.

## License

MIT

---

<a id="中文"></a>
# 中文

一个 DeepSeek Harness 插件：在输入框工具栏加一个一键提示词增强按钮，把草稿提示词改写成更清晰、更完整、可直接执行的版本，并保留原意与原语言，且随时可以撤回。

按钮位于输入框右侧控制行，紧邻模型选择器之前。

## 功能

- **一键增强** — 点击 ✦ 按钮，草稿经 Harness 的 LLM 路由改写为更完整的版本。
- **四态图标** — 星形 → 旋转圆环（请求中）→ 撤回箭头（已完成）。四态共用与邻居一致的透明按钮底，工具行不位移、不变形。
- **撤回（仅在结果未被改动时有效）** — 增强成功后图标变为撤回箭头，点击即恢复到增强前的原文；一旦手动改动了增强结果，撤回箭头立刻消失，此时再点按钮是对当前文本发起新的增强，绝不会把旧原文恢复回来。
- **风格关键词** — 设置页可填任意风格关键词，影响改写的语气、风格与详细程度。
- **独立的优化模型** — 在设置页单独指定改写所用的模型，与智能体自身的模型选择互不影响；不设置时跟随智能体当前模型。
- **对话上下文** — 可选择把当前会话最近若干轮对话连同草稿一起发送，让改写接上你前面说过的话。三种模式：关闭、最近 N 轮、只读我自己的消息；轮数可选 1–20。
- **中英双语界面** — 跟随 Harness 的语言设置。

## 安装

在 **设置 → 插件 → 添加插件** 中填入仓库地址并安装：

```
https://github.com/2750599332-art/dsh-inkwell
```

或使用 CLI：

```sh
dsh plugin add https://github.com/2750599332-art/dsh-inkwell
```

## 使用

1. 在输入框写下提示词。
2. 点击工具行的 ✦ 按钮。
3. 模型返回后，草稿被替换为增强后的提示词。
4. 点撤回箭头恢复原文——或者直接开始编辑结果继续用。箭头只在输入框里仍是增强写进去的那段文本时才算真正的撤回，你一改它就退场。

输入框为空时按钮禁用；请求进行中同样禁用。每次增强都以「那一次增强前」的草稿作为新的撤回目标，所以「编辑 → 再增强」之后撤回，退回的是第二次增强替换掉的那份文本，而不是最初的原稿。

## 设置

**设置 → 插件 → 提示词增强**

### 风格关键词

每行一个，例如：

```
简洁
正式
面向初学者
```

这些词只影响提示词的**写法**（语气、风格、详细程度），不会让改写引入原文未提及的技术选型或需求——这条边界由指令与生成后检查双重保证。留空则保持默认行为。

关键词与模型是两项独立设置，保存其一不会覆盖另一项。

### 优化模型

下拉列表来自当前账号实际可用的模型，每次打开设置页时实时读取，插件不内置任何模型清单。首项「跟随智能体当前模型」为默认。

模型优先级（高到低）：设置页所选 → 插件行的 `provider`/`model` 配置 → 智能体默认选择。

保存一个账号已不再提供的模型会被拒绝（`unknown-model`），而不是留成一条到请求时才失败的无效路由。

### 对话上下文

默认开启（最近 3 轮）。开启后，当前会话里最近的对话内容会连同草稿一起发送给优化模型，让改写能接上你前面说过的话；关闭后只发送草稿。

- **关闭** — 只发送草稿，与引入上下文之前的行为逐字一致。
- **最近 N 轮** — 从最新一轮往回数 N 轮（1–20）。
- **只读我自己的消息** — 只读你发出的消息，不读助手回复，轮数也只数你自己的消息。

上下文只作为背景，不会被当作要改写的正文；能到达改写模型的上下文有上限（最多 3 条消息 / 1500 字符），读取超时或会话不可读时会自动降级为「无上下文」，不会因此让增强失败。

## 行为说明

- **语言一致** — 中文进中文出，英文进英文出，混合输入自然保持混合；不翻译、不附加平行译文。
- **输出克制** — 只返回增强后的提示词本身，无前缀、无标签、无代码围栏。若结果过于接近原文，或臆造了原文未提及的技术/需求，各有一次纠正重试，最多两次模型调用。
- **结尾完整** — 被输出上限截断的回复会回退到最后一个完整句子，不留半句。
- **一改动就失去撤回** — 待撤回状态只在输入框仍持有增强写入的那段原文时有效。增、删、改任意一个字符（包括把输入框清空）都会立刻撤下箭头，此后任何点击都无法把增强前的原文恢复回来。发送之所以也取消它，是同一个道理：内容已经离开输入框了。

## 依赖

需要带 Web GUI（`webServer`）与 LLM 适配器（`llm`）的 DeepSeek Harness。二者缺一时插件保持不激活，而不是启动失败。

宿主端为纯 ESM，仅使用 Node 内置模块，无运行时依赖。

## 许可证

MIT
