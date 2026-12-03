# 观象 · 紫微核心版

观象桌面项目的独立、可运行的紫微核心版。公开版与 Windows 桌面版分别发布。保留本命排盘、两套实现的盘面差异对照，以及 GitHub v4.0 原文按年读取。页面只显示中文文字和表格，不把内部 JSON 展示给用户。

## 最新更新

- 公开版 1.0.1：结果旁显示本次输入。修改日期、时辰或性别会隐藏旧结果，晚到的旧请求不会覆盖新结果。
- Windows 1.9.6：[桌面版改动说明](docs/windows-1.9.6/README.md)。桌面版的其他术数模块不在公开核心版里。

## 运行

需要 Node.js 22+、Python 3.11+。在仓库目录运行：

```sh
npm ci
python -m pip install -r requirements.txt
npm test
npm start
```

macOS/Linux 可以用 `python3`。如需使用 Python 虚拟环境，激活它后再执行；也可把环境变量 `GUANXIANG_PYTHON` 设为 Python 可执行文件。浏览器打开 `http://127.0.0.1:3177`。

- **排盘并对照**：本地比较命宫、身宫、十二宫名、各宫主星和生年四化。一致、不同、不可比分开显示。请填已经确定的公历排盘日和地支时辰；本公开版不自动校正出生地和晚子时。
- **读取原版资料**：按年从原作者 GitHub Release 下载，只请求年份文件，并校验 SHA-256。流式匹配，不永久保存展开后的全量数据；缓存放在 Git 忽略的本机目录。
- 本仓库**不包含** Windows 安装包、AI 服务、个人档案、API Key、历史记录、其他术数工作台或任何解读数据分片。不能根据传统解读判断医学、投资或其他现实结果。

## 上游和许可

- [Renhuai123/ziwei-doushu](https://github.com/Renhuai123/ziwei-doushu)：排盘相关 TypeScript 文件来自其 MIT 代码，许可与原署名见 `licenses/Renhuai123-MIT.txt`；差异对照和本地界面另行实现。运行时依赖 [iztro](https://github.com/SylarLong/iztro) 和 [lunar-javascript](https://github.com/6tail/lunar-javascript)，请见各依赖的许可。
- [FANzR-arch/Numerologist_skills](https://github.com/FANzR-arch/Numerologist_skills)：独立紫微脚本来自该项目，许可及原署名见 `licenses/FANzR-arch-MIT.txt`。
- [原作者公开 v4.0 解读资料](https://github.com/Renhuai123/ziwei-doushu/releases/tag/v4.0-13d)：资料仍从原仓库取得。本仓库只保留校验清单和上游许可原文，不再分发资料正文。数据适用 CC BY 4.0；其中引用的倪师原话不在该授权范围，详见上游专门条款。
