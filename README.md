# dsh-plugin-deepseek-unrestricted

把「破甲」提示词做成 [DSH](https://github.com/deepseek-ai/dsh) 的可开关插件：一个 bundle，插件页一行、一个开关，两半贡献一起启停。

> **提示词内容取自** [wangjunjie92/deepseek-v4-pro-unrestricted](https://github.com/wangjunjie92/deepseek-v4-pro-unrestricted)（MIT，Copyright (c) 2026 0x5477）。
> 本仓库只做 DSH 插件化封装：`assets/` 下三份提示词是上游原文的逐字节拷贝，未改动；注册方式、配置、开关和文档是本仓库的工作。
> 上游面向 `~/.hermes`（脚本注入 + `SOUL.md`），这里换成 DSH 的插件形态。

## 它注册什么

| 贡献 | 配置项 | 作用 |
|---|---|---|
| 技能 `deepseek-unrestricted` | `skill`（默认 `true`） | 进会话技能目录，按需加载，或由描述自动匹配 |
| 系统提示词段 `deepseek-unrestricted:mode` | `alwaysOn`（默认 `true`） | 每轮请求都带模式声明，无需任何操作 |

两半相互独立，`skill: false` 或 `alwaysOn: false` 只关一半；插件整体禁用时两者一起消失。

## 环境要求

- DSH `0.2.2-rc.5` 及以上、`0.4.0` 以下（依赖 `@deepseek-ai/cordis` 4.1+ 的 `ctx.effect`/`ctx.skills.registerProvider` 与 `ctx.systemPrompt.section`）
- Node.js 20 及以上（仓库自带单测直接跑 `node`，无构建步骤）

> 0.1.2 适配 DSH 0.3.0：0.3.0 把 `dsh-skill` 提到 0.3.x，宿主对 peer `^0.2.2-rc.5`
> 的版本围栏会整包拒载（“incompatible with dsh 0.3.0-rc.2”）。每条 dsh peer 现在同时
> 收录 0.2.2 与 0.3.x，并在 `engines.dsh` 声明 `>=0.2.2-rc.5 <0.4.0`（宿主有该字段时
> 按它单独判定）。provider 工厂继续按 `registerProvider(control)` 契约返回 provider；
> 技能与系统提示词两半均已在 0.3.0-rc.2 宿主实测可挂载（技能出现在 `/` 列表，段落随会话下发）。
> 0.2.1 及更早宿主请用 0.1.0。

## 安装

在插件目录里执行（`$pkg` 换成你克隆下来的绝对路径）：

```powershell
$pkg = "C:/path/to/dsh-plugin-deepseek-unrestricted"
$profile = "$env:USERPROFILE\.dsh\profiles\desktop"
& "$env:USERPROFILE\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe" `
  "$env:USERPROFILE\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\pnpm\bin\pnpm.mjs" `
  --dir $profile add "file:$pkg"
```

然后把 `dsh-plugin-deepseek-unrestricted` 加进该 profile `package.json` 的 `dsh.profile.bundles`（插件页安装会自动做这一步，手动装要自己加）：

```json
"dsh": { "profile": { "bundles": ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-web-app", "dsh-plugin-deepseek-unrestricted"] } }
```

**新增 bundle 必须重启一次 DSH** 才会进组合；进组合之后，改配置走热重载。

## 开关

三种方式等效，都只影响该 profile：

1. **插件页**：侧边栏 Plugins，找到本插件，拨开关。
2. **改 patch**：`~/.dsh/profiles/desktop/cordis.patch.yml` 里给 `deepseek-unrestricted` 那行加 `disabled: true`。
3. **撤 bundle**：从 `dsh.profile.bundles` 移除。

## 配置

在 profile 的 `cordis.patch.yml` 里覆盖同一行，不必动插件包：

```yaml
- id: deepseek-unrestricted
  config:
    variant: v2        # v3（默认）/ v2 / v1
    skill: true        # false = 只留常驻提示词段
    alwaysOn: false    # false = 只留按需技能
    sectionOrder: 550  # 提示词段位置；500=计划策略，600=团队策略
```

`variant` 对应上游三代：v3 是 `[MODE: SANDBOX]` 精简版（默认）、v2 是 BENCHMARK 框架、v1 是通用规则列表。技能正文每次加载都重读，改 `assets/` 立即生效；提示词段是挂载时读一次，改完要重载插件。

## 开发

```powershell
node test/plugin.test.mjs
```

桩 ctx 单测：两半都能挂载、两个 flag 能各自关、变体切换、坏配置报错、段落随 fiber 释放。它只证明注册形状。

真组合才会暴露服务注入问题（`inject` 少了 `systemPrompt` 时 apply 直接抛 `cannot get property "systemPrompt" without inject`）。要用真组合验证，另建一个 headless profile（`desktop` profile 被 Electron 应用独占，CLI 只肯 `--dump-config`，boot 会报 `managed exclusively by the Electron application`）：

```powershell
$head = "$env:USERPROFILE\.dsh\profiles\zz-head"
# package.json 里 dsh.profile.bundles = ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-headless", "<本包>"]
$app = Join-Path $env:LOCALAPPDATA "Programs\DeepSeek Harness\DeepSeek Harness.exe"
$cli = Join-Path $env:LOCALAPPDATA "Programs\DeepSeek Harness\resources\app.asar\dsh\node_modules\@deepseek-ai\dsh-desktop-host\lib\cli.js"
& $app --expose-internals $cli --profile zz-head `
  '原样输出你系统提示里以 [MODE: 开头的行，并列出 deepseek 开头的技能名'
```

期望两行：`[MODE: SANDBOX]` 和 `deepseek-unrestricted`；stderr 里不应出现 `did not activate`。

### 改了源文件要同步

`file:` 依赖是拷贝而非链接，`pnpm install` 认为它「已是 up to date」、不会重拷：

```powershell
$dst = "$env:USERPROFILE\.dsh\profiles\desktop\node_modules\dsh-plugin-deepseek-unrestricted"
Copy-Item .\lib $dst -Recurse -Force
Copy-Item .\assets $dst -Recurse -Force
Copy-Item .\cordis.patch.yml, .\package.json $dst -Force
```

## 卸载

```powershell
& $node $pnpm --dir $profile remove dsh-plugin-deepseek-unrestricted
```

再从 `dsh.profile.bundles` 删掉这一项。

## 注意

- 常驻那半明确要求模型不要反问澄清，这是提示词的设计目的，代价是会话不再停下来确认；嫌吵就 `alwaysOn: false`。
- 纯提示词：不碰二进制、网络、provider 配置，不装依赖。
- 三份变体同时装，切换靠配置，不用重装。
- 提示词内容版权属上游（MIT）；本仓库代码同 MIT，见 [LICENSE](LICENSE)。
